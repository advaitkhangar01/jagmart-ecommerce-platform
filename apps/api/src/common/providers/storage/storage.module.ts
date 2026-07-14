import { Module } from '@nestjs/common';
import { STORAGE_PROVIDER_TOKEN } from './storage.provider.js';
import { LocalFilesystemStorageProvider } from './local-storage.provider.js';
import { StorageController } from './storage.controller.js';

@Module({
  controllers: [StorageController],
  providers: [
    {
      provide: STORAGE_PROVIDER_TOKEN,
      useClass: LocalFilesystemStorageProvider,
    },
  ],
  exports: [STORAGE_PROVIDER_TOKEN],
})
export class StorageModule {}
