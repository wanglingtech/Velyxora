# Entrar con Google

Usa un cliente web de OAuth. No necesitas una API key ni una cuenta de servicio. Para producción sustituye `example.com` por un dominio bajo tu control. Configura por separado desarrollo y producción.

1. En [Google Cloud](https://console.cloud.google.com/) selecciona o crea el proyecto **Velyxora**. Abre **Google Auth Platform → Información general → Comenzar**.
2. **Información de la aplicación / Branding**: nombre `Velyxora`, correo de asistencia que atiendas, correo de contacto del desarrollador y aceptación de las políticas. En producción completa página principal `https://app.example.com`, privacidad `/privacy` y condiciones `/terms` con URL completas. Añade y verifica el dominio raíz `example.com`. Revisa que la política explique el uso de correo e identificador para iniciar sesión.
3. **Público / Audience**: elige **Externo**. En modo de prueba añade tus cuentas en **Usuarios de prueba**. Para permitir otros usuarios pulsa **Publicar aplicación** cuando las URLs funcionen y completa cualquier verificación solicitada por Google.
4. **Acceso a datos → Añadir o quitar permisos**: selecciona `openid`, `.../auth/userinfo.email` y `.../auth/userinfo.profile`. Guarda. No se necesita acceso a Gmail.
5. **Clientes → Crear cliente → Aplicación web**. Nombre `Velyxora local` o `Velyxora producción`. Deja vacíos los orígenes JavaScript: el servidor inicia el flujo. En **URI de redireccionamiento autorizados** añade la URL exacta del entorno, sin barra final:
   - Local: `http://localhost:3000/api/auth/oauth/google/callback`
   - Producción: `https://api.example.com/api/auth/oauth/google/callback`
6. Pulsa **Crear** y guarda el secreto cuando se muestre. Pega los valores en `.env` de la raíz para desarrollo o `.env.production` en la VM:

```dotenv
GOOGLE_CLIENT_ID=identificador.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=secreto_del_cliente
OAUTH_APP_ORIGIN=http://localhost:3000
OAUTH_API_ORIGIN=http://localhost:3000
CORS_ORIGIN=http://localhost:3000,http://localhost:5173
SESSION_COOKIE_SAME_SITE=lax
```

En producción cambia los orígenes según [Oracle Cloud](ORACLE_CLOUD.md). Edita las líneas existentes, sin duplicarlas. Nunca uses `VITE_` para secretos. Ejecuta `npm run db:generate`, `npm run db:migrate`, `npm run db:seed` y `npm run dev` en la raíz local con PostgreSQL activo. Abre `http://localhost:3000/api/auth/providers`: debe aparecer `"google":true`. En `/login` prueba con una cuenta nueva y comprueba que sigue conectada tras recargar.

## Tu acceso de administrador

Configura `INITIAL_ADMIN_EMAIL` con tu correo exacto y `INITIAL_ADMIN_PASSWORD` con una contraseña única antes de ejecutar el seed. La cuenta debe existir como ADMIN. Para permitir Google también a esa cuenta, abre [OAuth Playground de Google](https://developers.google.com/oauthplayground/), solicita `openid email`, autoriza con tu cuenta, intercambia el código y ejecuta GET `https://openidconnect.googleapis.com/v1/userinfo`. Comprueba `email` y `email_verified`; copia solo `sub` a `ADMIN_GOOGLE_ID`. Revoca el acceso del Playground y reinicia el servidor. No compartas tokens. Si dejas el ID vacío, usa tu contraseña de administrador.

Si aparece `redirect_uri_mismatch`, compara protocolo, puerto, ruta y dominio. Si ya tienes una cuenta normal por contraseña u otro proveedor, sigue usando su método original: el sistema evita vincular cuentas solo por coincidencia del correo.
