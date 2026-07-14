import { Controller, Post, Body, Param, UseGuards, Req } from '@nestjs/common';
import { ProcurementService } from './procurement.service.js';
import { RequirePermissions } from '../auth/permissions.decorator.js';
import { RbacGuard } from '../../common/guards/rbac.guard.js';

@Controller('procurement')
@UseGuards(RbacGuard)
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  @Post('suppliers')
  @RequirePermissions('procurement.create')
  async createSupplier(
    @Req() req: any,
    @Body('name') name: string,
    @Body('email') email?: string,
    @Body('phone') phone?: string
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.procurementService.createSupplier(name, email, phone, orgId);
  }

  @Post('purchase-orders')
  @RequirePermissions('procurement.create')
  async createPo(
    @Body() body: { supplierId: string; storeId: string; items: { sku: string; orderedQuantity: number; unitCost: number }[] },
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.procurementService.createPurchaseOrder({
      ...body,
      organizationId: orgId,
      userId: req.user.userId
    });
  }

  @Post('purchase-orders/:id/approve')
  @RequirePermissions('procurement.approve')
  async approvePo(
    @Param('id') id: string,
    @Req() req: any
  ) {
    return this.procurementService.approvePurchaseOrder(id, req.user.userId);
  }

  @Post('purchase-orders/:id/receive')
  @RequirePermissions('procurement.create')
  async receive(
    @Param('id') id: string,
    @Req() req: any,
    @Body('items') items: { sku: string; receivedQuantity: number }[],
    @Body('notes') notes?: string
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    const storeId = req.user.storeId || 'default-store-id';
    return this.procurementService.receiveGoods({
      poId: id,
      receivedBy: req.user.name || 'System Operator',
      items,
      notes,
      organizationId: orgId,
      storeId,
      userId: req.user.userId
    });
  }
}
export default ProcurementController;
