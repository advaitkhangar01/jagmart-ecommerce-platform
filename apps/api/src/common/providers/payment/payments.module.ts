import { Module } from '@nestjs/common';
import { PAYMENT_PROVIDER_TOKEN } from './payment.provider.js';
import { MockPaymentProvider } from './mock-payment.provider.js';

@Module({
  providers: [
    {
      provide: PAYMENT_PROVIDER_TOKEN,
      useClass: MockPaymentProvider,
    },
  ],
  exports: [PAYMENT_PROVIDER_TOKEN],
})
export class PaymentsModule {}
