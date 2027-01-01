# VELYXORA backend on a Linux VM (Azure for Students)

Para Oracle Cloud y acceso social, usa la [guía en español](../docs/markdown/ORACLE_CLOUD.md), con subdominios del mismo sitio y cookies `lax`.

Production assets for running the backend on a single Linux VM with Docker
Compose, Caddy (automatic HTTPS) and Neon PostgreSQL.

The same stack works on Hetzner, Oracle, AWS, GCP or any VPS. The only
difference is which Dockerfile Compose builds:

| Host architecture | `BACKEND_DOCKERFILE` |
|---|---|
| x86_64 (Azure, Hetzner, AWS, GCP) | `docker/Dockerfile` (default) |
| ARM64 (Oracle Ampere, Azure Bpsv2) | `docker/Dockerfile.arm` |

Nothing here changes local development or the existing Vercel frontend.

## Files

| File | Purpose |
|------|---------|
| `docker/Dockerfile` | x86_64 backend image (default). |
| `docker/Dockerfile.arm` | ARM64 backend image. Installs `yt-dlp` from PyPI. |
| `docker-compose.prod.yml` | Backend + Caddy + YouTube PO-token provider. |
| `deploy/Caddyfile` | Reverse proxy and automatic Let's Encrypt certificate. |
| `deploy/env.production.example` | Template for the backend environment. |

## 0. What you need

- An active **Azure for Students** subscription ($100 credit, no card).
- The SSH key pair at `C:\Users\User\.ssh\velyxora_oracle` (already generated).
- The Neon `DATABASE_URL` that Vercel already uses.
- The Vercel frontend URL (`https://velyxora.vercel.app`).

## 1. Create the VM

Azure Portal → **Virtual machines → Create → Azure virtual machine**:

| Field | Value |
|---|---|
| Resource group | `velyxora-rg` (create it) |
| Virtual machine name | `velyxora-api` |
| Region | **Brazil South** |
| Availability options | No infrastructure redundancy required |
| Image | **Ubuntu Server 24.04 LTS - x64 Gen2** |
| Size | **Standard_B2als_v2** (2 vCPU, 4 GiB) |
| Authentication type | **SSH public key** |
| Username | `azureuser` |
| SSH public key source | Use existing public key |
| SSH public key | paste the contents of `velyxora_oracle.pub` |
| Public inbound ports | **SSH (22), HTTP (80), HTTPS (443)** |
| OS disk type | Standard SSD, 30 GiB minimum (64 GiB recommended) |

Get the public key on Windows PowerShell:

```powershell
Get-Content $env:USERPROFILE\.ssh\velyxora_oracle.pub
```

> `Standard_B2als_v2` uses the $100 credit (roughly $22-28/month, so about
> 4 months). If the size is unavailable in Brazil South, try
> `Standard_B2s` (2 vCPU, 4 GiB).
>
> If you prefer the always-free 750 h/month option from the start, use
> `Standard_B2ats_v2` (2 vCPU, **1 GiB**). Heavy tools will be tight; see
> the 1 GiB notes at the end.

After the VM is created:

1. Open the **Public IP address** resource → **Configuration** → set
   **DNS name label** to `velyxora-api`.
   The API hostname becomes
   `velyxora-api.brazilsouth.cloudapp.azure.com`.
2. Check **Networking → Network security group** has inbound rules for
   TCP 22, 80 and 443 from `0.0.0.0/0`.

## 2. Connect

```powershell
ssh -i $env:USERPROFILE\.ssh\velyxora_oracle azureuser@<PUBLIC_IP>
```

If Windows rejects the key permissions, run:

```powershell
icacls $env:USERPROFILE\.ssh\velyxora_oracle /inheritance:r /grant:r "$($env:USERNAME):(R)"
```

## 3. Install Docker

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
exit
```

Reconnect with SSH and verify:

```bash
docker --version
docker compose version
```

## 4. Clone and configure

```bash
git clone https://github.com/wanglingtech/Velyxora.git
cd Velyxora

cp deploy/env.production.example .env.production
chmod 600 .env.production
nano .env.production
```

Fill at least:

- `DATABASE_URL` — the Neon string, including `?sslmode=require`.
- `AUTH_PASSWORD_PEPPER` — **must be the same value as the previous
  deployment** if you already have registered users. Changing it makes
  every existing password invalid.
- `CORS_ORIGIN=https://velyxora.vercel.app` — exact origin, no trailing slash.
- `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` — for the first seed.

Then set the Caddy domain:

```bash
echo 'VELYXORA_DOMAIN=velyxora-api.brazilsouth.cloudapp.azure.com' > .env
```

## 5. Check DNS

```bash
nslookup velyxora-api.brazilsouth.cloudapp.azure.com
```

It must return the VM public IP. Caddy needs this before it can issue the
TLS certificate.

## 6. Build and start

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

The first build installs FFmpeg, LibreOffice, Chromium and yt-dlp, so it can
take 5-10 minutes.

## 7. Migrate and seed (once)

```bash
docker compose -f docker-compose.prod.yml run --rm backend npx prisma migrate deploy
docker compose -f docker-compose.prod.yml run --rm backend node prisma/seed.mjs
```

After the admin is created, remove `INITIAL_ADMIN_PASSWORD` from
`.env.production`.

## 8. Verify

```bash
curl https://velyxora-api.brazilsouth.cloudapp.azure.com/api/health
```

The response should report `database: true` and `ffmpeg`, `libreOffice` and
`ytDlp` as available.

## 9. Point Vercel at the API

Vercel → Project → **Settings → Environment Variables**:

```
VITE_API_URL=https://velyxora-api.brazilsouth.cloudapp.azure.com/api
```

Then **Deployments → Redeploy** so the new value is baked into the frontend.

Test register/login from the public Vercel URL, then a heavy tool.

## Costs and safety

- `Standard_B2als_v2` costs roughly $22-28/month from the $100 credit
  (about 4 months).
- When the credit runs out, the student subscription disables the services;
  it does not charge a card. You can also set a **$10 budget alert** in
  Cost Management → Budgets.
- To keep running for free after the credit, resize the VM to
  `Standard_B2ats_v2` (750 h/month free, 1 GiB) and follow the 1 GiB notes.

## 1 GiB notes (free size)

Add swap and lower the upload cap:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

In `.env.production`:

```
MAX_UPLOAD_SIZE_MB=25
```

Run one heavy job at a time; Chromium, LibreOffice and FFmpeg each need
hundreds of MB.

## ARM hosts

```bash
BACKEND_DOCKERFILE=docker/Dockerfile.arm \
  docker compose -f docker-compose.prod.yml up -d --build
```

## Update

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Logs:

```bash
docker compose -f docker-compose.prod.yml logs -f backend
```

## Troubleshooting

- **Certificate not issued**: DNS not propagated, or TCP 80/443 closed in
  the Azure NSG. `curl -I http://<domain>` should reach Caddy.
- **`Exec format error` for yt-dlp**: you built the x86 image on ARM. Export
  `BACKEND_DOCKERFILE=docker/Dockerfile.arm`.
- **Cookies not stored**: `SESSION_COOKIE_SAME_SITE=none`,
  `TRUST_PROXY=true`, and the API must be served over HTTPS.
- **CORS error**: `CORS_ORIGIN` must match the Vercel origin exactly.
- **Out of memory**: use the 4 GiB size, run one heavy job at a time, or add
  swap.
- **YouTube restricted**: check
  `docker compose -f docker-compose.prod.yml logs youtube-pot-provider`.
