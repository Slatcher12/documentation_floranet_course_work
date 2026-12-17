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

/** Цільовий інтерфейс (Target) для всіх каналів сповіщень. */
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

// ---------------------------------------------------------------------------
// "Сторонні" SDK з несумісними інтерфейсами (Adaptee). У реальному проєкті це
// були б бібліотеки SMS-шлюзу та поштового сервісу; тут — імітації, що пишуть
// повідомлення у data/outbox/*.jsonl, щоб їх можна було переглянути.
// ---------------------------------------------------------------------------

export class LegacySmsGateway {
  /** Приймає номер у форматі E.164 та текст латиницею/кирилицею до 160 символів. */
  transmit(payload: { msisdn: string; body: string; sender: string }): { code: number; id: string } {
    const id = `sms-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    appendOutbox('sms.jsonl', { id, at: new Date().toISOString(), ...payload });
    return { code: 200, id };
  }
}

export class SimpleMailClient {
  deliver(envelope: { to: string[]; subject: string; html: string; from: string }): Promise<string> {
    const id = `mail-${Date.now()}`;
    appendOutbox('mail.jsonl', { id, at: new Date().toISOString(), ...envelope });
    return Promise.resolve(id);
  }
}

/**
 * GoF Adapter — пристосовує API SMS-шлюзу до інтерфейсу `NotificationChannel`.
 * Нормалізує номер телефону до E.164 і обрізає текст до 160 символів.
 */
export class SmsChannelAdapter implements NotificationChannel {
  readonly name = 'sms';
  constructor(private readonly gateway: LegacySmsGateway, private readonly sender = 'FloraNet') {}

  supports(user: User): boolean {
    return user.notifySms && !!user.phone;
  }

  send(user: User, msg: NotificationMessage): void {
    const body = `${msg.title}. ${msg.message}`.slice(0, 160);
    const result = this.gateway.transmit({ msisdn: SmsChannelAdapter.toE164(user.phone!), body, sender: this.sender });
    if (result.code !== 200) throw new Error(`SMS gateway error ${result.code}`);
  }

  static toE164(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('380')) return `+${digits}`;
    if (digits.startsWith('0')) return `+38${digits}`;
    return `+${digits}`;
  }
}

/** GoF Adapter — пристосовує асинхронний поштовий клієнт до `NotificationChannel`. */
export class EmailChannelAdapter implements NotificationChannel {
  readonly name = 'email';
  constructor(private readonly client: SimpleMailClient, private readonly from = 'no-reply@floranet.local') {}

  supports(user: User): boolean {
    return user.notifyEmail;
  }

  send(user: User, msg: NotificationMessage): void {
    const html = `<h2>${msg.title}</h2><p>${msg.message}</p><p>— FloraNet 🌸</p>`;
    this.client.deliver({ to: [user.email], subject: msg.title, html, from: this.from }).catch((e) => console.error('[mail]', e));
  }
}
