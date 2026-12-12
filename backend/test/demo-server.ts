import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { MongoDatabaseModule } from '../src/database/mongo-database.module';
import { seedDatabase } from '../src/database/seed';
import { setupApp } from '../src/setup-app';
import { FakeMongoModule } from './fake-mongo.module';

async function main() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideModule(MongoDatabaseModule).useModule(FakeMongoModule)
    .compile();
  const app = setupApp(moduleRef.createNestApplication());
  await app.init();
  await seedDatabase(app);
  await app.listen(Number(process.env.PORT ?? 4000));
  Logger.log('Demo API (in-memory NoSQL) on http://localhost:4000/api', 'Demo');
}
main();
