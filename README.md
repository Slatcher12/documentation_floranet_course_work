# 🌸 FloraNet — мережа салонів квітів

Курсова робота з дисципліни **«Документування програмного забезпечення та шаблони проєктування»**, **варіант 18 — мережа салонів квітів**.

Веб-застосунок, що імітує роботу мережі квіткових салонів: каталог букетів і авторський конструктор, пропозиції до подій (весілля, день народження, День Валентина, похорон, ювілей), упаковка та доповнення, різні способи доставки, картки клієнтів (бонусна, gold, соціальна), сповіщення, особистий кабінет і адмін-панель зі звітами.

| | |
|---|---|
| Бекенд | Node.js 18+ · TypeScript · Express 4 · SQLite (better-sqlite3) · JWT · zod · Vitest |
| Фронтенд | React 18 · TypeScript · Vite 5 · React Router 6 (без UI-бібліотек, власний CSS) |
| Архітектура | REST API, шарова архітектура (api → application → domain ← infrastructure), DI через Composition Root |
| GoF-патерни | Singleton, Factory Method, Abstract Factory, Builder, Composite, Decorator, Facade, Proxy, Adapter, Strategy, State, Observer, Chain of Responsibility, Template Method |

📄 Повний звіт з діаграмами та скриншотами: [docs/REPORT.md](docs/REPORT.md)

![Головна сторінка](docs/screenshots/01-home.png)

---

## Швидкий старт

**Потрібно:** Node.js ≥ 18 (перевірено на 20.18) і npm. Окремий сервер БД не потрібен: SQLite-файл створиться автоматично.

```bash
git clone <URL-репозиторію> floranet
cd floranet

npm run setup      # встановлює залежності бекенду й фронтенду та заповнює БД демо-даними
```

### Варіант А: режим розробки (два термінали)

```bash
npm run dev:backend    # API: http://localhost:4000/api  (hot-reload через tsx)
npm run dev:frontend   # UI:  http://localhost:5173       (Vite проксує /api → :4000)
```

Відкрийте **http://localhost:5173**.

### Варіант Б: один процес (production-збірка)

```bash
npm run build      # збирає фронтенд у frontend/dist
npm start          # бекенд роздає API і зібраний фронтенд
```

Відкрийте **http://localhost:4000**.

### Демо-акаунти

| Роль | E-mail | Пароль |
|---|---|---|
| Адміністратор | `admin@floranet.ua` | `admin123` |
| Клієнт (Gold-картка) | `olena@example.com` | `client123` |
| Клієнт (бонусна картка) | `andriy@example.com` | `client123` |
| Клієнт (соціальна картка) | `maria@example.com` | `client123` |

На сторінці входу є кнопки, що підставляють ці дані.

### Корисні команди

| Команда | Що робить |
|---|---|
| `npm test` | 21 модульний та інтеграційний тест (патерни, оформлення замовлення, звіти) |
| `npm run seed` | Перестворює БД з нуля (`backend/data/floranet.db`) з історією замовлень за 2 місяці |
| `npm --prefix backend run build` | Компіляція TypeScript бекенду в `backend/dist` |

### Змінні оточення (необовʼязково)

| Змінна | За замовчуванням | Опис |
|---|---|---|
| `PORT` | `4000` | Порт API |
| `JWT_SECRET` | `floranet-dev-secret-change-me` | Секрет для підпису токенів (**змініть у production**) |
| `DB_FILE` | `backend/data/floranet.db` | Шлях до файлу SQLite |
| `OUTBOX_DIR` | `backend/data/outbox` | Куди «надсилаються» e-mail/SMS (імітація: `*.jsonl`) |
| `CATALOG_CACHE_TTL_MS` | `60000` | TTL кешу каталогу (Proxy) |

---

## Функціональність

