import { CardType, PublicUser, User } from '../../domain/types';
import { BaseRepository, bool, int } from './BaseRepository';

const map = (r: any): User => ({
  id: r.id,
  email: r.email,
  passwordHash: r.password_hash,
  fullName: r.full_name,
  phone: r.phone,
  address: r.address,
  role: r.role,
  cardType: r.card_type,
  bonusBalance: r.bonus_balance,
  totalSpent: r.total_spent,
  notifyEmail: bool(r.notify_email),
  notifySms: bool(r.notify_sms),
  createdAt: r.created_at,
});

export const toPublicUser = ({ passwordHash: _ph, ...rest }: User): PublicUser => rest;

export class UserRepository extends BaseRepository {
  findById(id: number): User | undefined {
    const r = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return r ? map(r) : undefined;
  }

  findByEmail(email: string): User | undefined {
    const r = this.db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email);
    return r ? map(r) : undefined;
  }

  findAll(role?: string): User[] {
    const rows = role
      ? this.db.prepare('SELECT * FROM users WHERE role = ? ORDER BY id').all(role)
      : this.db.prepare('SELECT * FROM users ORDER BY id').all();
    return rows.map(map);
  }

  customerIds(): number[] {
    return (this.db.prepare(`SELECT id FROM users WHERE role = 'customer'`).all() as { id: number }[]).map((r) => r.id);
  }

  create(u: { email: string; passwordHash: string; fullName: string; phone?: string | null; role?: string; cardType?: CardType }): User {
    const info = this.db
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, phone, role, card_type) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(u.email, u.passwordHash, u.fullName, u.phone ?? null, u.role ?? 'customer', u.cardType ?? 'bonus');
    return this.findById(Number(info.lastInsertRowid))!;
  }

  updateProfile(
    id: number,
    p: { fullName?: string; phone?: string | null; address?: string | null; notifyEmail?: boolean; notifySms?: boolean },
  ): User {
    const cur = this.findById(id)!;
    this.db
      .prepare(
        `UPDATE users SET full_name = ?, phone = ?, address = ?, notify_email = ?, notify_sms = ? WHERE id = ?`,
      )
      .run(
        p.fullName ?? cur.fullName,
        p.phone !== undefined ? p.phone : cur.phone,
        p.address !== undefined ? p.address : cur.address,
        int(p.notifyEmail ?? cur.notifyEmail),
        int(p.notifySms ?? cur.notifySms),
        id,
      );
    return this.findById(id)!;
  }

  setCardType(id: number, cardType: CardType): void {
    this.db.prepare('UPDATE users SET card_type = ? WHERE id = ?').run(cardType, id);
  }

  changeBonus(id: number, delta: number): number {
    this.db.prepare('UPDATE users SET bonus_balance = bonus_balance + ? WHERE id = ?').run(delta, id);
    return this.findById(id)!.bonusBalance;
  }

  addSpent(id: number, amount: number): number {
    this.db.prepare('UPDATE users SET total_spent = ROUND(total_spent + ?, 2) WHERE id = ?').run(amount, id);
    return this.findById(id)!.totalSpent;
  }
}
