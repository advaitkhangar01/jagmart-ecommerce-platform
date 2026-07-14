import { Global, Module } from '@nestjs/common';
import { EventBroker } from './event-broker.js';

@Global()
@Module({
  providers: [EventBroker],
  exports: [EventBroker],
})
export class EventsModule {}
