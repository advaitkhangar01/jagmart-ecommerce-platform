export interface NotificationProvider {
  sendSms(to: string, message: string): Promise<void>;
  sendEmail(to: string, subject: string, body: string): Promise<void>;
}

export const NOTIFICATION_PROVIDER_TOKEN = 'NotificationProvider';
