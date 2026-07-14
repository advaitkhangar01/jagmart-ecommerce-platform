import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { ConfigService } from '../config/config.service.js';
import { PERMISSIONS_KEY } from '../../modules/auth/permissions.decorator.js';
import { Permission, Role, hasPermission } from '@jagmart/shared';

interface DecodedToken {
  userId: string;
  role: Role;
  organizationId?: string;
  storeId?: string;
}

@Injectable()
export class RbacGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: ConfigService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (!requiredPermissions || requiredPermissions.length === 0) {
        return true;
      }
      throw new UnauthorizedException('Authentication token is missing');
    }

    const token = authHeader.split(' ')[1];
    let decoded: DecodedToken;

    try {
      const secret = this.config.get('JWT_ACCESS_SECRET');
      decoded = jwt.verify(token, secret) as DecodedToken;
      request.user = decoded;
    } catch (err) {
      throw new UnauthorizedException(`Invalid or expired token: ${(err as Error).message}`);
    }

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const userRole = decoded.role;
    const isAuthorized = requiredPermissions.every((perm) => hasPermission(userRole, perm));

    if (!isAuthorized) {
      throw new ForbiddenException('You do not have the required permissions to perform this action');
    }

    return true;
  }
}
export default RbacGuard;
