import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PreferencesController } from './preferences.controller';
import { PreferencesService } from './preferences.service';
import { UserPreference, UserPreferenceSchema } from './schemas/user-preference.schema';

@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: UserPreference.name, schema: UserPreferenceSchema }])],
  controllers: [PreferencesController],
  providers: [PreferencesService],
  exports: [PreferencesService],
})
export class PreferencesModule {}
