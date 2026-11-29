# EL-VISION

Web app (PWA) for an electrical installation designer working as a site inspector: office work, construction sites, visits, defects, invoices.

Status: **POC** — functionality first, security not hardened. UI language: Polish.

## Stack

| Layer | Local | AWS target |
|---|---|---|
| Web | React 19, Vite, Tailwind 4, TanStack Query | S3 + CloudFront, or served by API |
| API | Node.js, Fastify 5, TypeScript | ECS Fargate / App Runner / Lambda |
| DB | PostgreSQL via PGlite (embedded) or docker-compose | RDS / Aurora PostgreSQL |
| Files | local fs or MinIO (S3 API) | S3 |
| ORM | Drizzle ORM + drizzle-kit | same |

```
apps/api         Fastify REST API, migrations (apps/api/drizzle), seed
apps/web         React SPA/PWA
packages/shared  zod schemas, types, labels
infra            Terraform (AWS), instance bootstrap, release installer
infra/bootstrap  GitHub OIDC roles for CI (applied by hand)
.github          plan (PR) and deploy (master) workflows
scripts          deploy.sh
```

## Run

Requires Node.js ≥ 22.

```bash
npm install
cp .env.example .env    # PGlite + fs storage, no Docker needed
npm run db:seed         # fictional demo data: demo@example.com / demo1234
npm run dev             # API :3001, web :5173
```

PGlite is single-process: run `db:seed` / `db:reset` with the API stopped.

### Postgres + MinIO

```bash
npm run infra:up        # postgres:17 + minio
# .env:
# DATABASE_URL=postgres://elvision:elvision@localhost:54329/elvision
# STORAGE_DRIVER=s3
npm run dev
```

### Production build

```bash
npm run build           # apps/web/dist + apps/api/dist (esbuild)
npm start               # single process, API serves the web app on :3001
```

Migrations run on API startup. Schema changes: edit `apps/api/src/db/schema.ts`, then `npm run db:generate -w @el/api`.

### Google sign-in

