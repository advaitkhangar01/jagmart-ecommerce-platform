import { Injectable } from '@nestjs/common';
import * as dotenv from 'dotenv';
import * as path from 'path';

export interface AppConfig {
  PORT: number;
  DATABASE_URL: string;
  REDIS_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  INVENTORY_RESERVATION_TTL_MINUTES: number;
  RETURN_POLICY_WINDOW_DAYS: number;
}

@Injectable()
export class ConfigService {
  private readonly config: AppConfig;

  constructor() {
    // Load .env file from root if it exists
    dotenv.config({ path: path.join(__dirname, '../../../../.env') });

    this.config = {
      PORT: this.getNumber('PORT', 3001),
      DATABASE_URL: this.getString('DATABASE_URL', 'postgresql://postgres:postgres@localhost:5432/jagmart?schema=public'),
      REDIS_URL: this.getString('REDIS_URL', 'redis://localhost:6379'),
      JWT_ACCESS_SECRET: this.getString('JWT_ACCESS_SECRET', 'super-secret-access-key-12345'),
      JWT_REFRESH_SECRET: this.getString('JWT_REFRESH_SECRET', 'super-secret-refresh-key-12345'),
      INVENTORY_RESERVATION_TTL_MINUTES: this.getNumber('INVENTORY_RESERVATION_TTL_MINUTES', 10),
      RETURN_POLICY_WINDOW_DAYS: this.getNumber('RETURN_POLICY_WINDOW_DAYS', 7),
    };
  }

  private getString(key: string, fallback: string): string {
    return process.env[key] || fallback;
  }

  private getNumber(key: string, fallback: number): number {
    const val = process.env[key];
    if (!val) return fallback;
    const parsed = parseInt(val, 10);
    return isNaN(parsed) ? fallback : parsed;
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.config[key];
  }
}
export default ConfigService;
