import { Logger } from '@nestjs/common';
import { EmailMessage, EmailResult, EmailSender } from './email-sender.interface';

export class ConsoleEmailSender implements EmailSender {
  private readonly logger = new Logger('EmailConsole');

  async send(message: EmailMessage): Promise<EmailResult> {
    this.logger.log(`[DEV E-MAIL] to=${message.to} subject="${message.subject}"`);
    return { status: 'logged' };
  }
}
