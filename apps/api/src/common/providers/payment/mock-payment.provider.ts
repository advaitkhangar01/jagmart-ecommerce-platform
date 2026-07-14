import { Injectable, Logger } from '@nestjs/common';
import { PaymentProvider } from './payment.provider.js';

@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  private readonly logger = new Logger(MockPaymentProvider.name);

  async createPaymentIntent(
    amount: number,
    orderId: string
  ): Promise<{ paymentId: string; clientSecret?: string; rawResponse?: any }> {
    const paymentId = `mock_tx_${Math.random().toString(36).substring(2, 11)}`;
    this.logger.log(`[MockPayment] Created Intent for Order: ${orderId} | Amount: $${amount} | ID: ${paymentId}`);
    return {
      paymentId,
      clientSecret: `mock_sec_${Math.random().toString(36).substring(2, 11)}`,
      rawResponse: { gateway: 'mock', amount, orderId, status: 'requires_payment_method' }
    };
  }

  async capture(paymentId: string): Promise<{ status: string; rawResponse?: any }> {
    this.logger.log(`[MockPayment] Capturing Payment: ${paymentId}`);
    return {
      status: 'succeeded',
      rawResponse: { id: paymentId, status: 'succeeded', captured: true }
    };
  }

  async refund(paymentId: string, amount: number): Promise<{ status: string; rawResponse?: any }> {
    this.logger.log(`[MockPayment] Refunding Payment: ${paymentId} | Amount: $${amount}`);
    return {
      status: 'refunded',
      rawResponse: { id: paymentId, status: 'refunded', amountRefunded: amount }
    };
  }

  async cancel(paymentId: string): Promise<{ status: string; rawResponse?: any }> {
    this.logger.log(`[MockPayment] Cancelling Payment: ${paymentId}`);
    return {
      status: 'cancelled',
      rawResponse: { id: paymentId, status: 'cancelled' }
    };
  }

  async getStatus(paymentId: string): Promise<{ status: string; rawResponse?: any }> {
    this.logger.log(`[MockPayment] Fetching status for: ${paymentId}`);
    return {
      status: 'succeeded',
      rawResponse: { id: paymentId, status: 'succeeded' }
    };
  }

  async healthCheck(): Promise<boolean> {
    this.logger.log('[MockPayment] Health check successful');
    return true;
  }
}
export default MockPaymentProvider;
