import { Readable } from 'stream';

export interface StorageProvider {
  uploadFile(file: Buffer, key: string): Promise<string>;
  getFileStream(key: string): Promise<Readable>;
  deleteFile(key: string): Promise<void>;
}

export const STORAGE_PROVIDER_TOKEN = 'StorageProvider';
