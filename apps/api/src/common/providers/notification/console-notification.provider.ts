import { Injectable, Logger } from '@nestjs/common';
import { NotificationProvider } from './notification.provider.js';

@Injectable()
export class ConsoleNotificationProvider implements NotificationProvider {
  private readonly logger = new Logger(ConsoleNotificationProvider.name);

  async sendSms(to: string, message: string): Promise<void> {
    this.logger.log(`[SMS OUTBOX] To: ${to} | Message: ${message}`);
  }

  async sendEmail(to: string, subject: string, body: string): Promise<void> {
    this.logger.log(`[EMAIL OUTBOX] To: ${to} | Subject: ${subject} | Body: ${body}`);
  }
}
export default ConsoleNotificationProvider;