**Клієнт (гість / зареєстрований):**
- каталог букетів з фільтрами за подією, ціною, пошуком, новинками; ілюстрації букетів генеруються з їхнього складу (SVG);
- сторінка букета: склад, порада флориста до події, вибір упаковки, стрічки, листівки та доповнень із живим перерахунком ціни;
- **конструктор авторського букета**: квіти та зелень поштучно, підказки палітри до події, правила флористики (непарна кількість для свят, парна для траурних);
- кошик і оформлення: самовивіз, курʼєр або експрес, вибір салону, дата, отримувач, шаблони привітань до події, знижка за карткою, оплата бонусами (до 30 %);
- особистий кабінет: картка лояльності та прогрес до Gold, активні й усі замовлення з таймлайном статусів, скасування, повтор замовлення, сповіщення, профіль і канали сповіщень (e-mail/SMS).

**Адміністратор:**
- дашборд (виручка, замовлення в роботі, залишки на складі, статистика кешу);
- обробка замовлень (перехід статусів за State-машиною, скасування з поверненням на склад);
- CRUD букетів (редактор складу з превʼю), квітів і складу, упаковки та опцій, салонів;
- клієнти: призначення типу картки, коригування бонусів;
- розсилки акцій усім клієнтам; налаштування тарифів доставки;
- 6 звітів за період із діаграмою та експортом у CSV.

## REST API (основне)

| Метод | Шлях | Опис |
|---|---|---|
| GET | `/api/bouquets?event=&search=&minPrice=&maxPrice=&isNew=&sort=` | Каталог |
| GET | `/api/bouquets/:id` | Букет зі складом і ціною |
| GET | `/api/events`, `/api/events/:code/offer` | Події та пропозиції до події (Abstract Factory) |
| GET | `/api/flowers`, `/api/options`, `/api/salons`, `/api/delivery-methods`, `/api/loyalty-cards` | Довідники |
| POST | `/api/pricing/quote` | Розрахунок вартості позицій кошика |
| POST | `/api/auth/register`, `/api/auth/login` | Реєстрація / вхід (JWT) |
| GET/PATCH | `/api/me` | Профіль, картка, к-сть непрочитаних сповіщень |
| GET | `/api/me/notifications` (+ `POST …/:id/read`, `…/read-all`) | Сповіщення |
| POST | `/api/orders/quote`, `/api/orders` | Персональний розрахунок / оформлення замовлення |
| GET | `/api/orders`, `/api/orders/:id` | Мої замовлення |
| POST | `/api/orders/:id/cancel` | Скасування |
| * | `/api/admin/{orders,bouquets,flowers,options,salons,users,promotions,settings,reports}` | Адмін-панель (роль `admin`) |

## Структура репозиторію

```
backend/
  src/
    domain/          бізнес-правила та GoF-патерни (без залежності від БД/HTTP)
      bouquet/       Composite (BouquetComponent), Builder (CustomBouquetBuilder)
      pricing/       Decorator (PricedProduct та декоратори опцій)
      delivery/      Strategy + Factory Method (DeliveryStrategy)
      loyalty/       Strategy + Factory Method (LoyaltyCard)
      order/         State (OrderState), Chain of Responsibility (OrderValidator)
      events/        Observer + Singleton (EventBus), доменні події
      offers/        Abstract Factory (EventOfferFactory)
    application/     сценарії: OrderFacade (Facade), PricingService, CatalogService,
                     NotificationService, LoyaltyService (Observers), reports/ (Template Method)
    infrastructure/  Database (Singleton), репозиторії, CachedBouquetRepositoryProxy (Proxy),
                     notifications/ (Adapter для SMS/e-mail)
    api/             Express-маршрути, middleware, zod-схеми
    container.ts     Composition Root (DI)
    __tests__/       тести Vitest
frontend/
  src/ api/ context/ components/ pages/ pages/admin/
docs/
  REPORT.md          звіт до курсової
  diagrams/*.html    джерела UML-діаграм (відкриваються в браузері)
  images/*.png       діаграми
  screenshots/*.png  скриншоти інтерфейсу
```

## Діаграма класів

![Діаграма класів](docs/images/class-diagram.png)

Детальний опис патернів, Use Case, ER-, State- і Sequence-діаграм наведено у [звіті](docs/REPORT.md).
