import fs from 'fs';
import path from 'path';
import { config } from '../../config';
import { User } from '../../domain/types';
import { NotificationRepository } from '../repositories/NotificationRepository';

export interface NotificationMessage {
  type: string;
  title: string;
  message: string;
}

/** Спільний інтерфейс каналів сповіщень. */
export interface NotificationChannel {
  readonly name: string;
  /** Чи хоче/може користувач отримувати повідомлення цим каналом. */
  supports(user: User): boolean;
  send(user: User, msg: NotificationMessage): void;
}

/** Внутрішні сповіщення в особистому кабінеті (зберігаються у БД). */
export class InAppChannel implements NotificationChannel {
  readonly name = 'in-app';
  constructor(private readonly repo: NotificationRepository) {}
  supports(): boolean {
    return true;
  }
  send(user: User, msg: NotificationMessage): void {
    this.repo.create(user.id, msg.type, msg.title, msg.message);
  }
}

function appendOutbox(file: string, record: unknown): void {
  fs.mkdirSync(config.outboxDir, { recursive: true });
  fs.appendFileSync(path.join(config.outboxDir, file), JSON.stringify(record) + '\n', 'utf8');
}

/**
 * SMS-канал. Номер нормалізується до формату +380…, текст обрізається до 160 символів.
 * Реальний SMS-провайдер не підключено: повідомлення записується у data/outbox/sms.jsonl.
 */
export class SmsChannel implements NotificationChannel {
  readonly name = 'sms';
  constructor(private readonly sender = 'FloraNet') {}

  supports(user: User): boolean {
    return user.notifySms && !!user.phone;
  }

  send(user: User, msg: NotificationMessage): void {
    const body = `${msg.title}. ${msg.message}`.slice(0, 160);
    appendOutbox('sms.jsonl', { at: new Date().toISOString(), to: SmsChannel.toE164(user.phone!), sender: this.sender, body });
  }

  static toE164(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('380')) return `+${digits}`;
    if (digits.startsWith('0')) return `+38${digits}`;
    return `+${digits}`;
  }
}

/** E-mail канал. Лист записується у data/outbox/mail.jsonl замість реальної відправки. */
export class EmailChannel implements NotificationChannel {
  readonly name = 'email';
  constructor(private readonly from = 'no-reply@floranet.local') {}

  supports(user: User): boolean {
    return user.notifyEmail;
  }

  send(user: User, msg: NotificationMessage): void {
    const html = `<h2>${msg.title}</h2><p>${msg.message}</p><p>— FloraNet 🌸</p>`;
    appendOutbox('mail.jsonl', { at: new Date().toISOString(), from: this.from, to: user.email, subject: msg.title, html });
  }
}
