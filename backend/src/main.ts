import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { seedDatabase } from './database/seed';
import { setupApp } from './setup-app';

async function bootstrap() {
  const app = setupApp(await NestFactory.create(AppModule));
  app.enableShutdownHooks();
  const port = app.get(ConfigService).get<number>('port')!;
  if (process.env.SEED_DEMO === 'true') await seedDatabase(app);
  await app.listen(port, '0.0.0.0');
  Logger.log(`Mawid API running on http://localhost:${port}/api`, 'Bootstrap');
}
bootstrap();
