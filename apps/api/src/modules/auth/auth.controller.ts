import { Controller, Post, Body, Req, Ip, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import type { Request } from 'express';
import { RegisterSchema, LoginSchema } from '@jagmart/shared';
import type { RegisterInput, LoginInput } from '@jagmart/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(RegisterSchema)) body: RegisterInput,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    const requestId = req.headers['x-request-id'] as string || undefined;
    return this.authService.register({
      name: body.name,
      email: body.email,
      passwordHash: body.password,
      role: body.role,
      ip,
      requestId,
    });
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) body: LoginInput,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    const requestId = req.headers['x-request-id'] as string || undefined;
    return this.authService.login(body.email, body.password, ip, requestId);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Body('refreshToken') refreshToken: string,
    @Ip() ip: string,
    @Req() req: Request
  ) {
    const requestId = req.headers['x-request-id'] as string || undefined;
    return this.authService.refresh(refreshToken, ip, requestId);
  }
}
export default AuthController;
