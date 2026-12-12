import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'user_preferences', timestamps: true })
export class UserPreference {
  @Prop({ required: true, unique: true }) userId: number;
  @Prop({ default: 'light', enum: ['light', 'dark'] }) theme: string;
  @Prop({ default: 'ar', enum: ['ar', 'en'] }) language: string;
  @Prop({ default: 'md', enum: ['sm', 'md', 'lg'] }) fontSize: string;
  @Prop({ default: 10, min: 5, max: 50 }) itemsPerPage: number;
  @Prop({ default: true }) emailNotifications: boolean;
}
export type UserPreferenceDocument = HydratedDocument<UserPreference>;
export const UserPreferenceSchema = SchemaFactory.createForClass(UserPreference);
