# FloraNet — мережа салонів квітів

Курсова робота з дисципліни «Документування ПЗ та шаблони проєктування», варіант 18.

Каталог букетів, конструктор свого букета, пропозиції до подій, упаковка й доставка, картки клієнтів (бонусна, gold, соціальна), сповіщення, особистий кабінет і адмінка.

**Стек:** Node.js + TypeScript + Express + SQLite на бекенді, React + Vite на фронті.

Звіт: [docs/REPORT.docx](docs/REPORT.docx) (або [docs/REPORT.md](docs/REPORT.md))

## Запуск

Потрібен Node.js 18+.

```bash
git clone https://github.com/Slatcher12/documentation_floranet_course_work.git
cd documentation_floranet_course_work
npm run setup     # ставить залежності і створює базу з тестовими даними
npm run build
npm start
```

Відкрити http://localhost:4000

Для розробки можна запустити окремо бек і фронт (у двох терміналах):

```bash
npm run dev:backend    # http://localhost:4000
npm run dev:frontend   # http://localhost:5173
```

## Акаунти для входу

- адмін: `admin@floranet.ua` / `admin123`
- клієнт: `olena@example.com` / `client123`

## Інше

- `npm test` — тести
- `npm run seed` — перестворити базу з тестовими даними
