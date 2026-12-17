import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { DomainError, PublicUser, Role } from '../domain/types';
import { toPublicUser, UserRepository } from '../infrastructure/repositories/UserRepository';

export interface TokenPayload {
  sub: number;
  role: Role;
}

export class AuthService {
  constructor(private readonly users: UserRepository) {}

  register(data: { email: string; password: string; fullName: string; phone?: string | null }): { token: string; user: PublicUser } {
    if (this.users.findByEmail(data.email)) throw new DomainError('Користувач з таким e-mail уже існує', 409);
    const user = this.users.create({
      email: data.email.trim().toLowerCase(),
      passwordHash: bcrypt.hashSync(data.password, 10),
      fullName: data.fullName.trim(),
      phone: data.phone ?? null,
    });
    // Вітальний бонус новому клієнту.
    this.users.changeBonus(user.id, 50);
    return { token: this.sign(user.id, user.role), user: toPublicUser(this.users.findById(user.id)!) };
  }

  login(email: string, password: string): { token: string; user: PublicUser } {
    const user = this.users.findByEmail(email);
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) throw new DomainError('Невірний e-mail або пароль', 401);
    return { token: this.sign(user.id, user.role), user: toPublicUser(user) };
  }

  verify(token: string): TokenPayload {
    try {
      const p = jwt.verify(token, config.jwtSecret) as unknown as { sub: string | number; role: Role };
      return { sub: Number(p.sub), role: p.role };
    } catch {
      throw new DomainError('Сесія недійсна, увійдіть знову', 401);
    }
  }

  private sign(userId: number, role: Role): string {
    return jwt.sign({ sub: String(userId), role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn } as jwt.SignOptions);
  }
}
