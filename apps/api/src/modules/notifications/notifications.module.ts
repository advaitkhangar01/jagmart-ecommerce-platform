import { Module } from '@nestjs/common';
import { NOTIFICATION_PROVIDER_TOKEN } from '../../common/providers/notification/notification.provider.js';
import { ConsoleNotificationProvider } from '../../common/providers/notification/console-notification.provider.js';
import { NotificationService } from './notification.service.js';

@Module({
  providers: [
    NotificationService,
    {
      provide: NOTIFICATION_PROVIDER_TOKEN,
      useClass: ConsoleNotificationProvider,
    },
  ],
  exports: [NotificationService],
})
export class NotificationsModule {}
