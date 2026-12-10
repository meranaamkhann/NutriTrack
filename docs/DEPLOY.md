# Going live: step by step

This takes you from an empty server to NutriTrack running at your own domain with HTTPS, working email, nightly backups and error alerts. Allow about an hour, plus however long your email provider takes to verify your domain.

What you need before you start:

- A server you control (any small Linux VPS with 2 GB of RAM is enough to begin) with **Docker** and **Docker Compose** installed.
- A **domain name** you can edit DNS for.
- An **email sending service** (SMTP). Examples: Amazon SES, Postmark, Mailgun, Brevo, or your own domain's mailbox host.

## 0. Secrets first (do this before anything else)

An earlier copy of this project had a real `JWT_ACCESS_SECRET` saved in git history. That value must never be used again.

1. Generate a new one: `openssl rand -hex 32`
2. If your repository was ever pushed anywhere, remove old secrets and `node_modules` from its history, or start a fresh repository from these files. With [git-filter-repo](https://github.com/newren/git-filter-repo):
   `git filter-repo --invert-paths --path backend/.env --path-glob '**/node_modules/**'`
   then force-push, and ask anyone else who cloned it to re-clone.
3. Never commit a file called `.env`. `.gitignore` already blocks it.

## 1. Point your domain at the server

Create an **A record** for your domain (for example `app.example.com`) pointing to the server's public IP address. Open ports **80 and 443** in the server's firewall. Caddy needs both to get and renew the HTTPS certificate on its own.

Check it worked before continuing: `dig +short app.example.com` should print your server's IP.

## 2. Set up email

The server will not start in production without SMTP settings, because people can't verify their address or reset a password without email.

1. Create an account with your email service and add your sending domain.
2. Add the DNS records they give you. At minimum **SPF** and **DKIM**; also add a **DMARC** record. Without these, mail often lands in spam.
3. Note the SMTP host, port (usually 587), username and password.

## 3. Configure

```bash
git clone <your repo> nutritrack && cd nutritrack
cp .env.example .env
```

Edit `.env` and fill in every value:

| Setting | What to put |
|---|---|
| `APP_DOMAIN` / `APP_URL` | Your domain, and its full address, e.g. `app.example.com` and `https://app.example.com` |
| `POSTGRES_PASSWORD` | A long random password (`openssl rand -hex 24`) |
| `JWT_ACCESS_SECRET` | The new secret from step 0 |
| `SMTP_*` | From step 2 |
| `CONTACT_EMAIL` | Shown on the Terms and Privacy pages |
| `ANTHROPIC_API_KEY` | Optional. Without it, Describe a meal shows "isn't available right now" |
| `SENTRY_DSN` | Optional. Error alerts (step 7) |

## 4. Start it

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps          # every service should be "running"/"healthy"
docker compose -f docker-compose.prod.yml logs backend # should end with the server listening
```

On every start the backend applies database migrations and makes sure the starter foods exist.

## 5. Check it really works (do all of these)

1. Visit `https://your-domain/api/ready`: it should say `{"status":"ready"}`.
2. Visit the site, **create an account**, and confirm the **verification email arrives in your inbox** (check spam).
3. Click the link, finish setup, log a food, **reload the page**. You should still be signed in.
4. Use "Forgot password" and confirm that email arrives too.
5. **Log out and back in** from a phone to check the installed-app and mobile layout.

## 6. Grow the food database

The app ships with about 66 starter foods. For a real launch, import the USDA database:

1. Download **SR Legacy** (CSV) from <https://fdc.nal.usda.gov/download-datasets> and unzip it.
2. Run it (the folder is mounted read-only into a one-off container):

```bash
docker compose -f docker-compose.prod.yml run --rm \
  -v /path/to/unzipped/FoodData_Central_sr_legacy:/data:ro \
  backend node dist/db/import-usda.js /data
```

It is safe to run again; nothing is duplicated. Barcode lookups (Open Food Facts) need no setup.

**Making yourself an admin** (to review shared foods under "Food review"):

```bash
docker compose -f docker-compose.prod.yml exec db \
  psql -U nutritrack -d nutritrack -c "UPDATE users SET role='ADMIN' WHERE email='you@example.com';"
```

## 7. Monitoring

- **Error alerts:** create a project at sentry.io (Node.js), copy its DSN into `SENTRY_DSN` in `.env`, then `docker compose -f docker-compose.prod.yml up -d`. Request bodies, cookies and headers are never sent.
- **Uptime:** add a free monitor (UptimeRobot, Better Stack, etc.) that checks `https://your-domain/api/ready` every minute and emails you if it fails. This is the check that tells you the database is unreachable.
- **Logs:** `docker compose -f docker-compose.prod.yml logs -f backend`. Logs are JSON, one event per line, with session cookies and passwords removed.

## 8. Backups (and proving they work)

The `backup` service writes a compressed dump to the `backups` volume every 24 hours and keeps 14 days of them.

**A backup on the same machine does not protect you if the machine is lost.** Copy them off the server, for example with rclone to any cloud storage, from a daily cron job:

```bash
docker run --rm -v nutritrack_backups:/b:ro -v ~/.config/rclone:/config/rclone rclone/rclone \
  sync /b remote:nutritrack-backups
```

(The volume name is `<folder name>_backups`; run `docker volume ls` to see it.)

**Test a restore now, before you need one.** This restores the newest backup into a temporary database, compares it with the live one, and deletes the temporary database. It never touches live data:

```bash
docker compose -f docker-compose.prod.yml exec backup /ops/restore-drill.sh
```

You should see a table of row counts and the line `OK: the backup restored cleanly.` Counts for a backup taken earlier today can be slightly lower than live ones; that is normal. Run this once after your first backup exists, and again after any upgrade.

To make a backup on demand: `docker compose -f docker-compose.prod.yml exec backup /ops/backup.sh /backups`.

**If you ever have to recover for real:** create a new empty database, restore into it with `ops/restore.sh` (it refuses to write into a database that already has tables), check it, then change `DATABASE_URL` to point at it.

On a plain server (no Docker) the scripts in `ops/` work directly: `ops/backup.sh` and `ops/restore.sh`, with the standard `PGHOST`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` variables.

## 9. Updating later

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Migrations run automatically and only ever add things. To roll back code, check out the previous version and run the same command; restore a backup only if data was damaged.

## What this guide cannot do for you

- **Legal text.** The Terms and Privacy pages are a starting draft. Have a lawyer review them for the countries you serve. Food and weight records can count as health data.
- **Scaling beyond one server.** Everything here runs on one machine. If you later run several copies of the backend, set `REDIS_URL` so rate limits are shared (this has not been tested against a real Redis).
- **A security review by a third party.** None has been done.

## If something goes wrong

| Symptom | Likely cause |
|---|---|
| The backend keeps restarting; logs say "Invalid environment configuration" | A setting in `.env` is missing or still a placeholder. The message names it. |
| Can't log in over `http://` | Production cookies are HTTPS-only. Use the `https://` address. |
| Signed in, but logged out on every reload | `COOKIE_PATH` doesn't match how the API is reached. With this setup it must be `/api/auth` (the default). |
| Everyone shares one rate limit / one visitor blocks everyone | `TRUST_PROXY` is wrong. Here it must be `2` (Caddy, then nginx). |
| Verification emails never arrive | SMTP credentials, or missing SPF/DKIM. Check `logs backend` for the send error. |
| Certificate errors on first visit | DNS isn't pointing at the server yet, or ports 80/443 are closed. `docker compose logs caddy` explains. |
