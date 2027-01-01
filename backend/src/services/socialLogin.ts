import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { ENV } from '../config/env';
import { prisma } from '../db/prisma';
import { hashPassword } from '../security/password';
import { authService, identityHash, normalizeEmail } from './authService';

const providers = {
  google: {
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    profile: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid email profile',
  },
  github: {
    authorize: 'https://github.com/login/oauth/authorize',
    token: 'https://github.com/login/oauth/access_token',
    profile: 'https://api.github.com/user',
    scope: 'user:email',
  },
};
type Provider = keyof typeof providers;
const digest = (text: string) => createHash('sha256').update(text).digest('base64url');
const production = ENV.NODE_ENV === 'production';

function config(provider: Provider) {
  const app = process.env.OAUTH_APP_ORIGIN;
  const api = process.env.OAUTH_API_ORIGIN;
  const prefix = provider.toUpperCase();
  const client_id = process.env[`${prefix}_CLIENT_ID`];
  const client_secret = process.env[`${prefix}_CLIENT_SECRET`];
  if (!app || !api || !client_id || !client_secret || !ENV.CORS_ORIGINS.includes(app)) return;
  if (![app, api].every(origin => /^https:\/\/[^/?#@]+$/.test(origin)
    || (!production && /^http:\/\/localhost:\d+$/.test(origin)))) return;
  if (production && ENV.SESSION_COOKIE_SAME_SITE !== 'lax') return;
  return { app, client_id, client_secret, redirect_uri: `${api}/api/auth/oauth/${provider}/callback` };
}

export const availableProviders = () => ({ google: !!config('google'), github: !!config('github') });

async function request(url: string, options: RequestInit) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('OAuth unavailable');
  return response.json();
}

export function providerAvatar(provider: Provider, value: unknown) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const allowed = provider === 'github' ? url.hostname === 'avatars.githubusercontent.com'
      : /^lh\d+\.googleusercontent\.com$/.test(url.hostname);
    return allowed && url.protocol === 'https:' && !url.username && !url.password && !url.port ? url.href : null;
  } catch { return null; }
}

export function verifiedIdentity(provider: Provider, profile: Record<string,unknown>, emails: unknown) {
  const google = provider === 'google';
  const subject = google ? profile.sub : Number.isSafeInteger(profile.id) && String(profile.id);
  const address = google ? profile.email_verified === true && profile.email
    : Array.isArray(emails) && emails.find(row => row?.primary === true && row.verified === true)?.email;
  if (typeof subject !== 'string' || !subject || typeof address !== 'string'
      || address.length > 254 || /\s/.test(address)) throw new Error('Unverified identity');
  const [local, domain, ...extra] = address.split('@');
  if (!local || !domain || extra.length || !domain.includes('.') || domain.split('.').some(part => !part)) {
    throw new Error('Invalid address');
  }
  return { subject, email: normalizeEmail(address) };
}

async function resolveUser(provider: Provider, subject: string, email: string) {
  const field = provider === 'google' ? 'googleSubject' : 'githubSubject';
  const owner = email === normalizeEmail(process.env.INITIAL_ADMIN_EMAIL || '');
  if (await prisma.deniedIdentity.findUnique({ where: { emailHash: identityHash(email) } })) throw new Error();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (owner) {
    if (existing?.role !== 'ADMIN' || process.env[`ADMIN_${provider.toUpperCase()}_ID`] !== subject) throw new Error();
    return existing.id;
  }
  if (existing) {
    // Email alone never links an existing password or third-party account.
    if (existing.role !== 'USER' || existing[field] !== subject) throw new Error();
    return existing.id;
  }
  // Password login stays inaccessible; the random credential is never retained.
  const passwordHash = await hashPassword(randomBytes(48).toString('base64url'));
  const created = await prisma.user.create({ data: {
    email, [field]: subject, role: 'USER', passwordHash, displayName: email.split('@')[0].slice(0,80),
  } });
  return created.id;
}

export async function socialLogin(req: Request, res: Response,
  setCookies: (res: Response, session: Awaited<ReturnType<typeof authService.createSession>>) => void) {
  const { provider, step } = req.params;
  if (provider !== 'google' && provider !== 'github') { res.sendStatus(404); return; }
  const settings = config(provider);
  if (!settings) { res.status(503).send('Proveedor sin configurar.'); return; }
  const { app, client_id, client_secret, redirect_uri } = settings;
  const service = providers[provider];
  const cookie = `${production ? '__Host-' : ''}velyxora_oauth_${provider}`;
  const options = { httpOnly: true, secure: production, sameSite: 'lax' as const, path: '/' };
  res.set('Referrer-Policy', 'no-referrer');
  if (step === 'start') {
    const verifier = randomBytes(48).toString('base64url');
    res.cookie(cookie, verifier, { ...options, maxAge: 600000 });
    const params = new URLSearchParams({
      client_id, redirect_uri, response_type: 'code', scope: service.scope,
      state: digest(provider + verifier), code_challenge: digest(verifier), code_challenge_method: 'S256',
    });
    res.redirect(`${service.authorize}?${params}`);
    return;
  }
  if (step !== 'callback') { res.sendStatus(404); return; }
  const verifier = req.cookies?.[cookie];
  res.clearCookie(cookie, options);
  try {
    const { code, state } = req.query;
    if (!verifier || state !== digest(provider + verifier) || typeof code !== 'string' || !code) throw new Error();
    const token = await request(service.token, {
      method: 'POST', headers: { Accept: 'application/json' },
      body: new URLSearchParams({ client_id, client_secret, code, redirect_uri, code_verifier: verifier, grant_type: 'authorization_code' }),
    });
    if (!token.access_token) throw new Error();
    const headers = { Authorization: `Bearer ${token.access_token}`, Accept: 'application/json' };
    const [profile, emails] = await Promise.all([
      request(service.profile, { headers }),
      provider === 'github' ? request(`${service.profile}/emails`, { headers }) : null,
    ]);
    const identity = verifiedIdentity(provider, profile, emails);
    const id = await resolveUser(provider, identity.subject, identity.email);
    const avatarUrl = providerAvatar(provider, provider === 'google' ? profile.picture : profile.avatar_url);
    await prisma.user.update({ where: { id }, data: { avatarUrl } });
    setCookies(res, await authService.createSession(id));
    res.redirect(`${app}/toolkit`);
  } catch {
    res.redirect(`${app}/login?oauth=failed`);
  }
}
