import { settingsService } from './settingsService';

export type Day = { last: number; ms: number; opens: Record<string, number> };
const key = (id: string) => `velyxora.activity.1:${id}`;
export function dayKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function readDays(id: string): Record<string, Day> {
  try {
    const days = JSON.parse(localStorage.getItem(key(id)) || '{}') as Record<string, Day>;
    const start = new Date();
    start.setDate(start.getDate() - 364);
    const first = dayKey(start);
    const valid = Object.fromEntries(
      Object.entries(days).filter(
        ([date, d]) =>
          date >= first &&
          date <= dayKey(new Date()) &&
          Number.isFinite(d?.last) &&
          Number.isFinite(d.ms) &&
          d.opens &&
          typeof d.opens === 'object' &&
          Object.values(d.opens).every((n) => Number.isSafeInteger(n) && n > 0),
      ),
    );
    if (Object.keys(valid).length !== Object.keys(days).length)
      localStorage.setItem(key(id), JSON.stringify(valid));
    return valid;
  } catch {
    return {};
  }
}
export function clearDays(id: string) {
  localStorage.removeItem(key(id));
}

export function trackTool(id: string, tool: string) {
  const settings = settingsService.getSettings();
  if (!settings.saveHistory || !settings.trackActivity) return;
  let last = Date.now(),
    input = last,
    opened = false;
  const active = () => !document.hidden && document.hasFocus();
  let visible = active();
  function flush() {
    const now = Date.now();
    const ms = visible && now - last < 30000 ? Math.max(0, Math.min(now, input + 60000) - last) : 0;
    visible = active();
    last = now;
    if (!ms && (opened || !visible)) return;
    const prefs = settingsService.getSettings();
    if (!prefs.saveHistory || !prefs.trackActivity) return;
    const days = readDays(id);
    const date = dayKey(new Date(now));
    const d = (days[date] ??= { last: now, ms: 0, opens: {} });
    if (!opened) d.opens[tool] = (d.opens[tool] || 0) + 1;
    opened = true;
    d.last = now;
    d.ms += ms;
    try {
      localStorage.setItem(key(id), JSON.stringify(days));
    } catch {
      /* Private storage unavailable */
    }
  }
  const touch = () => {
    if (Date.now() - input > 60000) flush();
    input = Date.now();
  };
  const start = setTimeout(flush, 0);
  const timer = setInterval(flush, 10000);
  const inputs = ['pointerdown', 'keydown', 'wheel', 'pointermove', 'focus'];
  const events = ['blur', 'focus', 'pagehide', 'pageshow', 'visibilitychange'];
  inputs.forEach((k) => window.addEventListener(k, touch, { passive: true }));
  events.forEach((k) => window.addEventListener(k, flush, true));
  return () => {
    clearTimeout(start);
    clearInterval(timer);
    if (opened) flush();
    inputs.forEach((k) => window.removeEventListener(k, touch));
    events.forEach((k) => window.removeEventListener(k, flush, true));
  };
}
