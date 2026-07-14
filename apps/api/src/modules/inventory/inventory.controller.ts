import { Controller, Post, Get, Body, Param, UseGuards, Req } from '@nestjs/common';
import { InventoryService } from './inventory.service.js';
import { RequirePermissions } from '../auth/permissions.decorator.js';
import { RbacGuard } from '../../common/guards/rbac.guard.js';
import { LedgerReason } from '@prisma/client';

@Controller('inventory')
@UseGuards(RbacGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('stores/:storeId/products/:sku/level')
  @RequirePermissions('catalog.read')
  async getStock(@Param('storeId') storeId: string, @Param('sku') sku: string) {
    const level = await this.inventoryService.getStockLevel(storeId, sku);
    return { storeId, sku, availableStock: level };
  }

  @Post('adjust')
  @RequirePermissions('inventory.adjust')
  async adjust(
    @Body() body: { storeId: string; sku: string; quantity: number; reason: LedgerReason; referenceId?: string },
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    return this.inventoryService.adjustStock({
      ...body,
      organizationId: orgId,
      userId: req.user.userId
    });
  }

  @Post('audit')
  @RequirePermissions('inventory.audit')
  async auditCycleCount(
    @Body() body: { storeId: string; sku: string; observedQty: number },
    @Req() req: any
  ) {
    const orgId = req.user.organizationId || 'default-org-id';
    const currentQty = await this.inventoryService.getStockLevel(body.storeId, body.sku);
    const variance = body.observedQty - currentQty;

    if (variance === 0) {
      return { message: 'Stock matches ledger. No adjustment required.', variance: 0 };
    }

    // Adjust variance using AUDIT_ADJUSTMENT reason
    const adjustment = await this.inventoryService.adjustStock({
      storeId: body.storeId,
      sku: body.sku,
      quantity: variance,
      reason: 'AUDIT_ADJUSTMENT',
      referenceId: 'CYCLE_COUNT_AUDIT',
      organizationId: orgId,
      userId: req.user.userId
    });

    return {
      message: 'Cycle count variance logged in ledger.',
      variance,
      adjustment
    };
  }
}
export default InventoryController;
