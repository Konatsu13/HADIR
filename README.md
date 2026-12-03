# HADIR

HADIR is a Laravel 13, React 19, Inertia.js 3, and Supabase PostgreSQL school
attendance application.

## Initial setup

Requirements:

- PHP 8.3+
- Composer
- Node.js and npm
- A Supabase PostgreSQL database (recommended) or SQLite only for local testing

```powershell
composer install
npm install
Copy-Item .env.example .env
php artisan key:generate
```

Configure Supabase in `.env`:

```dotenv
DB_CONNECTION=pgsql
DB_HOST=your-project.pooler.supabase.com
DB_PORT=5432
DB_DATABASE=postgres
DB_USERNAME=postgres.your-project-ref
DB_PASSWORD=your-database-password
DB_SSLMODE=require
```

Apply migrations only after verifying the target database:

```powershell
php artisan migrate
```

Do not run `migrate:fresh`, `db:wipe`, or any destructive reset against a
database containing school data.

Groq and Gemini are optional. Configure only the provider used for live testing:

```dotenv
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-120b
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.8-flash
HADIR_AI_PROVIDER=gemini
```

## Development workflow

Run Laravel and Vite together:

```powershell
npm run dev:full
```

Open `http://127.0.0.1:8000/`. The command starts both processes and stops
both when one process exits.

To run the processes in separate terminals:

```powershell
php artisan serve --host=127.0.0.1 --port=8000
npm run dev
```

## Backend-only workflow with compiled assets

```powershell
npm run build
php artisan serve --host=127.0.0.1 --port=8000
```

Do not delete the compiled `public/build` directory. Remove a stale
`public/hot` file before switching from Vite development mode to compiled
assets. If `public/hot` exists while `npm run dev` is stopped, Laravel will
send browser asset requests to the stopped Vite server.

## Troubleshooting

- **Blank page:** Run `npm run dev:full`, or remove `public/hot` and run
  `npm run build` before starting Laravel.
- **Vite connection refused:** Start `npm run dev` and keep it running.
- **Manifest not found:** Run `npm run build`.
- **Inertia page not found:** Confirm the page exists under
  `resources/js/pages` and the component name uses the matching slash-based path.
- **HTTP 500:** Run `php artisan config:clear`, `php artisan route:clear`, and
  `php artisan view:clear`, then inspect `storage/logs/laravel.log`.
- **Missing assets:** Rebuild assets with `npm run build` and verify
  `public/build/manifest.json`.
- **Database connection error:** Verify PostgreSQL host, credentials, SSL mode,
  and network access. Never commit database passwords or API keys.
- **Stale Laravel cache:** Run `php artisan optimize:clear`.
