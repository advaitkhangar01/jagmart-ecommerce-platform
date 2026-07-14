export interface PaymentProvider {
  createPaymentIntent(
    amount: number,
    orderId: string
  ): Promise<{ paymentId: string; clientSecret?: string; rawResponse?: any }>;
  
  capture(paymentId: string): Promise<{ status: string; rawResponse?: any }>;
  
  refund(paymentId: string, amount: number): Promise<{ status: string; rawResponse?: any }>;
  
  cancel(paymentId: string): Promise<{ status: string; rawResponse?: any }>;
  
  getStatus(paymentId: string): Promise<{ status: string; rawResponse?: any }>;
  
  healthCheck(): Promise<boolean>;
}

export const PAYMENT_PROVIDER_TOKEN = 'PaymentProvider';
