# USTA: Authentication, Admin & Privacy

## 1. Supabase

1. Создайте проект в Supabase.
2. В SQL Editor выполните файл:
   `supabase/migrations/202612300001_auth_profiles.sql`
3. В `config.js` добавьте только public значения:
   - `url` — Project URL;
   - `anonKey` — Publishable/anon key.
4. Никогда не добавляйте `SUPABASE_SERVICE_ROLE_KEY` в frontend или этот репозиторий.
5. В Supabase Auth включите:
   - Email provider;
   - Confirm email;
   - Password recovery;
   - Google provider.
6. В Google provider укажите Google OAuth Client ID и Client Secret.
7. В Supabase Auth -> URL Configuration добавьте Redirect URLs:
   - локальный origin проекта, например `http://localhost:4173/`;
   - production URL, например `https://your-domain/`;
   - URL для страницы восстановления.

Администратор назначается триггером только по Email `stoirov407@gmail.com`.
Администраторские действия выполняются SECURITY DEFINER RPC-функциями с проверкой `profiles.role`.
Пользователь не может изменить role, subscription или is_blocked через обычный RLS update.

## 2. Google Cloud

1. Создайте OAuth 2.0 Client ID типа Web application.
2. Для Authorized JavaScript origins добавьте Supabase callback URL из Supabase Google provider:
   `https://<project-ref>.supabase.co`
   и production origin приложения.
3. Для Authorized redirect URIs используйте callback Supabase:
   `https://<project-ref>.supabase.co/auth/v1/callback`
4. Вставьте Client ID и Client Secret только в настройках Supabase Google provider.

## 3. Запуск

Откройте проект через HTTP-сервер, например:

```powers
python -m http.server 4173
```

Затем откройте `http://localhost:4173/index_(1).html`.
Для чистого URL `/` настройте сервер или хостинг так, чтобы индексирующим корнем был этот файл.

Страницы SPA-состояния:
- `/admin`
- `/privacy-policy`

При использовании статического хостинга настройте fallback на `index_(1).html` для этих путей.

## 4. Проверка

- Зарегистрируйте обычный аккаунт и проверьте письмо подтверждения.
- Войдите через Email.
- Проверьте Google OAuth.
- Проверьте восстановление пароля.
- Войдите аккаунтом `stoirov407@gmail.com` и откройте `/admin`.
- Проверьте блокировку пользователя, подписку и управление объявлением.
- Проверьте Accept/Reject/Configure cookies.
- Проверьте `/privacy-policy`.
- Проверьте удаление аккаунта через меню профиля.

## 5. Оплата

Интеграция оплаты намеренно не имитируется.
Таблица `payments` и поля объявления готовы для будущего провайдера.
Первое объявление серверно устанавливается на 7 дней.
Следующее объявление отклоняется, пока не будет активной подписка или подтверждённая платёжная запись 7-дневного открытия.

# Production payment and marketplace

## Public provider status

No payment provider is enabled by default. The UI exposes provider choices, but
`payment-create` returns a configuration error until official provider credentials
and endpoints are installed in Supabase secrets. A payment never becomes `paid`
from the browser success page.

Required server-side secrets:

- Common provider secret pattern:
  `<PREFIX>_ENABLED=true`, `<PREFIX>_API_URL`,
  `<PREFIX>_CREATE_PATH`, `<PREFIX>_STATUS_PATH`,
  `<PREFIX>_AUTH_MODE` (`bearer` or `basic`),
  `<PREFIX>_API_SECRET` or `<PREFIX>_CLIENT_ID` + `<PREFIX>_CLIENT_SECRET`,
  `<PREFIX>_WEBHOOK_MODE=hmac-sha256`,
  `<PREFIX>_WEBHOOK_SECRET`, `<PREFIX>_WEBHOOK_SIGNATURE_HEADER`.
- Prefixes: `DC`, `ESKHATA`, `ALIF`, `VISA_ACQUIRER`.

DC/Eskhata/Alif require official commercial credentials and exact API endpoints.
Visa requires a Tajikistan acquirer contract; Visa itself is a card scheme, not an
acquiring bank.

## Deploy database and functions

Run both SQL migrations in `supabase/migrations` in chronological order.

Deploy:

```powershell
supabase functions deploy payment-create
supabase functions deploy payment-webhook
```

Configure secrets with `supabase secrets set NAME=value`. Configure provider
webhook URL in the provider dashboard:

```text
https://<project-ref>.supabase.co/functions/v1/payment-webhook?provider=<dc|eskhata|alif|visa>
```

Webhook events are persisted with unique `(provider,event_id)` constraints.
Every event is signature checked, provider status is queried when supported,
and service activation uses the `confirm_paid_order` database function exactly once.

## Auction and refunds

Auction bids are accepted only for a user's own listing. A bid can become `paid`
only from a confirmed payment order. Settlement requires the auction end time
and is performed server-side. Win/loss/refund policy must be confirmed by USTA
and the acquiring bank before opening an auction to real users.
