import { Controller, Get, Res, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventBroker } from '../events/event-broker.js';
import * as fs from 'fs';
import { execSync } from 'child_process';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventBroker: EventBroker
  ) {}

  @Get('live')
  live(@Res() res: Response) {
    return res.status(HttpStatus.OK).json({ status: 'UP', timestamp: new Date().toISOString() });
  }

  @Get('ready')
  async ready(@Res() res: Response) {
    try {
      // 1. Check PostgreSQL
      await this.prisma.$queryRaw`SELECT 1`;

      // 2. Check Redis connection
      const redis = this.eventBroker.getRedisConnection();
      if (redis && redis.status !== 'ready' && redis.status !== 'connecting') {
        throw new Error('Redis connection is offline');
      }

      return res.status(HttpStatus.OK).json({ status: 'READY' });
    } catch (err) {
      return res.status(HttpStatus.SERVICE_UNAVAILABLE).json({
        status: 'DOWN',
        error: (err as Error).message
      });
    }
  }

  @Get('health')
  async health(@Res() res: Response) {
    const healthReport: any = {
      status: 'UP',
      timestamp: new Date().toISOString(),
      checks: {},
      environment: process.env.NODE_ENV || 'development'
    };

    let hasError = false;

    // 1. Postgres Check
    try {
      const start = Date.now();
      await this.prisma.$queryRaw`SELECT 1`;
      healthReport.checks.database = {
        status: 'UP',
        responseTimeMs: Date.now() - start
      };
    } catch (err) {
      hasError = true;
      healthReport.checks.database = {
        status: 'DOWN',
        error: (err as Error).message
      };
    }

    // 2. Redis Check
    const redis = this.eventBroker.getRedisConnection();
    if (redis) {
      healthReport.checks.redis = {
        status: redis.status === 'ready' ? 'UP' : 'DOWN',
        mode: 'BullMQ connection pool'
      };
      if (redis.status !== 'ready') {
        hasError = true;
      }
    } else {
      healthReport.checks.redis = {
        status: 'DOWN',
        mode: 'Local fallback in-memory'
      };
    }

    // 3. Disk Space Check
    try {
      const stats = await fs.promises.statfs(process.cwd());
      const totalBytes = stats.bsize * stats.blocks;
      const freeBytes = stats.bsize * stats.bfree;
      const freePercentage = (freeBytes / totalBytes) * 100;

      healthReport.checks.disk = {
        status: freePercentage > 10 ? 'UP' : 'WARNING',
        totalGb: Number((totalBytes / (1024 * 1024 * 1024)).toFixed(2)),
        freeGb: Number((freeBytes / (1024 * 1024 * 1024)).toFixed(2)),
        freePercentage: Number(freePercentage.toFixed(2))
      };
    } catch (err) {
      healthReport.checks.disk = {
        status: 'UNKNOWN',
        error: (err as Error).message
      };
    }

    // 4. Git Metadata Check (safe execution fallback)
    try {
      const commitHash = execSync('git rev-parse --short HEAD', { stdio: 'pipe' }).toString().trim();
      const branchName = execSync('git rev-parse --abbrev-ref HEAD', { stdio: 'pipe' }).toString().trim();
      healthReport.git = {
        commit: commitHash,
        branch: branchName
      };
    } catch (err) {
      healthReport.git = {
        commit: 'unknown-hash',
        branch: 'unknown-branch'
      };
    }

    if (hasError) {
      healthReport.status = 'DOWN';
      return res.status(HttpStatus.SERVICE_UNAVAILABLE).json(healthReport);
    }

    return res.status(HttpStatus.OK).json(healthReport);
  }
}
export default HealthController;
