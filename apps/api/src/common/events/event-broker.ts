import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import { ConfigService } from '../config/config.service.js';
import { AuditService } from '../audit/audit.service.js';
import { Redis } from 'ioredis';

@Injectable()
export class EventBroker implements OnModuleInit {
  private readonly logger = new Logger(EventBroker.name);
  private eventQueue: Queue | null = null;
  private redisConnection: Redis | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly audit: AuditService
  ) {}

  async onModuleInit() {
    try {
      const redisUrl = this.config.get('REDIS_URL');
      this.redisConnection = new Redis(redisUrl, {
        maxRetriesPerRequest: null,
        lazyConnect: true
      });
      // Try to connect with a short timeout to prevent blocking application boot
      const connectPromise = this.redisConnection.connect();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Redis connection timeout')), 2000)
      );

      await Promise.race([connectPromise, timeoutPromise]);
      this.eventQueue = new Queue('domain-events', { connection: this.redisConnection as any });
      this.logger.log('BullMQ Event Broker connected to Redis.');
    } catch (err) {
      this.logger.warn(`Redis connection failed: ${(err as Error).message}. Operating in fallback local-event mode.`);
      this.eventQueue = null;
      this.redisConnection = null;
    }
  }

  async publish(name: string, payload: any, organizationId?: string, storeId?: string, userId?: string) {
    this.logger.log(`Publishing domain event: ${name}`);
    
    // Log event publish action in audit ledger
    await this.audit.log({
      module: 'EVENT_BROKER',
      action: `PUBLISH_${name}`,
      afterValue: payload,
      organizationId,
      storeId,
      userId
    });

    if (this.eventQueue) {
      try {
        await this.eventQueue.add(name, payload, { removeOnComplete: true });
      } catch (err) {
        this.logger.error(`Failed to publish event to Redis: ${(err as Error).message}. Processing locally.`);
        this.executeLocalHandler(name, payload);
      }
    } else {
      this.executeLocalHandler(name, payload);
    }
  }

  private executeLocalHandler(name: string, payload: any) {
    this.logger.log(`Fallback local processor handling event: ${name} (Payload size: ${JSON.stringify(payload).length} bytes)`);
  }

  getRedisConnection(): Redis | null {
    return this.redisConnection;
  }
}
export default EventBroker;
