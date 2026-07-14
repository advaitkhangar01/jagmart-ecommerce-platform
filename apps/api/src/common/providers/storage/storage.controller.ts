import { Controller, Get, Param, Res, HttpStatus, NotFoundException, Inject } from '@nestjs/common';
import type { Response } from 'express';
import { STORAGE_PROVIDER_TOKEN } from './storage.provider.js';
import type { StorageProvider } from './storage.provider.js';

@Controller('storage')
export class StorageController {
  constructor(
    @Inject(STORAGE_PROVIDER_TOKEN)
    private readonly storageProvider: StorageProvider
  ) {}

  @Get(':key(*)')
  async serveFile(@Param('key') key: string, @Res() res: Response) {
    try {
      const stream = await this.storageProvider.getFileStream(key);
      res.status(HttpStatus.OK);
      // Let express figure out the content type based on path extension
      stream.pipe(res);
    } catch (error) {
      throw new NotFoundException(`Resource not found: ${(error as Error).message}`);
    }
  }
}
export default StorageController;
