# Deploying Bol-Register (live demo link)

The live site runs the **same Docker image** as `docker compose up`. FastAPI serves the React app, the ANM dashboard and the API from **one HTTPS URL**, so there is no separate frontend host. HTTPS matters: browsers only allow the microphone on `https://`.

**Region.** Fly.io, Render and Railway have no India region (checked 27 Nov 2026); Singapore is the closest. For visit data to rest in India, use Postgres in Mumbai (Supabase, region `ap-south-1`) through `DATABASE_URL`. The data is fake sample data either way.

| Option | App | Data | Notes |
|---|---|---|---|
| **A. Fly.io + volume** (simplest, the live demo) | Singapore `sin` | SQLite on a 1 GB Fly volume | One always-on Machine (`fly.toml`: `auto_stop_machines = "off"`, `min_machines_running = 1`) |
| **B. Fly.io + Supabase** | Singapore `sin` | Postgres in Mumbai `ap-south-1` | Same steps as A, plus one secret |
| C. Render (alternative) | Singapore | Disk (paid plan) or `DATABASE_URL` | Free plan sleeps ~1 min to wake; uses `render.yaml` |

## A. Fly.io with SQLite on a volume

You need a Fly.io account. Check the current pricing and whether a card is needed on their sign-up page; the pricing page was unclear on 27 Nov.

```bash
# 1. Install the CLI and log in
curl -L https://fly.io/install.sh | sh
fly auth login

# 2. Create the app (the name is global; use your own) and put the name in fly.toml
fly apps create bol-register-<you>
#    then edit the first line of fly.toml:  app = "bol-register-<you>"

# 3. Optional: Sarvam keys (better voice and understanding). Never commit keys.
fly secrets set SARVAM_API_KEY=<your key>

# 4. Deploy. The 1 GB volume "bol_data" is created on the first deploy (fly.toml [mounts]).
fly config validate
fly deploy --ha=false

# 5. Open it
fly open            # https://bol-register-<you>.fly.dev
curl https://bol-register-<you>.fly.dev/api/health
```

- `--ha=false` keeps **one Machine**. SQLite lives on that Machine's volume, and volumes do not replicate, so never scale above 1 with option A (`fly scale count 1` fixes it).
- `fly.toml` keeps the Machine always on (no wake-up wait for judges), about $5 a month; Fly asks for a card once the trial ends (`fly auth whoami`, then add one in the dashboard and run `fly deploy --ha=false --remote-only`). To save money after the event, set `auto_stop_machines = "stop"` and `min_machines_running = 0`.
- `DEMO_SANDBOX = "on"` (in `fly.toml`) gives every visitor who passes the human check their own copy of the sample register (`app/sandbox.py`), so visitors never see or reset each other's visits. Copies idle for 3 hours are pruned when space is needed. A phone joins a laptop's copy through the ANM page's "Open on phone" QR (one-time link, asks before joining).
- Short links for posters and QR codes: `/try` opens the app and `/try/anm` the dashboard (both after the human check).
- To reset the demo data, use **Reset demo data** in the ANM dashboard footer.
- Fly keeps daily volume snapshots (5 days by default).

**Troubleshooting** (from the first deploy, 27 Nov):
- `fly deploy` hung for 15 minutes: flyctl's background agent was not running (`fly doctor` showed it). Fix it with `fly agent restart`.
- `fly deploy --local-only` timed out pushing layers to `registry.fly.io` from a slow connection. `fly deploy --ha=false --remote-only` builds on Fly's Depot builder instead: only the ~175 kB source context is uploaded, and the build took about 3 minutes.

## B. Fly.io with Postgres in Mumbai (Supabase)

1. Create a Supabase project and choose **South Asia (Mumbai)**. The region cannot be changed later.
2. Copy the Postgres connection string from the project's **Connect** panel. If a direct connection fails from Fly, use the session-pooler string.
3. Follow A, and also set the secret:
   ```bash
   fly secrets set DATABASE_URL='postgresql://...:...@...:5432/postgres?sslmode=require'
   fly deploy --ha=false
   ```
4. `GET /api/health` now reports `"database": "postgresql"`. The tables and sample data are created on first start. The volume stays mounted but unused; you can delete the `[mounts]` section if you only use Postgres.

`postgres://` and `postgresql://` URLs both work; the app switches them to the psycopg 3 driver itself.

## C. Render (alternative)

1. In Render, choose **New → Blueprint** and point it at this GitHub repo. It reads `render.yaml`: a Docker web service in Singapore with a 1 GB disk at `/app/data` on the Starter plan.
2. Fill in `SARVAM_API_KEY` and `DATABASE_URL` in the dashboard if you use them. Both are optional.
3. Render sets `PORT`; the image listens on `$PORT` automatically.

On the free plan, remove the `disk` block and set `DATABASE_URL` (free web services have no disk and sleep after 15 minutes).

## Checking a deployment

```bash
curl https://<your-host>/api/health     # {"status":"ok", ..., "database": "sqlite" | "postgresql"}
uv run --with playwright python e2e/acceptance.py /tmp/shots https://<your-host>
```

The acceptance script resets the demo data first, so do not point it at a database you care about.

## How the container handles storage

`backend/entrypoint.sh` starts as root only to make the SQLite folder writable (hosted volumes are mounted owned by root). It then runs the app as the non-root `app` user. Tested with a root-owned Docker volume and `PORT=10000`.