Optional "Sign in with Google" next to email/password ([Google Identity Services](https://developers.google.com/identity/gsi/web) button; the API verifies the ID token with `jose`). Set `GOOGLE_CLIENT_ID` to enable it; without it the button is hidden.

- Google Cloud project `foxtrot`, Google Auth Platform: External, published, scopes `openid email profile` only (no app review needed). Branding: home page `/`, privacy policy `/privacy`, terms `/terms`, no logo.
- OAuth client (Web application), authorized JavaScript origins: `http://localhost`, `http://localhost:5173`, `http://localhost:3001`, `https://el-vision.pl`; authorized domain `el-vision.pl`. No redirect URIs or client secret are used.
- Anyone with a verified Google email can sign in; a new account (with the default office scope) is created on first sign-in. A Google email that already belongs to a password account is rejected, not linked.
- Production: repository variable `GOOGLE_CLIENT_ID` → `scripts/deploy.sh` → `/etc/elvision.env` on the instance. If the production domain changes, add it to the client's origins and the authorized domains.

## Deployment (AWS)

```mermaid
flowchart LR
    browser([Browser]) -- "HTTPS el-vision.pl" --> r53[Route 53] --> cf[CloudFront]
    cf -- "HTTP :3001<br/>(CloudFront prefix list only)" --> ec2["EC2 t4g.nano<br/>Node.js + PostgreSQL"]
    ec2 --> ebs[("EBS gp3 data volume<br/>daily snapshots (DLM)")]
    ec2 --> s3[("S3 files bucket")]
    deploy[scripts/deploy.sh] -- release.tgz --> rel[("S3 releases bucket")]
    deploy -- SSM Run Command --> ec2
```

| Component | Choice |
|---|---|
| Region | `eu-central-1`, default VPC |
| Compute | EC2 `t4g.nano` (arm64, AL2023), 1 GiB swap, Elastic IP |
| Database | PostgreSQL on a separate encrypted gp3 volume (`prevent_destroy`), 7 daily DLM snapshots |
| Files | private S3 bucket, versioned, noncurrent versions expire after 30 days |
| Edge | CloudFront on `el-vision.pl` (ACM certificate, us-east-1), `www` and `*.cloudfront.net` 301 to the apex, `PriceClass_100`, `/assets/*` cached, everything else pass-through |
| Domain | registered at OVH, nameservers delegated to a hand-made Route 53 hosted zone; Terraform manages the certificate and records (see [Domain](#domain)) |
| Access | no SSH; SSM Session Manager / Run Command; IMDSv2 required |
| IaC | Terraform in `infra/` (+ `infra/bootstrap/` for CI roles), state in `s3://static-sites-terraform-state-<account>/foxtrot/` |

```bash
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
terraform -chdir=infra init \
  -backend-config="bucket=static-sites-terraform-state-${ACCOUNT_ID}" \
  -backend-config="key=foxtrot/terraform.tfstate" \
  -backend-config="region=eu-central-1" \
  -backend-config="encrypt=true" \
  -backend-config="use_lockfile=true"
terraform -chdir=infra apply           # infrastructure (first boot provisioning ~15 min)
npm run deploy                         # build, upload, install via SSM (~20 s if lockfile unchanged)
# normally both run in CI on merge to master (see CI/CD)
SEED_PASSWORD=... npm run deploy       # additionally create the demo user
GOOGLE_CLIENT_ID=... npm run deploy    # set/replace the Google sign-in client ID on the instance
terraform -chdir=infra output url
```

Shell on the instance: `aws ssm start-session --target $(terraform -chdir=infra output -raw instance_id)`.
Logs: `journalctl -u elvision`.

### Domain

`el-vision.pl` is registered at OVH; DNS is served by Route 53 so the apex can alias CloudFront. One-time setup (admin credentials):

```bash
aws route53 create-hosted-zone --name el-vision.pl --caller-reference "el-vision-$(date +%s)" \
  --query 'DelegationSet.NameServers' --output text
```

In the OVH panel (Domains → `el-vision.pl` → DNS servers → Modify DNS servers) replace the OVH servers with the four printed ones and wait until `dig NS el-vision.pl +short` returns them. Terraform finds the zone by name (`domain_name`), validates the certificate and creates the `A`/`AAAA` aliases for the apex and `www`.

### CI/CD

```mermaid
flowchart TD
    pr["Pull request"] --> check["npm ci · typecheck · build"]
    pr -->|"OIDC → foxtrot-gha-plan (read-only)"| plan["terraform plan"]
    plan --> comment["Plan posted as PR comment"]
    comment --> merge["Review + merge to master"]
    merge -->|"OIDC → foxtrot-gha-deploy"| apply["terraform apply"]
    apply --> release["scripts/deploy.sh → S3 + SSM"]
    release --> invalidate["CloudFront invalidation"]
```

| Workflow | Trigger | Role |
|---|---|---|
| `.github/workflows/plan.yaml` | pull request | `foxtrot-gha-plan`: `ReadOnlyAccess` + state |
| `.github/workflows/deploy.yaml` | push to `master`, manual | `foxtrot-gha-deploy`: scoped to `foxtrot-*` resources |

No long-lived AWS keys; roles are created by [`infra/bootstrap`](infra/bootstrap/README.md). Repository variables: `AWS_DEPLOY_ROLE_ARN`, `AWS_PLAN_ROLE_ARN`, `AWS_REGION`, `TF_STATE_BUCKET`, `GOOGLE_CLIENT_ID`.

### Monthly cost (1 user, on-demand, eu-central-1)

| Item | Basis | USD / month |
|---|---|---|
| EC2 `t4g.nano` | 730 h × $0.0048 | 3.50 |
| Public IPv4 (Elastic IP) | 730 h × $0.005 | 3.65 |
| EBS gp3 | 8 GiB root + 2 GiB data × $0.0952 | 0.95 |
| EBS snapshots | 7 incremental, < 1 GiB × $0.054 | 0.05 |
| S3 (photos, releases) | 1–5 GiB × $0.0245 + requests | 0.05–0.15 |
| CloudFront | always-free tier (1 TB out, 10 M requests) | 0 |
| Data transfer EC2 → CloudFront | free | 0 |
| Route 53 hosted zone | 1 zone | 0.50 |
| ACM certificate | public | 0 |
| SSM, DLM, IAM | free | 0 |
| **Total** | | **≈ 8.7–8.8** |

Excludes VAT and the `el-vision.pl` registration at OVH. A 1-year Savings Plan lowers EC2 to ~$2.2. The public IPv4 address is the largest item; a CloudFront VPC origin with a private instance would remove it, at the cost of VPC endpoints for outbound access.

## Scripts

| Script | Description |
|---|---|
| `dev` | API (tsx watch) + web (Vite) |
| `build` / `start` | production build / run |
| `typecheck` | tsc in all workspaces |
| `db:migrate` / `db:seed` / `db:reset` | migrations / seed demo user / recreate demo user |
| `infra:up` / `infra:down` | docker-compose Postgres + MinIO |
| `deploy` | build and deploy to AWS (`scripts/deploy.sh`) |

## Data model

`users`, `sessions`, `scopes` (`kind: office | site`), `task_lists`, `tasks`, `events`, `visits`, `defects`, `defect_events`, `waiting_items`, `contacts`, `invoices`, `documents`, `notes`, `files`. All rows are scoped by `owner_id`.

## API

| Method | Path | |
|---|---|---|
| POST | `/api/auth/register\|login\|logout` | cookie session |
| POST | `/api/auth/google` | sign in with a Google ID token (`{ credential }`) |
| GET | `/api/auth/config` | public client config (`googleClientId`) |
| GET, PATCH | `/api/auth/me` | |
| GET | `/api/data` | full dataset of current user |
| POST | `/api/:entity` | create |
| PATCH, DELETE | `/api/:entity/:id` | update / delete |
| POST | `/api/files` | multipart upload; images get preview + thumb. iPhone HEIC (HEVC) is decoded by `libheif-js` in a child process (`apps/api/src/heic-worker.ts`), because sharp's prebuilt libvips has no HEVC decoder |
| GET | `/api/files/:id/thumb\|preview\|original\|download` | |
| PATCH, DELETE | `/api/files/:id` | |
| GET | `/api/calendar/:token.ics` | public ICS feed |
| GET | `/api/health` | |

Entities: `scopes, taskLists, tasks, events, visits, defects, defectEvents, waiting, contacts, invoices, documents, notes`.

## Features

- Scopes: office + construction sites, per-scope color, status (planned / active / completed), archive, trash.
- Tasks: multiple lists per scope, due dates with warn (≤2 days) / overdue highlighting.
- Calendar: aggregated month/list view, scope filters, events, visits, task deadlines.
- Visits: autosaved notes, photos (server-side thumbnails, HEIC included), photo annotation (saved as copy), printable report.
- Defects: status workflow (to fix → to check → closed), location fields, before/after photos, history linked to visits.
- Next-visit preparation, waiting-for items, contacts, document revisions.
- Invoices: planned → issued → paid, overdue detection, monthly recurrence.
- Global search, quick add, ICS subscription (Google/Apple Calendar).

## Not in scope (POC)

- Linking Google to an existing password account, CSRF, rate limiting, upload validation.
- Two-way Google Calendar sync, push notifications, offline mode.
- Budget alarm, custom domain, required reviewer (GitHub Environment) before apply.
