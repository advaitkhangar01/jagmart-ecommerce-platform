import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { PurchaseOrderStatus } from '@prisma/client';

@Injectable()
export class ProcurementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly audit: AuditService
  ) {}

  async createSupplier(name: string, email?: string, phone?: string, organizationId?: string) {
    return this.prisma.supplier.create({
      data: {
        name,
        email,
        phone,
        organizationId: organizationId || 'default-org-id'
      }
    });
  }

  async createPurchaseOrder(params: {
    supplierId: string;
    storeId: string;
    items: { sku: string; orderedQuantity: number; unitCost: number }[];
    organizationId: string;
    userId?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.create({
        data: {
          supplierId: params.supplierId,
          storeId: params.storeId,
          status: 'DRAFT',
          organizationId: params.organizationId,
          items: {
            create: params.items.map((item) => ({
              sku: item.sku,
              orderedQuantity: item.orderedQuantity,
              unitCost: item.unitCost,
              organizationId: params.organizationId
            }))
          }
        },
        include: { items: true }
      });

      await this.audit.log({
        module: 'PROCUREMENT',
        action: 'CREATE_PO',
        afterValue: po,
        organizationId: params.organizationId,
        storeId: params.storeId,
        userId: params.userId
      });

      return po;
    });
  }

  async approvePurchaseOrder(poId: string, userId?: string) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id: poId }
    });

    if (!po) {
      throw new NotFoundException(`Purchase Order ${poId} not found`);
    }

    if (po.status !== 'DRAFT') {
      throw new BadRequestException(`Only DRAFT orders can be approved (Current status: ${po.status})`);
    }

    const updatedPo = await this.prisma.purchaseOrder.update({
      where: { id: poId },
      data: { status: 'SENT' }
    });

    await this.audit.log({
      module: 'PROCUREMENT',
      action: 'APPROVE_PO',
      afterValue: updatedPo,
      organizationId: po.organizationId,
      storeId: po.storeId,
      userId
    });

    return updatedPo;
  }

  async receiveGoods(params: {
    poId: string;
    receivedBy: string;
    items: { sku: string; receivedQuantity: number }[];
    notes?: string;
    organizationId: string;
    storeId: string;
    userId?: string;
  }) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id: params.poId },
      include: { items: true }
    });

    if (!po) {
      throw new NotFoundException(`Purchase Order ${params.poId} not found`);
    }

    if (po.status === 'DRAFT' || po.status === 'CLOSED') {
      throw new BadRequestException(`Cannot receive goods for purchase order in state: ${po.status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Create Goods Receipt Note
      const grn = await tx.goodsReceipt.create({
        data: {
          purchaseOrderId: params.poId,
          organizationId: params.organizationId,
          storeId: params.storeId,
          receivedBy: params.receivedBy,
          notes: params.notes
        }
      });

      let allReceived = true;

      for (const item of params.items) {
        const poItem = po.items.find((i) => i.sku === item.sku);
        if (!poItem) {
          throw new BadRequestException(`Item SKU ${item.sku} is not part of Purchase Order ${params.poId}`);
        }

        const newReceivedTotal = poItem.receivedQuantity + item.receivedQuantity;

        // Update PO item quantity
        await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: { receivedQuantity: newReceivedTotal }
        });

        // 2. Adjust stock in append-only Ledger (Positive addition)
        await tx.inventoryLedger.create({
          data: {
            organizationId: params.organizationId,
            storeId: params.storeId,
            sku: item.sku,
            quantity: item.receivedQuantity, // Positive for receipt
            reason: 'GOODS_RECEIPT',
            referenceId: grn.id,
            userId: params.userId
          }
        });

        if (newReceivedTotal < poItem.orderedQuantity) {
          allReceived = false;
        }
      }

      // Re-evaluate if any items on the PO are still pending
      const remainingItems = po.items.filter(
        (i) => !params.items.some((rcv) => rcv.sku === i.sku) && i.receivedQuantity < i.orderedQuantity
      );
      if (remainingItems.length > 0) {
        allReceived = false;
      }

      const nextStatus: PurchaseOrderStatus = allReceived ? 'FULLY_RECEIVED' : 'PARTIALLY_RECEIVED';

      const updatedPo = await tx.purchaseOrder.update({
        where: { id: params.poId },
        data: { status: nextStatus }
      });

      await this.audit.log({
        module: 'PROCUREMENT',
        action: 'RECEIVE_GOODS',
        afterValue: { grn, poStatus: nextStatus },
        organizationId: params.organizationId,
        storeId: params.storeId,
        userId: params.userId
      });

      return { grn, po: updatedPo };
    });
  }
}
export default ProcurementService;
