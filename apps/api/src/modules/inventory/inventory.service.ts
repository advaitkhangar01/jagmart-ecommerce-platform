import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { LedgerReason } from '@prisma/client';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  async getStockLevel(storeId: string, sku: string): Promise<number> {
    // 1. Sum ledger entries
    const ledgerSum = await this.prisma.inventoryLedger.aggregate({
      where: { storeId, sku },
      _sum: { quantity: true }
    });

    // 2. Sum active reservations (non-expired)
    const reservationSum = await this.prisma.inventoryReservation.aggregate({
      where: {
        storeId,
        sku,
        expiresAt: { gt: new Date() }
      },
      _sum: { quantity: true }
    });

    const ledgerQty = ledgerSum._sum.quantity || 0;
    const reservedQty = reservationSum._sum.quantity || 0;

    return Math.max(0, ledgerQty - reservedQty);
  }

  async adjustStock(params: {
    storeId: string;
    sku: string;
    quantity: number;
    reason: LedgerReason;
    referenceId?: string;
    userId?: string;
    organizationId: string;
  }) {
    // Append-only constraint: We never update or delete ledger rows.
    // Create new ledger entry.
    return this.prisma.$transaction(async (tx) => {
      const ledgerEntry = await tx.inventoryLedger.create({
        data: {
          storeId: params.storeId,
          sku: params.sku,
          quantity: params.quantity,
          reason: params.reason,
          referenceId: params.referenceId || null,
          userId: params.userId || null,
          organizationId: params.organizationId
        }
      });

      await this.audit.log({
        module: 'INVENTORY',
        action: `ADJUST_${params.reason}`,
        afterValue: ledgerEntry,
        organizationId: params.organizationId,
        storeId: params.storeId,
        userId: params.userId
      });

      return ledgerEntry;
    });
  }

  async reserveStock(params: {
    storeId: string;
    sku: string;
    quantity: number;
    expiresAt: Date;
    orderId?: string;
    organizationId: string;
    userId?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Acquire row-level lock on the StoreProduct to prevent concurrent updates on the same SKU in this store.
      // We search for the StoreProduct linked to this product SKU.
      const storeProducts = await tx.$queryRaw<any[]>`
        SELECT sp.id 
        FROM "StoreProduct" sp
        INNER JOIN "Product" p ON sp."productId" = p.id
        WHERE sp."storeId" = ${params.storeId} AND p.sku = ${params.sku}
        FOR UPDATE
      `;

      if (!storeProducts || storeProducts.length === 0) {
        throw new BadRequestException(`Product SKU ${params.sku} is not configured or active for store ${params.storeId}`);
      }

      // 2. Compute current stock inside the transaction lock
      const ledgerSum = await tx.inventoryLedger.aggregate({
        where: { storeId: params.storeId, sku: params.sku },
        _sum: { quantity: true }
      });

      const reservationSum = await tx.inventoryReservation.aggregate({
        where: {
          storeId: params.storeId,
          sku: params.sku,
          expiresAt: { gt: new Date() }
        },
        _sum: { quantity: true }
      });

      const ledgerQty = ledgerSum._sum.quantity || 0;
      const reservedQty = reservationSum._sum.quantity || 0;
      const availableStock = ledgerQty - reservedQty;

      if (availableStock < params.quantity) {
        throw new BadRequestException(
          `Insufficient stock for SKU ${params.sku}. Available: ${availableStock}, Requested: ${params.quantity}`
        );
      }

      // 3. Create the Reservation
      const reservation = await tx.inventoryReservation.create({
        data: {
          organizationId: params.organizationId,
          storeId: params.storeId,
          sku: params.sku,
          quantity: params.quantity,
          orderId: params.orderId || null,
          expiresAt: params.expiresAt
        }
      });

      await this.audit.log({
        module: 'INVENTORY',
        action: 'CREATE_RESERVATION',
        afterValue: reservation,
        organizationId: params.organizationId,
        storeId: params.storeId,
        userId: params.userId
      });

      return reservation;
    });
  }

  async releaseReservation(reservationId: string) {
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.inventoryReservation.findUnique({
        where: { id: reservationId }
      });

      if (!reservation) {
        return;
      }

      await tx.inventoryReservation.delete({ where: { id: reservationId } });

      await this.audit.log({
        module: 'INVENTORY',
        action: 'RELEASE_RESERVATION',
        beforeValue: reservation,
        organizationId: reservation.organizationId,
        storeId: reservation.storeId
      });
    });
  }

  async commitReservation(reservationId: string, referenceId: string, userId?: string) {
    return this.prisma.$transaction(async (tx) => {
      const reservation = await tx.inventoryReservation.findUnique({
        where: { id: reservationId }
      });

      if (!reservation) {
        throw new BadRequestException(`Reservation ${reservationId} not found`);
      }

      // 1. Deduct stock by writing SALE ledger entry
      const ledgerEntry = await tx.inventoryLedger.create({
        data: {
          organizationId: reservation.organizationId,
          storeId: reservation.storeId,
          sku: reservation.sku,
          quantity: -reservation.quantity, // Negative for sale
          reason: 'SALE',
          referenceId,
          userId: userId || null
        }
      });

      // 2. Remove reservation
      await tx.inventoryReservation.delete({ where: { id: reservationId } });

      await this.audit.log({
        module: 'INVENTORY',
        action: 'COMMIT_RESERVATION',
        afterValue: ledgerEntry,
        organizationId: reservation.organizationId,
        storeId: reservation.storeId,
        userId
      });

      return ledgerEntry;
    });
  }
}
export default InventoryService;
