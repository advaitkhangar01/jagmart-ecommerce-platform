import { Controller, Post, Patch, Body, Param, UseGuards, Req } from '@nestjs/common';
import { DeliveryService } from './delivery.service.js';
import { RequirePermissions } from '../auth/permissions.decorator.js';
import { RbacGuard } from '../../common/guards/rbac.guard.js';
import { DeliveryJobStatus } from '@prisma/client';

@Controller('delivery')
@UseGuards(RbacGuard)
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @Post(':id/assign')
  @RequirePermissions('delivery.write')
  async assign(
    @Param('id') id: string,
    @Body('deliveryPartnerId') partnerId: string,
    @Req() req: any
  ) {
    return this.deliveryService.assignJob(id, partnerId);
  }

  @Patch(':id/status')
  @RequirePermissions('delivery.write')
  async updateStatus(
    @Param('id') id: string,
    @Body('status') status: DeliveryJobStatus,
    @Req() req: any
  ) {
    return this.deliveryService.updateJobStatus(id, status, req.user.userId);
  }

  @Post(':id/verify-otp')
  @RequirePermissions('delivery.write')
  async verifyOtp(
    @Param('id') id: string,
    @Body('otp') otp: string,
    @Req() req: any
  ) {
    return this.deliveryService.verifyHandoverOtp(id, otp, req.user.userId);
  }
}
export default DeliveryController;
