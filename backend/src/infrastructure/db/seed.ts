import bcrypt from 'bcryptjs';
import { Database } from './Database';

/**
 * Початкове наповнення БД демонстраційними даними:
 * події, квіти, опції, салони, букети, користувачі та історія замовлень за 2 місяці
 * (щоб звіти одразу мали що показувати).
 */
export function seedIfEmpty(): void {
  const db = Database.getInstance().connection;
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number };
  if (c > 0) return;
  seed();
}

export function seed(): void {
  const db = Database.getInstance().connection;

  db.transaction(() => {
    // --- Події ---------------------------------------------------------------
    const ev = db.prepare('INSERT INTO events (code, title, description, icon) VALUES (?, ?, ?, ?)');
    ev.run('wedding', 'Весілля', 'Букети нареченої, бутоньєрки та декор для урочистості', '💍');
    ev.run('birthday', 'День народження', 'Яскраві букети та композиції в коробках', '🎂');
    ev.run('valentine', 'День Валентина', 'Романтичні букети для коханих', '❤️');
    ev.run('funeral', 'Похорон', 'Стримані траурні букети та вінки', '🕯️');
    ev.run('anniversary', 'Ювілей', 'Солідні композиції в кошиках', '🎉');

    // --- Квіти та зелень ----------------------------------------------------------
    const fl = db.prepare('INSERT INTO flowers (name, kind, color, price, stock) VALUES (?, ?, ?, ?, ?)');
    const flowers: [string, string, string, number, number][] = [
      ['Троянда червона', 'flower', '#c1121f', 65, 600],
      ['Троянда біла', 'flower', '#f8f9fa', 65, 500],
      ['Троянда рожева', 'flower', '#ff8fab', 60, 500],
      ['Тюльпан', 'flower', '#ff595e', 35, 700],
      ['Півонія', 'flower', '#f4acb7', 140, 250],
      ['Гербера', 'flower', '#ff9f1c', 45, 400],
      ['Лілія', 'flower', '#fff1e6', 110, 250],
      ['Хризантема біла', 'flower', '#f1f1f1', 50, 400],
      ['Хризантема кущова', 'flower', '#ffd60a', 70, 300],
      ['Альстромерія', 'flower', '#e07a5f', 55, 350],
      ['Еустома', 'flower', '#b8a1e3', 85, 250],
      ['Соняшник', 'flower', '#ffc300', 75, 200],
      ['Гіпсофіла', 'greenery', '#fdfdfd', 40, 400],
      ['Евкаліпт', 'greenery', '#8fbc8f', 45, 400],
      ['Рускус', 'greenery', '#2d6a4f', 25, 500],
      ['Папороть', 'greenery', '#40916c', 20, 500],
    ];
    for (const f of flowers) fl.run(...f);
    const fid = (name: string) => (db.prepare('SELECT id FROM flowers WHERE name = ?').get(name) as { id: number }).id;

    // --- Опції (декоратори) ----------------------------------------------------------
    const op = db.prepare('INSERT INTO options (code, kind, name, price) VALUES (?, ?, ?, ?)');
    const options: [string, string, string, number][] = [
      ['pack-none', 'packaging', 'Без упаковки', 0],
      ['pack-craft', 'packaging', 'Крафт-папір', 60],
      ['pack-film', 'packaging', 'Матова плівка', 80],
      ['pack-silk', 'packaging', 'Шовкова обмотка ніжки', 120],
      ['pack-hatbox', 'packaging', 'Капелюшна коробка', 350],
      ['pack-heartbox', 'packaging', 'Коробка-серце', 420],
      ['pack-basket', 'packaging', 'Плетений кошик', 380],
      ['ribbon-satin-white', 'ribbon', 'Атласна біла', 40],
      ['ribbon-satin-red', 'ribbon', 'Атласна червона', 40],
      ['ribbon-satin-color', 'ribbon', 'Атласна кольорова', 40],
      ['ribbon-mourning', 'ribbon', 'Траурна стрічка з написом', 150],
      ['card-classic', 'card', 'Листівка класична', 30],
      ['card-premium', 'card', 'Дизайнерська листівка', 70],
      ['card-mourning', 'card', 'Траурна картка', 30],
      ['extra-topper', 'extra', 'Топпер (серце / Happy Birthday)', 90],
      ['extra-pearls', 'extra', 'Перлинні шпильки', 110],
      ['extra-chocolate', 'extra', 'Коробка цукерок', 260],
      ['extra-balloon', 'extra', 'Повітряна кулька', 120],
    ];
    for (const o of options) op.run(...o);

    // --- Салони -------------------------------------------------------------------------
    const sl = db.prepare('INSERT INTO salons (name, address, phone, open_hours) VALUES (?, ?, ?, ?)');
    sl.run('FloraNet Центр', 'м. Львів, пл. Ринок, 12', '+380 32 200 11 01', '08:00–21:00');
    sl.run('FloraNet Сихів', 'м. Львів, просп. Червоної Калини, 60', '+380 32 200 11 02', '09:00–20:00');
    sl.run('FloraNet Левандівка', 'м. Львів, вул. Широка, 87', '+380 32 200 11 03', '09:00–19:00');
    sl.run('FloraNet Політехніка', 'м. Львів, вул. Степана Бандери, 12', '+380 32 200 11 04', '08:30–20:00');

    // --- Налаштування -------------------------------------------------------------------
    const st = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
    st.run('delivery_standard_price', '120');
    st.run('delivery_express_price', '250');
    st.run('free_delivery_threshold', '2500');
    st.run('custom_assembly_fee', '150');

    // --- Букети -------------------------------------------------------------------------
    const bq = db.prepare(
      'INSERT INTO bouquets (name, description, event_code, work_fee, is_new, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    const bi = db.prepare('INSERT INTO bouquet_items (bouquet_id, flower_id, quantity) VALUES (?, ?, ?)');
    const bouquets: [string, string, string | null, number, number, [string, number][]][] = [
      ['Ніжність нареченої', 'Компактний букет нареченої з білих троянд, півоній і гіпсофіли.', 'wedding', 250, 0,
        [['Троянда біла', 9], ['Півонія', 5], ['Гіпсофіла', 3], ['Евкаліпт', 2]]],
      ['Біла класика', 'Елегантні білі троянди з евкаліптом — для церемонії та гостей.', 'wedding', 150, 0,
        [['Троянда біла', 15], ['Евкаліпт', 3]]],
      ['Сонячний настрій', 'Соняшники, гербери та кущова хризантема — заряд позитиву.', 'birthday', 120, 0,
        [['Соняшник', 5], ['Гербера', 7], ['Хризантема кущова', 3], ['Рускус', 3]]],
      ['Рожева мрія', 'Рожеві троянди та еустома у ніжній палітрі.', 'birthday', 150, 1,
        [['Троянда рожева', 11], ['Еустома', 5], ['Гіпсофіла', 2]]],
      ['Яскраве свято', 'Мікс тюльпанів, альстромерій і гербер.', 'birthday', 100, 0,
        [['Тюльпан', 9], ['Альстромерія', 5], ['Гербера', 5], ['Папороть', 3]]],
      ['Пристрасть', '25 червоних троянд — класичне зізнання у коханні.', 'valentine', 150, 0,
        [['Троянда червона', 25], ['Рускус', 4]]],
      ['Серце, що б’ється', 'Червоні троянди та тюльпани з гіпсофілою.', 'valentine', 150, 1,
        [['Троянда червона', 11], ['Тюльпан', 6], ['Гіпсофіла', 3]]],
      ['Світла памʼять', 'Стриманий траурний букет із білих хризантем і лілій.', 'funeral', 100, 0,
        [['Хризантема біла', 8], ['Лілія', 2], ['Папороть', 4]]],
      ['Скорбота', 'Білі троянди та хризантеми з темною зеленню.', 'funeral', 100, 0,
        [['Троянда біла', 6], ['Хризантема біла', 6], ['Рускус', 4]]],
      ['Золотий ювілей', 'Розкішна композиція з лілій, троянд і кущових хризантем.', 'anniversary', 300, 1,
        [['Лілія', 5], ['Троянда червона', 9], ['Хризантема кущова', 5], ['Евкаліпт', 4]]],
      ['Весняний тюльпан', '21 тюльпан у крафті — універсальний подарунок.', null, 80, 0,
        [['Тюльпан', 21]]],
      ['Лавандовий вечір', 'Еустома, альстромерія та евкаліпт.', null, 120, 1,
        [['Еустома', 7], ['Альстромерія', 4], ['Евкаліпт', 3]]],
    ];
    bouquets.forEach(([name, desc, event, fee, isNew, items], idx) => {
      const created = new Date(Date.now() - (70 - idx * 5) * 86_400_000).toISOString().replace('T', ' ').slice(0, 19);
      const id = Number(bq.run(name, desc, event, fee, isNew, created).lastInsertRowid);
      for (const [fname, qty] of items) bi.run(id, fid(fname), qty);
    });

    // --- Користувачі ----------------------------------------------------------------------
    const us = db.prepare(
      'INSERT INTO users (email, password_hash, full_name, phone, address, role, card_type, bonus_balance, notify_sms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    const hash = (p: string) => bcrypt.hashSync(p, 10);
    us.run('admin@floranet.ua', hash('admin123'), 'Адміністратор мережі', '+380671111111', null, 'admin', 'bonus', 0, 0);
    us.run('olena@example.com', hash('client123'), 'Олена Коваль', '+380672222222', 'м. Львів, вул. Зелена, 10, кв. 5', 'customer', 'gold', 320, 1);
    us.run('andriy@example.com', hash('client123'), 'Андрій Мельник', '+380673333333', 'м. Львів, вул. Наукова, 7', 'customer', 'bonus', 150, 0);
    us.run('maria@example.com', hash('client123'), 'Марія Шевчук', '+380674444444', 'м. Львів, вул. Городоцька, 120', 'customer', 'social', 80, 0);
    us.run('taras@example.com', hash('client123'), 'Тарас Бондар', '+380675555555', 'м. Львів, вул. Личаківська, 33', 'customer', 'bonus', 50, 0);
    us.run('iryna@example.com', hash('client123'), 'Ірина Ткачук', '+380676666666', 'м. Львів, вул. Стрийська, 45', 'customer', 'bonus', 50, 0);
    us.run('oleh@example.com', hash('client123'), 'Олег Савчук', '+380677777777', 'м. Львів, вул. Сахарова, 2', 'customer', 'social', 50, 0);
    us.run('nazar@example.com', hash('client123'), 'Назар Гнатюк', '+380678888888', 'м. Львів, вул. Кульпарківська, 93', 'customer', 'bonus', 50, 0);
    us.run('sofia@example.com', hash('client123'), 'Софія Лисенко', '+380679999999', 'м. Львів, вул. Франка, 21', 'customer', 'bonus', 50, 0);
  })();
}

/**
 * Історичні замовлення створюються через справжній OrderService (з подіями,
 * списанням складу, нарахуванням бонусів), після чого їм зсувається дата.
 */
export function seedOrderHistory(container: import('../../container').Container): void {
  const db = Database.getInstance().connection;
  const { c } = db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number };
  if (c > 0) return;

  let rnd = 42;
  const rand = () => ((rnd = (rnd * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const pick = <T>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  const customers = container.repos.users.findAll('customer');
  const bouquets = container.repos.bouquets.findAll();
  const salons = container.repos.salons.findAll();
  const options = container.repos.options.findAll();
  const packs = options.filter((o) => o.kind === 'packaging');
  const cards = options.filter((o) => o.kind === 'card');
  const methods = ['pickup', 'standard', 'express'] as const;
  const flowers = container.repos.flowers.findAll().filter((f) => f.kind === 'flower');

  const TOTAL = 52;
  for (let i = 0; i < TOTAL; i++) {
    // Останні 10 замовлень — "сьогоднішні" та ще в роботі, решта — історія за 2 місяці.
    const recent = i >= TOTAL - 10;
    const daysAgo = recent ? 0 : 1 + Math.floor(rand() * 59);
    const user = pick(customers);
    const method = pick<(typeof methods)[number]>([...methods, 'pickup', 'standard']);
    const custom = rand() < 0.2;
    const items = custom
      ? [{ kind: 'custom' as const, name: 'Авторський букет', flowers: [{ flowerId: pick(flowers).id, quantity: pick([5, 7, 9, 11]) }], quantity: 1, optionIds: [pick(packs).id] }]
      : [{ kind: 'catalog' as const, bouquetId: pick(bouquets).id, quantity: rand() < 0.15 ? 2 : 1, optionIds: rand() < 0.6 ? [pick(packs).id, pick(cards).id] : [] }];
    try {
      const order = container.orders.placeOrder(user.id, {
        items,
        salonId: pick(salons).id,
        deliveryMethod: method,
        deliveryAddress: method === 'pickup' ? null : user.address,
        recipientPhone: user.phone,
        greetingText: rand() < 0.5 ? 'З любовʼю!' : null,
      });
      const r = rand();
      const steps = !recent ? (r < 0.12 ? -1 : 5) : Math.floor(r * 4);
      if (steps === -1) container.orders.cancel(order.id, { userId: 1, isAdmin: true }, 'Клієнт не відповідав');
      else for (let s = 0; s < steps; s++) {
        const cur = container.repos.orders.findById(order.id)!;
        if (cur.status === 'completed') break;
        container.orders.advance(order.id);
      }
      const date = new Date(Date.now() - daysAgo * 86_400_000 - (recent ? Math.floor(rand() * 120) * 60_000 : Math.floor(rand() * 10) * 3_600_000))
        .toISOString().replace('T', ' ').slice(0, 19);
      db.prepare('UPDATE orders SET created_at = ?, updated_at = ? WHERE id = ?').run(date, date, order.id);
      db.prepare('UPDATE order_status_history SET changed_at = ? WHERE order_id = ?').run(date, order.id);
    } catch (e) {
      // Деякі випадкові комбінації (напр. парна к-сть квітів) відхиляються валідацією — це нормально.
    }
  }
  // Демо-сповіщення лише за останні дні, щоб кабінет не був переповнений.
  db.prepare(`DELETE FROM notifications WHERE id NOT IN (SELECT id FROM notifications ORDER BY id DESC LIMIT 60)`).run();
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id NOT IN (SELECT id FROM notifications ORDER BY id DESC LIMIT 15)`).run();
}

// CLI: `npm run seed` — перестворює БД з нуля.
if (require.main === module) {
  const fs = require('fs') as typeof import('fs');
  const { config } = require('../../config') as typeof import('../../config');
  if (process.argv.includes('--reset')) {
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(config.dbFile + suffix, { force: true });
  }
  Database.getInstance();
  seed();
  const { createContainer } = require('../../container') as typeof import('../../container');
  seedOrderHistory(createContainer());
  console.log(`✅ База даних заповнена: ${config.dbFile}`);
  Database.reset();
}
