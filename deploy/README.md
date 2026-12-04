# VELYXORA backend on Oracle Cloud Always Free (ARM)

This folder contains the production deployment assets for running the backend
on an Oracle Cloud **Ampere A1 (ARM64)** VM, with Caddy providing HTTPS and
Neon providing PostgreSQL.

Nothing here changes local development or the existing `docker/Dockerfile`
(x86_64). The ARM image lives in `docker/Dockerfile.arm`.

## Files

| File | Purpose |
|------|---------|
| `docker/Dockerfile.arm` | ARM64 backend image. Installs `yt-dlp` from PyPI instead of the x86_64 binary. |
| `docker-compose.prod.yml` | Backend + Caddy + YouTube PO-token provider. |
| `deploy/Caddyfile` | Reverse proxy and automatic Let's Encrypt certificate. |
| `deploy/env.production.example` | Template for the backend environment. |

## 1. Create the VM

- Oracle Cloud Console → **Compute → Instances → Create instance**.
- Image: **Ubuntu 24.04** (aarch64).
- Shape: **VM.Standard.A1.Flex** (Ampere). 2 OCPU / 12 GB is plenty; up to
  4 OCPU / 24 GB stays inside Always Free.
- Assign a public IPv4 address and add your SSH key.
- If you see **"Out of host capacity"**, retry with another Availability
  Domain or later.

## 2. Open ports (two layers)

**Security List** (instance → Primary VNIC → Subnet → Security Lists →
Default Security List): add ingress TCP **80** and **443** from `0.0.0.0/0`
(SSH 22 is usually already open).

**OS firewall** (Oracle Ubuntu blocks these by default):

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

## 3. Install Docker

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
# log out and back in so the group applies
docker --version
docker compose version
```

## 4. Point DNS at the VM

Create an **A** record such as `api.example.com` → the VM public IP and wait
for propagation (`nslookup api.example.com`). Caddy needs this to issue the
TLS certificate.

## 5. Clone and configure

```bash
git clone https://github.com/wanglingtech/Velyxora.git
cd Velyxora

cp deploy/env.production.example .env.production
chmod 600 .env.production
# edit .env.production: DATABASE_URL, AUTH_PASSWORD_PEPPER,
# CORS_ORIGIN, INITIAL_ADMIN_*, etc.

echo 'VELYXORA_DOMAIN=api.example.com' > .env
```

> `CORS_ORIGIN` must be the exact Vercel frontend origin, without a trailing
> slash. Use `SESSION_COOKIE_SAME_SITE=none` and `TRUST_PROXY=true` for
> cross-site cookies.

## 6. Build and start

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The first build compiles the backend and installs FFmpeg, LibreOffice,
Chromium, and yt-dlp, so it can take several minutes on ARM.

## 7. Migrate and seed (once)

```bash
docker compose -f docker-compose.prod.yml run --rm backend npx prisma migrate deploy
docker compose -f docker-compose.prod.yml run --rm backend node prisma/seed.mjs
```

After the admin is created, remove `INITIAL_ADMIN_PASSWORD` from
`.env.production`.

## 8. Verify

```bash
curl https://api.example.com/api/health
```

The response should report `database: true` and `ffmpeg`, `libreOffice`,
`ytDlp` as available.

## 9. Update

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Logs: `docker compose -f docker-compose.prod.yml logs -f backend`.

## Troubleshooting

- **Certificate not issued**: DNS not propagated, or ports 80/443 closed in
  the Security List or iptables.
- **`Exec format error` for yt-dlp**: you built `docker/Dockerfile` instead of
  `docker/Dockerfile.arm`.
- **Cookies not stored**: `SESSION_COOKIE_SAME_SITE` must be `none`,
  `TRUST_PROXY=true`, and the API must be served over HTTPS.
- **CORS error**: `CORS_ORIGIN` must match the frontend origin exactly.
- **YouTube restricted**: check `docker compose ... logs youtube-pot-provider`.
