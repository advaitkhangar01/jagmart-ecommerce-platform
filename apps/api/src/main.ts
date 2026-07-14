import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ConfigService } from './common/config/config.service.js';
import { Logger } from '@nestjs/common';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  
  // Set global v1 prefix
  app.setGlobalPrefix('api/v1');

  // Enable CORS
  app.enableCors();

  const configService = app.get(ConfigService);
  const port = configService.get('PORT');

  // Enable shutdown hooks for clean process closure (Prisma, background workers)
  app.enableShutdownHooks();

  const runWorker = process.env.RUN_WORKER === 'true';
  const runScheduler = process.env.RUN_SCHEDULER === 'true';

  if (runWorker || runScheduler) {
    await app.init();
    logger.log(`JAGMART ${runWorker ? 'Worker' : 'Scheduler'} process initialized (Background Mode).`);
  } else {
    await app.listen(port);
    logger.log(`JAGMART API is running on: http://localhost:${port}/api/v1`);
  }
}
bootstrap();
