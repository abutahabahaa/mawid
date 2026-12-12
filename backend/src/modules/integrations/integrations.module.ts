import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AladhanCalendarProvider } from './calendar/aladhan-calendar.provider';
import { CALENDAR_PROVIDER } from './calendar/calendar-provider.interface';
import { ConsoleEmailSender } from './email/console-email.sender';
import { EMAIL_SENDER } from './email/email-sender.interface';
import { ResendEmailSender } from './email/resend-email.sender';
import { IntegrationsController } from './integrations.controller';

@Global()
@Module({
  controllers: [IntegrationsController],
  providers: [
    {
      provide: EMAIL_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const key = config.get<string>('mail.resendApiKey');
        // no API key -> just print the email in the console
        return key ? new ResendEmailSender(key, config.get<string>('mail.from')!) : new ConsoleEmailSender();
      },
    },
    {
      provide: CALENDAR_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => new AladhanCalendarProvider(config.get<string>('calendar.apiUrl')!),
    },
  ],
  exports: [EMAIL_SENDER, CALENDAR_PROVIDER],
})
export class IntegrationsModule {}
