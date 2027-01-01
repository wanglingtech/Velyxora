# Entrar con GitHub

1. Abre [Developer settings → OAuth Apps](https://github.com/settings/developers). Pulsa **New OAuth App**. Crea dos aplicaciones independientes si usas ambos entornos.
2. Completa los campos de cada aplicación:

| Campo | Local | Producción |
|---|---|---|
| Application name | Velyxora Local | Velyxora |
| Homepage URL | `http://localhost:3000` | `https://app.example.com` |
| Application description | Acceso a Velyxora | Acceso a Velyxora |
| Authorization callback URL | `http://localhost:3000/api/auth/oauth/github/callback` | `https://api.example.com/api/auth/oauth/github/callback` |

3. Sustituye los dominios de ejemplo. Deja desactivado **Device Flow**. Pulsa **Register application**.
4. Copia **Client ID** y pulsa **Generate a new client secret**. Guárdalo cuando aparezca. No uses un token personal. La aplicación pide `user:email` para consultar el correo principal verificado, aunque esté oculto en el perfil. No solicita repositorios.
5. Edita estas líneas en `.env` de la raíz local. En el servidor usa `.env.production` con los dominios de [Oracle Cloud](ORACLE_CLOUD.md):

```dotenv
GITHUB_CLIENT_ID=client_id_de_la_oauth_app
GITHUB_CLIENT_SECRET=client_secret_de_la_oauth_app
OAUTH_APP_ORIGIN=http://localhost:3000
OAUTH_API_ORIGIN=http://localhost:3000
CORS_ORIGIN=http://localhost:3000,http://localhost:5173
SESSION_COOKIE_SAME_SITE=lax
```

6. Para tu administrador, revisa **Settings → Emails**: tu dirección principal verificada debe coincidir con `INITIAL_ADMIN_EMAIL`. Abre `https://api.github.com/users/TU_USUARIO`, confirma el `login` y copia el número `id` en `ADMIN_GITHUB_ID`. Evita `node_id` y el nombre de usuario. Configura `INITIAL_ADMIN_PASSWORD` antes de crear la cuenta. Con el ID vacío se conserva el acceso administrativo mediante contraseña.
7. Con PostgreSQL activo ejecuta en la raíz `npm run db:generate`, `npm run db:migrate`, `npm run db:seed` y `npm run dev`. Comprueba `"github":true` en `http://localhost:3000/api/auth/providers`. En `/login` pulsa **Continuar con GitHub → Authorize**. Prueba también cancelar y cerrar sesión.

Si el acceso falla, confirma que el correo principal está verificado, que usaste la app del entorno correcto y que el correo no pertenece ya a una cuenta normal de otro método. Guarda los secretos exclusivamente en el backend. Si uno queda expuesto, genera otro, reemplázalo, reinicia el servidor y revoca el anterior.
