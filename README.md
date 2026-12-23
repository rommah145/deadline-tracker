# Трекер дедлайнів

Вебзастосунок (PWA) для студентів: предмети, дедлайни, календар, синхронізація між пристроями і нагадування.

**Просто користуватися:** нічого завантажувати не треба. Відкрийте адресу сайту, увійдіть і додайте його на головний екран телефона.
Решта цього файлу потрібна тому, хто запускає сайт.

## Подивитися на своєму комп'ютері без акаунтів

Потрібен [Node.js](https://nodejs.org) (LTS). У папці проєкту:

```
npm install
npm run demo
```

Відкрийте http://127.0.0.1:5199, введіть будь-яку пошту і код `123456`. Дані демо зникають після зупинки (Ctrl+C). Google і сповіщення у демо не працюють.

## Налаштування

Назви пунктів меню в сервісах можуть трохи відрізнятися від наведених.

### 1. Supabase: база

1. Зареєструйтеся на [supabase.com](https://supabase.com) і створіть проєкт (план Free, регіон у Європі). Пароль бази збережіть у себе.
2. **SQL Editor → New query**: вставте весь вміст `supabase/migrations/0001_init.sql` і натисніть **Run**. Потім так само `0002_reminders.sql`. Кожен файл виконувати один раз.
3. У налаштуваннях проєкту знайдіть **Project URL** і **Publishable key** (`sb_publishable_...`). Ключ `sb_secret_...` або `service_role` нікому не показуйте і нікуди в цей проєкт не вставляйте.

### 2. GitHub: розміщення сайту

1. Зареєструйтеся на [github.com](https://github.com) і створіть публічний репозиторій `deadline-tracker`.
2. **Settings → Pages → Source**: виберіть **GitHub Actions**.
3. У файлі `.env.production` замініть значення на свої: Project URL і Publishable key.
4. Завантажте код у гілку `main`. Сайт збереться сам і з'явиться за адресою `https://ВАШ-ЛОГІН.github.io/deadline-tracker/`.

### 3. Supabase: адреса сайту

**Authentication → URL Configuration**: у **Site URL** і в **Redirect URLs** впишіть адресу сайту, разом із `/` у кінці.

### 4. Вхід за кодом із листа

Вбудована пошта Supabase не надсилає листи стороннім людям, тому потрібна своя скринька.

1. Створіть окрему скриньку Gmail для застосунку, увімкніть двоетапну перевірку і створіть [пароль застосунку](https://myaccount.google.com/apppasswords).
2. Supabase, **Authentication → Emails → SMTP Settings**, увімкніть Custom SMTP:
   - Host `smtp.gmail.com`, Port `465`
   - Username і Sender email: адреса скриньки
   - Password: пароль застосунку
   - Sender name: `Трекер дедлайнів`
3. **Authentication → Emails → Templates**: у двох шаблонах, **Confirm signup** і **Magic Link**, замініть тему на `Код для входу`, а текст на:

```html
<p>Ваш код для входу в «Трекер дедлайнів»:</p>
<p style="font-size:28px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
<p>Якщо ви не входили, просто проігноруйте цей лист.</p>
```

### 5. Вхід через Google

1. У Supabase відкрийте **Authentication → Sign In / Providers → Google** і скопіюйте **Callback URL**.
2. У [Google Cloud Console](https://console.cloud.google.com) створіть проєкт, відкрийте **Google Auth Platform** і заповніть назву застосунку та пошту. Аудиторія: **External**.
3. **Clients → Create client → Web application**: у **Authorized redirect URIs** вставте Callback URL.
4. Скопіюйте Client ID і Client secret у налаштування Google в Supabase та увімкніть провайдера.
5. **Audience → Publish app**: інакше увійдуть лише додані вручну тестові користувачі.

### 6. Нагадування

1. **Edge Functions → Deploy a new function → Via Editor**: назва `send-reminders`, вставте вміст `supabase/functions/send-reminders/index.ts` і розгорніть.
2. У налаштуваннях функції вимкніть **Verify JWT with legacy secret**. Функція має власну перевірку: без секрету з бази вона відмовляє.
3. У `supabase/cron.sql` замініть `ВАШ-ПРОЄКТ` і виконайте файл у **SQL Editor**. Розклад запускається щохвилини, ключі для сповіщень створяться самі під час першого запуску.

Щоб перевірити останні запуски, виконайте `select status_code, content, created from net._http_response order by id desc limit 5;`. Має бути `200`.

## Встановлення на телефон

- **Android (Chrome):** меню → «Встановити застосунок» або «Додати на головний екран».
- **iPhone (Safari):** «Поділитися» → «На початковий екран». Сповіщення працюють з iOS 16.4 і лише в застосунку, відкритому звідти.

Сповіщення вмикаються окремо на кожному пристрої: **Налаштування → Увімкнути сповіщення на цьому пристрої**.

## Розробка

- `npm run dev`: локальний запуск зі справжнім Supabase, без сповіщень. Щоб перевірити й сповіщення: `npm run build`, потім `npm run preview -- --port 5173`. Спершу скопіюйте `.env.example` як `.env.local` і заповніть. Для входу через Google додайте `http://localhost:5173/` до Redirect URLs.
- `npm test`: перевірка часу, групування, календаря, нагадувань і прав доступу до бази.
- `npm run build`: збірка в папку `dist`.
