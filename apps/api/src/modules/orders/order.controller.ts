import { Controller, Post, Patch, Get, Body, Param, UseGuards, Req, HttpCode, HttpStatus } from '@nestjs/common';
import { OrderService } from './order.service.js';
import { RequirePermissions } from '../auth/permissions.decorator.js';
import { RbacGuard } from '../../common/guards/rbac.guard.js';
import { CreateOrderSchema } from '@jagmart/shared';
import type { CreateOrderInput } from '@jagmart/shared';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { OrderStatus } from '@prisma/client';

@Controller('orders')
@UseGuards(RbacGuard)
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post('checkout')
  @RequirePermissions('orders.create')
  async checkout(
    @Body(new ZodValidationPipe(CreateOrderSchema)) body: CreateOrderInput,
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.orderService.checkout({
      customerId: req.user.userId,
      storeId: body.storeId,
      items: body.items,
      deliveryAddress: body.deliveryAddress,
      couponCode: body.couponCode,
      organizationId: orgId
    });
  }

  // Webhook is public (no @RequirePermissions is required, which passes RbacGuard checks)
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhook(
    @Body() body: { eventId: string; orderId: string; paymentId: string; status: 'SUCCESS' | 'FAILED' }
  ) {
    // Ideally we would verify signatures here (DECISION REQUIRED: payment provider webhook keys)
    return this.orderService.handlePaymentWebhook(body.eventId, {
      orderId: body.orderId,
      paymentId: body.paymentId,
      status: body.status
    });
  }

  @Patch(':id/status')
  @RequirePermissions('orders.write')
  async updateStatus(
    @Param('id') id: string,
    @Body() body: { status: OrderStatus; note?: string },
    @Req() req: any
  ) {
    return this.orderService.updateOrderStatus(id, body.status, body.note, req.user.userId);
  }
}
export default OrderController;
