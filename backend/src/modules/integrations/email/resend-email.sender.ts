import { Logger } from '@nestjs/common';
import { EmailMessage, EmailResult, EmailSender } from './email-sender.interface';

export class ResendEmailSender implements EmailSender {
  private readonly logger = new Logger(ResendEmailSender.name);

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: EmailMessage): Promise<EmailResult> {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: this.from, to: [message.to], subject: message.subject, html: message.html }),
        signal: AbortSignal.timeout(8000),
      });
      const body: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        this.logger.warn(`Resend rejected e-mail to ${message.to}: ${res.status} ${body?.message ?? ''}`);
        return { status: 'failed', error: body?.message ?? `HTTP ${res.status}` };
      }
      return { status: 'sent', providerId: body.id };
    } catch (err) {
      this.logger.error(`E-mail service unreachable: ${(err as Error).message}`);
      return { status: 'failed', error: (err as Error).message };
    }
  }
}
