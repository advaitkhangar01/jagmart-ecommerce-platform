import { Injectable, BadRequestException, NotFoundException, Inject } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { CatalogService } from '../catalog/catalog.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { PAYMENT_PROVIDER_TOKEN } from '../../common/providers/payment/payment.provider.js';
import type { PaymentProvider } from '../../common/providers/payment/payment.provider.js';
import { EventBroker } from '../../common/events/event-broker.js';
import { OrderStatus, LedgerReason } from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service.js';

@Injectable()
export class OrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly inventory: InventoryService,
    private readonly audit: AuditService,
    private readonly eventBroker: EventBroker,
    @Inject(PAYMENT_PROVIDER_TOKEN)
    private readonly paymentProvider: PaymentProvider
  ) {}

  async checkout(params: {
    customerId: string;
    storeId: string;
    items: { sku: string; quantity: number }[];
    deliveryAddress: string;
    couponCode?: string;
    organizationId: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      let totalCost = 0;
      let discountCost = 0;
      let finalCost = 0;

      const itemsToCreate = [];
      const reservationsToCreate = [];

      // 1. Resolve pricing, verify stock, and prepare reservation models
      for (const item of params.items) {
        // Resolve product pricing
        const resolution = await this.catalog.resolveProductPrice(params.storeId, item.sku, params.couponCode);
        const priceDetails = resolution.priceDetails;

        // Verify stock is available before creating order
        const availableStock = await this.inventory.getStockLevel(params.storeId, item.sku);
        if (availableStock < item.quantity) {
          throw new BadRequestException(`Product SKU ${item.sku} has insufficient stock (Available: ${availableStock})`);
        }

        totalCost += priceDetails.basePrice * item.quantity;
        discountCost += (priceDetails.discountApplied + priceDetails.couponApplied) * item.quantity;
        finalCost += priceDetails.finalPrice * item.quantity;

        itemsToCreate.push({
          sku: item.sku,
          quantity: item.quantity,
          price: priceDetails.finalPrice,
          productVersionId: resolution.latestVersion.id, // Bind to immutable product version ID
          organizationId: params.organizationId
        });

        reservationsToCreate.push({
          sku: item.sku,
          quantity: item.quantity,
          organizationId: params.organizationId
        });
      }

      // 2. Create the Order
      const order = await tx.order.create({
        data: {
          customerId: params.customerId,
          storeId: params.storeId,
          status: 'CREATED',
          deliveryAddress: params.deliveryAddress,
          totalCost,
          discountCost,
          finalCost,
          organizationId: params.organizationId,
          items: {
            create: itemsToCreate
          },
          statusHistory: {
            create: {
              status: 'CREATED',
              note: 'Order initiated at checkout'
            }
          }
        },
        include: { items: true }
      });

      // 3. Write actual Reservations (linked to orderId)
      // We set reservation expiry (e.g. 10 minutes from now)
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 10);

      for (const res of reservationsToCreate) {
        await tx.inventoryReservation.create({
          data: {
            organizationId: res.organizationId,
            storeId: params.storeId,
            sku: res.sku,
            quantity: res.quantity,
            orderId: order.id,
            expiresAt
          }
        });
      }

      // 4. Create Payment Intent
      const paymentIntent = await this.paymentProvider.createPaymentIntent(finalCost, order.id);

      // Record transaction log
      await tx.paymentTransaction.create({
        data: {
          orderId: order.id,
          amount: finalCost,
          status: 'PENDING',
          provider: 'MOCK_PAYMENT',
          providerRefId: paymentIntent.paymentId,
          organizationId: params.organizationId
        }
      });

      await this.audit.log({
        module: 'ORDERS',
        action: 'CHECKOUT_SUCCESS',
        afterValue: { orderId: order.id, total: finalCost, txRefId: paymentIntent.paymentId },
        organizationId: params.organizationId,
        storeId: params.storeId,
        userId: params.customerId
      });

      // Publish event
      await this.eventBroker.publish('OrderCreated', { orderId: order.id }, params.organizationId, params.storeId, params.customerId);

      return {
        order,
        paymentIntent
      };
    });
  }

  async handlePaymentWebhook(providerEventId: string, payload: { orderId: string; paymentId: string; status: 'SUCCESS' | 'FAILED' }) {
    // Idempotency check: verify if payment transaction for this paymentId is already processed
    const transaction = await this.prisma.paymentTransaction.findFirst({
      where: { providerRefId: payload.paymentId }
    });

    if (!transaction) {
      throw new NotFoundException(`Transaction with reference ${payload.paymentId} not found`);
    }

    if (transaction.status !== 'PENDING') {
      // Already processed (Idempotent success)
      return { status: 'skipped', message: 'Transaction already processed' };
    }

    return this.prisma.$transaction(async (tx) => {
      // Update transaction status
      const updatedTx = await tx.paymentTransaction.update({
        where: { id: transaction.id },
        data: { status: payload.status === 'SUCCESS' ? 'CAPTURED' : 'FAILED' }
      });

      const order = await tx.order.findUnique({
        where: { id: transaction.orderId },
        include: { items: true }
      });

      if (!order) {
        throw new NotFoundException(`Order ${transaction.orderId} not found`);
      }

      if (payload.status === 'SUCCESS') {
        // 1. Move order state to CONFIRMED
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CONFIRMED' }
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: 'CONFIRMED',
            note: `Payment successfully captured via reference: ${payload.paymentId}`
          }
        });

        // 2. Commit all reservations for this order into append-only sale ledger records
        const reservations = await tx.inventoryReservation.findMany({
          where: { orderId: order.id }
        });

        for (const res of reservations) {
          await tx.inventoryLedger.create({
            data: {
              organizationId: res.organizationId,
              storeId: res.storeId,
              sku: res.sku,
              quantity: -res.quantity, // Negative deduction
              reason: 'SALE',
              referenceId: order.id
            }
          });
        }

        // Delete reservations
        await tx.inventoryReservation.deleteMany({
          where: { orderId: order.id }
        });

        // 3. Auto-generate DeliveryJob (Separated State Machine!)
        const mockOtp = Math.floor(100000 + Math.random() * 900000).toString(); // Secure OTP code
        const deliveryJob = await tx.deliveryJob.create({
          data: {
            orderId: order.id,
            storeId: order.storeId,
            status: 'CREATED',
            otp: mockOtp,
            organizationId: order.organizationId
          }
        });

        await this.audit.log({
          module: 'ORDERS',
          action: 'PAYMENT_CAPTURE_SUCCESS',
          afterValue: { orderId: order.id, transactionId: updatedTx.id, deliveryJobId: deliveryJob.id },
          organizationId: order.organizationId,
          storeId: order.storeId
        });

        await this.eventBroker.publish('PaymentSucceeded', { orderId: order.id, paymentId: payload.paymentId }, order.organizationId, order.storeId);
      } else {
        // Payment failed: move order to CANCELLED and release stock reservations
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED' }
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: 'CANCELLED',
            note: 'Payment failed. Checkout cancelled.'
          }
        });

        // Release stock locks
        await tx.inventoryReservation.deleteMany({
          where: { orderId: order.id }
        });

        await this.audit.log({
          module: 'ORDERS',
          action: 'PAYMENT_CAPTURE_FAILED',
          afterValue: { orderId: order.id, transactionId: updatedTx.id },
          organizationId: order.organizationId,
          storeId: order.storeId
        });
      }

      return { status: 'completed' };
    });
  }

  async updateOrderStatus(orderId: string, status: OrderStatus, note?: string, userId?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException(`Order ${orderId} not found`);
    }

    const updatedOrder = await this.prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: { status }
      });

      await tx.orderStatusHistory.create({
        data: { orderId, status, note }
      });

      return ord;
    });

    await this.audit.log({
      module: 'ORDERS',
      action: `TRANSITION_${status}`,
      afterValue: updatedOrder,
      organizationId: order.organizationId,
      storeId: order.storeId,
      userId
    });

    return updatedOrder;
  }
}
export default OrderService;
