import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema } from 'mongoose';

@Schema({ collection: 'notifications', timestamps: true })
export class Notification {
  @Prop({ required: true, index: true }) userId: number;
  @Prop({ required: true }) type: string;
  @Prop({ required: true }) title: string;
  @Prop({ required: true }) message: string;
  @Prop({ default: false }) read: boolean;
  @Prop({ default: 'skipped' }) emailStatus: string;
  @Prop({ type: MongooseSchema.Types.Mixed }) translations?: Record<string, { title: string; message: string }>;
  @Prop({ type: MongooseSchema.Types.Mixed }) meta?: Record<string, unknown>;
  createdAt?: Date;
}
export type NotificationDocument = HydratedDocument<Notification>;
export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ userId: 1, createdAt: -1 });
