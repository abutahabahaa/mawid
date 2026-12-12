import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    // PostgreSQL connection
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('db.url'),
        ssl: config.get<boolean>('db.ssl') ? { rejectUnauthorized: false } : false,
        autoLoadEntities: true,
        synchronize: config.get<boolean>('db.sync'),
      }),
    }),
  ],
})
export class SqlDatabaseModule {}
