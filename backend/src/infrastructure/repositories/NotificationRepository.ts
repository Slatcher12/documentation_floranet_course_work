import { Notification } from '../../domain/types';
import { BaseRepository, bool } from './BaseRepository';

const map = (r: any): Notification => ({
  id: r.id,
  userId: r.user_id,
  type: r.type,
  title: r.title,
  message: r.message,
  isRead: bool(r.is_read),
  createdAt: r.created_at,
});

export class NotificationRepository extends BaseRepository {
  create(userId: number, type: string, title: string, message: string): Notification {
    const info = this.db
      .prepare('INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)')
      .run(userId, type, title, message);
    return map(this.db.prepare('SELECT * FROM notifications WHERE id = ?').get(info.lastInsertRowid));
  }

  findByUser(userId: number, limit = 100): Notification[] {
    return this.db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT ?')
      .all(userId, limit)
      .map(map);
  }

  unreadCount(userId: number): number {
    return (this.db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND is_read = 0').get(userId) as { c: number }).c;
  }

  markRead(userId: number, id: number): void {
    this.db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, userId);
  }

  markAllRead(userId: number): void {
    this.db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(userId);
  }
}
