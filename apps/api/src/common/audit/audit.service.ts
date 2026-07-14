import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    beforeValue?: any;
    afterValue?: any;
    userId?: string;
    userIp?: string;
    requestId?: string;
    module: string;
    action: string;
    organizationId?: string;
    storeId?: string;
  }) {
    try {
      const logEntry = await this.prisma.auditLog.create({
        data: {
          beforeValue: params.beforeValue ? JSON.parse(JSON.stringify(params.beforeValue)) : null,
          afterValue: params.afterValue ? JSON.parse(JSON.stringify(params.afterValue)) : null,
          userId: params.userId || null,
          userIp: params.userIp || null,
          requestId: params.requestId || null,
          module: params.module,
          action: params.action,
          organizationId: params.organizationId || null,
          storeId: params.storeId || null,
        },
      });
      this.logger.log(`Audit log written: ${params.module}.${params.action} (ID: ${logEntry.id})`);
      return logEntry;
    } catch (error) {
      this.logger.error(`Failed to write audit log: ${(error as Error).message}`, (error as Error).stack);
    }
  }
}
export default AuditService;
