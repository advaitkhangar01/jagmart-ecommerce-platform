import { Injectable, UnauthorizedException, BadRequestException, ConflictException, Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { ConfigService } from '../../common/config/config.service.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { Role } from '@jagmart/shared';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService
  ) {}

  private async hashToken(token: string): Promise<string> {
    return bcrypt.hash(token, 10);
  }

  private generateAccessToken(userId: string, role: Role, organizationId?: string, storeId?: string): string {
    const secret = this.config.get('JWT_ACCESS_SECRET');
    return jwt.sign(
      { userId, role, organizationId, storeId },
      secret,
      { expiresIn: '15m' }
    );
  }

  private generateRefreshToken(userId: string): string {
    const secret = this.config.get('JWT_REFRESH_SECRET');
    return jwt.sign(
      { userId },
      secret,
      { expiresIn: '7d' }
    );
  }

  async register(params: {
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
    organizationId?: string;
    storeId?: string;
    ip?: string;
    requestId?: string;
  }) {
    const existing = await this.prisma.user.findUnique({ where: { email: params.email } });
    if (existing) {
      throw new ConflictException('User with this email already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(params.passwordHash, salt);

    const user = await this.prisma.user.create({
      data: {
        name: params.name,
        email: params.email,
        passwordHash,
        role: params.role,
        isActive: true,
      },
    });

    await this.audit.log({
      module: 'AUTH',
      action: 'REGISTER',
      afterValue: { userId: user.id, email: user.email, role: user.role },
      userId: user.id,
      userIp: params.ip,
      requestId: params.requestId,
    });

    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }

  async login(email: string, passwordPlain: string, ip?: string, requestId?: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(passwordPlain, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Get association (we take user's store context or organizational scope)
    // To keep it simple, let's fetch an associated organization and store for the token payload
    const store = await this.prisma.store.findFirst({
      where: { organization: { stores: { some: {} } } }
    });

    const orgId = store?.organizationId || undefined;
    const storeId = store?.id || undefined;

    const accessToken = this.generateAccessToken(user.id, user.role, orgId, storeId);
    const rawRefreshToken = this.generateRefreshToken(user.id);
    const refreshTokenHash = await this.hashToken(rawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: refreshTokenHash,
        userId: user.id,
        expiresAt,
      },
    });

    await this.audit.log({
      module: 'AUTH',
      action: 'LOGIN',
      afterValue: { userId: user.id, role: user.role },
      userId: user.id,
      userIp: ip,
      requestId,
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: { id: user.id, email: user.email, name: user.name, role: user.role }
    };
  }

  async refresh(oldRefreshToken: string, ip?: string, requestId?: string) {
    const secret = this.config.get('JWT_REFRESH_SECRET');
    let decoded: { userId: string };

    try {
      decoded = jwt.verify(oldRefreshToken, secret) as { userId: string };
    } catch (err) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Find token in database
    // Since tokens are hashed, we need to compare them or scan by userId and compare hashes
    const userTokens = await this.prisma.refreshToken.findMany({
      where: { userId: decoded.userId, isRevoked: false, isUsed: false }
    });

    let matchedTokenRecord = null;
    for (const record of userTokens) {
      const match = await bcrypt.compare(oldRefreshToken, record.tokenHash);
      if (match) {
        matchedTokenRecord = record;
        break;
      }
    }

    if (!matchedTokenRecord) {
      // Refresh Token Reuse Detected! Compromised family! Revoke all tokens in family
      this.prisma.refreshToken.updateMany({
        where: { userId: decoded.userId },
        data: { isRevoked: true }
      }).then(() => {
        this.logger.warn(`Compromised refresh token family detected and invalidated for user: ${decoded.userId}`);
      });
      throw new UnauthorizedException('Invalid token state. Please re-authenticate.');
    }

    // Mark current token as used
    await this.prisma.refreshToken.update({
      where: { id: matchedTokenRecord.id },
      data: { isUsed: true }
    });

    const user = await this.prisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is inactive');
    }

    const store = await this.prisma.store.findFirst();
    const orgId = store?.organizationId || undefined;
    const storeId = store?.id || undefined;

    const newAccessToken = this.generateAccessToken(user.id, user.role, orgId, storeId);
    const newRawRefreshToken = this.generateRefreshToken(user.id);
    const newRefreshTokenHash = await this.hashToken(newRawRefreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: newRefreshTokenHash,
        userId: user.id,
        familyId: matchedTokenRecord.familyId,
        expiresAt,
      },
    });

    await this.audit.log({
      module: 'AUTH',
      action: 'TOKEN_REFRESH',
      userId: user.id,
      userIp: ip,
      requestId,
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken
    };
  }

  private logger = new Logger(AuthService.name);
}
export default AuthService;
