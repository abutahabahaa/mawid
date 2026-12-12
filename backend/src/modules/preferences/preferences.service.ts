import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UserPreference, UserPreferenceDocument } from './schemas/user-preference.schema';

@Injectable()
export class PreferencesService {
  constructor(@InjectModel(UserPreference.name) private readonly model: Model<UserPreferenceDocument>) {}

  async get(userId: number) {
    return this.model
      .findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { upsert: true, new: true, setDefaultsOnInsert: true })
      .lean();
  }

  async update(userId: number, dto: UpdatePreferencesDto) {
    const changes = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    return this.model
      .findOneAndUpdate({ userId }, { $set: changes }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true })
      .lean();
  }

  async notificationSettings(userId: number): Promise<{ language: 'ar' | 'en'; emailNotifications: boolean }> {
    const pref = await this.model.findOne({ userId }).lean();
    return {
      language: pref?.language === 'en' ? 'en' : 'ar',
      emailNotifications: pref?.emailNotifications ?? true,
    };
  }
}
