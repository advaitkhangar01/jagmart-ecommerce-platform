import { Injectable, Logger } from '@nestjs/common';
import { StorageProvider } from './storage.provider.js';
import * as fs from 'fs';
import * as path from 'path';
import { Readable } from 'stream';

@Injectable()
export class LocalFilesystemStorageProvider implements StorageProvider {
  private readonly logger = new Logger(LocalFilesystemStorageProvider.name);
  private readonly uploadDir = path.resolve(process.cwd(), 'uploads');

  constructor() {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
      this.logger.log(`Created local storage upload directory at: ${this.uploadDir}`);
    }
  }

  private getFilePath(key: string): string {
    // Sanitize key to prevent directory traversal
    const safeKey = key.replace(/\.\./g, '');
    const fullPath = path.join(this.uploadDir, safeKey);
    // Ensure it doesn't escape uploadDir
    if (!fullPath.startsWith(this.uploadDir)) {
      throw new Error('Invalid storage key paths detected');
    }
    return fullPath;
  }

  async uploadFile(file: Buffer, key: string): Promise<string> {
    const filePath = this.getFilePath(key);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    await fs.promises.writeFile(filePath, file);
    this.logger.log(`Stored file locally at key: ${key}`);
    // Provider independent URL segment
    return `/storage/${key}`;
  }

  async getFileStream(key: string): Promise<Readable> {
    const filePath = this.getFilePath(key);
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found at key: ${key}`);
    }
    return fs.createReadStream(filePath);
  }

  async deleteFile(key: string): Promise<void> {
    const filePath = this.getFilePath(key);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
      this.logger.log(`Deleted file at key: ${key}`);
    }
  }
}
export default LocalFilesystemStorageProvider;
