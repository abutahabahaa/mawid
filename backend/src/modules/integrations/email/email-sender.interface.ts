export const EMAIL_SENDER = Symbol('EMAIL_SENDER');

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export type EmailResult = { status: 'sent' | 'logged' | 'failed'; providerId?: string; error?: string };

export interface EmailSender {
  send(message: EmailMessage): Promise<EmailResult>;
}
