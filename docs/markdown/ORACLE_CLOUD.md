# Velyxora: backend en Oracle Cloud, frontend en Vercel

## 1. Arquitectura y requisitos

Usa dos subdominios del mismo dominio registrado: `app.example.com` en Vercel y `api.example.com` en la VM. Sustituye ambos en toda la guía. Con `velyxora.vercel.app` y una API de otro sitio, el navegador puede bloquear o particionar la cookie al volver de OAuth. Para este flujo usa el dominio personalizado y `lax`. Mantén la URL de Vercel para pruebas de interfaz.

Necesitas un dominio, una cuenta OCI con cuota de cómputo, una clave SSH y PostgreSQL. El Compose existente no crea PostgreSQL. En Neon crea un proyecto, abre **Connect**, selecciona la conexión directa con TLS y copia la cadena completa en `DATABASE_URL`. Para una base existente realiza una copia y comprueba la restauración antes de migrar. Conserva el mismo `AUTH_PASSWORD_PEPPER` si ya tienes usuarios.

## 2. Crear la máquina

1. En OCI, selecciona región y compartimento. En **Billing & Cost Management → Budgets** configura alertas. Comprueba el coste de máquina, disco, red e IP antes de crear recursos. La capacidad gratuita depende de tu cuenta y región.
2. **Networking → Virtual Cloud Networks → Start VCN Wizard → Create VCN with Internet Connectivity**. Elige subred pública con ruta `0.0.0.0/0` al Internet Gateway. En su lista de seguridad o NSG permite TCP 80 y 443 desde Internet y TCP 22 solo desde tu IP pública `/32`. Revisa también reglas SSH predeterminadas más amplias. Mantén cerrados 3000, 4416 y 5432.
3. **Compute → Instances → Create instance**. Nombre `velyxora-api`, imagen Ubuntu LTS, forma Ampere A1 si hay capacidad ARM64, o x86_64. Como punto inicial para Chromium y LibreOffice prueba 2 CPU y 8 GB de RAM. Selecciona la subred anterior, asigna IPv4 pública y carga tu clave pública SSH. Guarda la privada fuera del repositorio.
4. Crea un registro DNS A para `api` con la IP pública de la VM. En **Vercel → Velyxora → Settings → Domains** agrega `app.example.com` y aplica los registros indicados por Vercel. Comprueba resolución con `nslookup` antes de arrancar Caddy.
5. Desde PowerShell: `ssh -i "C:\ruta\clave.key" ubuntu@IP_PUBLICA`. Comprueba la huella antes de aceptar. En Ubuntu verifica también las reglas de `sudo iptables -S` y `sudo ufw status`. Si hay una regla de rechazo en INPUT, permite 80/443 antes de ella y persiste el cambio según tu imagen. Conserva la sesión SSH y prueba una segunda conexión antes de cerrar la primera.

## 3. Instalar y configurar

En la VM, con Ubuntu que incluya el paquete `docker-compose-v2`:

```bash
sudo apt update
sudo apt install -y git docker.io docker-compose-v2 openssl
sudo systemctl enable --now docker
sudo docker compose version
git clone https://github.com/wanglingtech/Velyxora.git
cd Velyxora
umask 077
cp deploy/env.production.example .env.production
uname -m
nano .env
```

Para un repositorio privado usa una clave de despliegue de solo lectura y la URL SSH. En `.env` de la VM escribe:

```dotenv
VELYXORA_DOMAIN=api.example.com
BACKEND_DOCKERFILE=docker/Dockerfile.arm
```

Usa `docker/Dockerfile` si `uname -m` devuelve `x86_64`; `.arm` corresponde a `aarch64`. En `nano .env.production` conserva rutas internas y puerto de la plantilla. Sustituye cada valor de ejemplo:

```dotenv
NODE_ENV=production
PORT=3000
TRUST_PROXY=true
DATABASE_URL=postgresql://usuario:clave@host/base?sslmode=require
AUTH_PASSWORD_PEPPER=valor_aleatorio_persistente
INITIAL_ADMIN_EMAIL=tu_correo_verificado
INITIAL_ADMIN_PASSWORD=clave_unica_larga
INITIAL_ADMIN_UPDATE_EXISTING_PASSWORD=false
CORS_ORIGIN=https://app.example.com
OAUTH_APP_ORIGIN=https://app.example.com
OAUTH_API_ORIGIN=https://api.example.com
SESSION_COOKIE_SAME_SITE=lax
```

Genera dos valores independientes con `openssl rand -hex 32` para el pepper y la contraseña. Guarda ambos en un gestor de contraseñas. Completa las variables restantes según [Google](GOOGLE_OAUTH.md) y [GitHub](GITHUB_OAUTH.md). El seed crea al administrador solo si su correo está libre; si existe como usuario normal, detente y verifica la titularidad. No actives la rotación de contraseña para resolver ese conflicto.

## 4. Desplegar y comprobar

```bash
chmod 600 .env .env.production
sudo docker compose -f docker-compose.prod.yml config --quiet
sudo docker compose -f docker-compose.prod.yml build backend
sudo docker compose -f docker-compose.prod.yml run --rm --no-deps backend npx prisma migrate deploy
sudo docker compose -f docker-compose.prod.yml run --rm --no-deps backend node prisma/seed.mjs
sudo docker compose -f docker-compose.prod.yml up -d
sudo docker compose -f docker-compose.prod.yml ps
curl -fsS https://api.example.com/api/health
curl -fsS https://api.example.com/api/auth/providers
```

Avanza solo si cada comando tiene éxito. Si Caddy falla revisa DNS, firewall y `sudo docker compose -f docker-compose.prod.yml logs --tail=80 caddy`. Comprueba base de datos, almacenamiento, FFmpeg, FFprobe, LibreOffice y yt-dlp. Verifica la compatibilidad ARM de las imágenes auxiliares antes de elegir esa arquitectura.

En **Vercel → Velyxora → Settings → Environment Variables → Production** define únicamente la variable pública `VITE_API_URL=https://api.example.com/api` para conectar la API. Vuelve a desplegar el frontend y entra por `https://app.example.com`. Ningún secreto ni ID administrativo se configura en Vite.

Prueba con una cuenta nueva por proveedor, recarga `/account`, confirma el rechazo de `/admin` para usuarios normales y comprueba el acceso del propietario. Prueba una conversión pequeña, la descarga y el cierre de sesión. Para actualizar: guarda el SHA actual, haz copia de la base, ejecuta `git pull --ff-only`, reconstruye, migra y ejecuta `up -d`. Si falla, vuelve a la imagen anterior compatible con el esquema. No borres volúmenes ni reviertas datos sin verificar la copia.
