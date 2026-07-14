import { Module } from '@nestjs/common';
import { ConfigModule } from './common/config/config.module.js';
import { PrismaModule } from './common/prisma/prisma.module.js';
import { AuditModule } from './common/audit/audit.module.js';
import { EventsModule } from './common/events/events.module.js';
import { StorageModule } from './common/providers/storage/storage.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { DeliveryModule } from './modules/delivery/delivery.module.js';
import { ProcurementModule } from './modules/procurement/procurement.module.js';
import { HealthModule } from './common/health/health.module.js';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuditModule,
    EventsModule,
    StorageModule,
    AuthModule,
    CatalogModule,
    InventoryModule,
    OrdersModule,
    DeliveryModule,
    ProcurementModule,
    HealthModule
  ]
})
export class AppModule {}
