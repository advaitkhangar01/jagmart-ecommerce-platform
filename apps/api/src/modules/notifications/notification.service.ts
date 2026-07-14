import { Injectable, Inject, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Queue, Worker, Job } from 'bullmq';
import { NOTIFICATION_PROVIDER_TOKEN } from '../../common/providers/notification/notification.provider.js';
import type { NotificationProvider } from '../../common/providers/notification/notification.provider.js';
import { EventBroker } from '../../common/events/event-broker.js';

interface NotificationJobData {
  type: 'SMS' | 'EMAIL';
  to: string;
  message?: string;
  subject?: string;
  body?: string;
}

@Injectable()
export class NotificationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationService.name);
  private notificationQueue: Queue<NotificationJobData> | null = null;
  private notificationWorker: Worker<NotificationJobData> | null = null;

  constructor(
    @Inject(NOTIFICATION_PROVIDER_TOKEN)
    private readonly provider: NotificationProvider,
    private readonly eventBroker: EventBroker
  ) {}

  async onModuleInit() {
    const redisConn = this.eventBroker.getRedisConnection();
    if (redisConn) {
      try {
        this.notificationQueue = new Queue('notifications', { connection: redisConn as any });
        this.notificationWorker = new Worker(
          'notifications',
          async (job: Job<NotificationJobData>) => {
            await this.processNotification(job.data);
          },
          { connection: redisConn as any, concurrency: 5 }
        );

        this.notificationWorker.on('failed', (job, err) => {
          this.logger.error(`Notification job ${job?.id} failed: ${err.message}`);
        });

        this.logger.log('BullMQ Notification Queue and Worker initialized.');
      } catch (err) {
        this.logger.warn(`Failed to initialize BullMQ for notifications: ${(err as Error).message}. Running in sync mode.`);
        this.notificationQueue = null;
        this.notificationWorker = null;
      }
    } else {
      this.logger.log('Running NotificationService in local synchronous mode (No Redis connection).');
    }
  }

  async onModuleDestroy() {
    if (this.notificationWorker) {
      await this.notificationWorker.close();
    }
  }

  async sendSms(to: string, message: string): Promise<void> {
    if (this.notificationQueue) {
      await this.notificationQueue.add('SMS', { type: 'SMS', to, message });
      this.logger.log(`Queued SMS notification to ${to}`);
    } else {
      await this.provider.sendSms(to, message);
    }
  }

  async sendEmail(to: string, subject: string, body: string): Promise<void> {
    if (this.notificationQueue) {
      await this.notificationQueue.add('EMAIL', { type: 'EMAIL', to, subject, body });
      this.logger.log(`Queued Email notification to ${to}`);
    } else {
      await this.provider.sendEmail(to, subject, body);
    }
  }

  private async processNotification(data: NotificationJobData) {
    if (data.type === 'SMS' && data.message) {
      await this.provider.sendSms(data.to, data.message);
    } else if (data.type === 'EMAIL' && data.subject && data.body) {
      await this.provider.sendEmail(data.to, data.subject, data.body);
    }
  }
}
export default NotificationService;
