import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { EventBroker } from '../../common/events/event-broker.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { DeliveryJobStatus } from '@prisma/client';

@Injectable()
export class DeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly eventBroker: EventBroker
  ) {}

  async assignJob(jobId: string, deliveryPartnerId: string) {
    const job = await this.prisma.deliveryJob.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException(`Delivery job ${jobId} not found`);
    }

    if (job.status !== 'CREATED') {
      throw new BadRequestException(`Delivery job already assigned or processed (Current Status: ${job.status})`);
    }

    const updatedJob = await this.prisma.deliveryJob.update({
      where: { id: jobId },
      data: {
        assignedToId: deliveryPartnerId,
        status: 'ASSIGNED'
      }
    });

    await this.audit.log({
      module: 'DELIVERY',
      action: 'ASSIGN_JOB',
      afterValue: updatedJob,
      organizationId: job.organizationId,
      storeId: job.storeId,
      userId: deliveryPartnerId
    });

    return updatedJob;
  }

  async updateJobStatus(jobId: string, status: DeliveryJobStatus, userId?: string) {
    const job = await this.prisma.deliveryJob.findUnique({
      where: { id: jobId },
      include: { order: true }
    });

    if (!job) {
      throw new NotFoundException(`Delivery job ${jobId} not found`);
    }

    return this.prisma.$transaction(async (tx) => {
      const updatedJob = await tx.deliveryJob.update({
        where: { id: jobId },
        data: { status }
      });

      // Synchronize order state transitions based on delivery status
      if (status === 'PICKED') {
        await tx.order.update({
          where: { id: job.orderId },
          data: { status: 'DISPATCHED' }
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: job.orderId,
            status: 'DISPATCHED',
            note: 'Order picked up by delivery partner and dispatched.'
          }
        });
      }

      await this.audit.log({
        module: 'DELIVERY',
        action: `TRANSITION_JOB_${status}`,
        afterValue: updatedJob,
        organizationId: job.organizationId,
        storeId: job.storeId,
        userId
      });

      return updatedJob;
    });
  }

  async verifyHandoverOtp(jobId: string, otp: string, userId?: string) {
    const job = await this.prisma.deliveryJob.findUnique({
      where: { id: jobId },
      include: { order: true }
    });

    if (!job) {
      throw new NotFoundException(`Delivery job ${jobId} not found`);
    }

    if (job.otp !== otp) {
      throw new BadRequestException('Invalid OTP provided. Verification failed.');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Move delivery job to COMPLETED
      const updatedJob = await tx.deliveryJob.update({
        where: { id: jobId },
        data: { status: 'COMPLETED' }
      });

      // 2. Move Order to DELIVERED
      await tx.order.update({
        where: { id: job.orderId },
        data: { status: 'DELIVERED' }
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: job.orderId,
          status: 'DELIVERED',
          note: 'OTP verified. Delivery successfully completed.'
        }
      });

      await this.audit.log({
        module: 'DELIVERY',
        action: 'OTP_VERIFICATION_SUCCESS',
        afterValue: updatedJob,
        organizationId: job.organizationId,
        storeId: job.storeId,
        userId
      });

      // Publish event
      await this.eventBroker.publish('DeliveryCompleted', { orderId: job.orderId, deliveryJobId: job.id }, job.organizationId, job.storeId);

      return { success: true, job: updatedJob };
    });
  }
}
export default DeliveryService;
