import { useState } from 'react';
import type { CurrentUser } from '../auth/authContextValue';
import { getToolById } from '../registry/tools';
import { settingsService } from '../services/settingsService';
import { clearDays, dayKey, readDays } from '../services/profileActivity';
import './profile.css';

const duration = (ms: number) =>
  `${Math.floor(ms / 3600000)} h ${Math.floor(ms / 60000) % 60} min ${Math.floor(ms / 1000) % 60} s`;
export function Profile({ user, favorites }: { user: CurrentUser; favorites: string[] }) {
  const [days, setDays] = useState(() => readDays(user.id));
  const [failed, fail] = useState(false);
  const [selected, select] = useState(() => dayKey(new Date()));
  const [error, setError] = useState('');
  const prefs = settingsService.getSettings();
  const dates = Array.from({ length: 365 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 364 + i);
    return d;
  });
  const totals = new Map<string, number>();
  let time = 0;
  for (const day of Object.values(days)) {
    time += day.ms;
    for (const [id, n] of Object.entries(day.opens)) totals.set(id, (totals.get(id) || 0) + n);
  }
  const chosen = days[selected];
  const name = user.displayName || user.email.split('@')[0];
  const library = (ids: string[], ranked = false) =>
    ids.length ? (
      ids.map((id) => {
        const tool = getToolById(id);
        return (
          tool && (
            <a className="vx-link" key={id} href={`/tools/${tool.slug}`}>
              {tool.name} {ranked && `· ${totals.get(id)}`}
            </a>
          )
        );
      })
    ) : (
      <p>
        {ranked
          ? 'Abre una herramienta para comenzar.'
          : 'Marca una estrella en el catálogo para añadirla aquí.'}
      </p>
    );
  return (
    <section className="vx-profile">
      <div className="vx-person">
        {prefs.showAvatar && user.avatarUrl && !failed ? (
          <img
            src={user.avatarUrl}
            alt="Foto de perfil"
            referrerPolicy="no-referrer"
            onError={() => fail(true)}
          />
        ) : (
          <b>{name.slice(0, 2).toUpperCase()}</b>
        )}
        <div>
          <small>MI PERFIL</small>
          <h2>{name}</h2>
          <p>{user.email}</p>
        </div>
        <a href="/settings" className="vx-link">
          Preferencias
        </a>
      </div>
      <h3>Actividad · últimos 365 días</h3>
      <p>
        {Object.keys(days).length} días con actividad · {duration(time)} de uso activo estimado
      </p>
      <p>
        Solo en este navegador. El tiempo se pausa al cambiar de ventana o tras un minuto sin
        interacción.
      </p>
      {(!prefs.saveHistory || !prefs.trackActivity) && <p>Registro pausado en Preferencias.</p>}
      <div
        className="vx-calendar"
        ref={(el) => {
          if (el && !el.dataset.ready) {
            el.scrollLeft = el.scrollWidth;
            el.dataset.ready = '1';
          }
        }}
      >
        {dates.map((date, i) => {
          const key = dayKey(date),
            day = days[key];
          const label = `${date.toLocaleDateString('es', { dateStyle: 'long' })} · ${day ? duration(day.ms) : 'Sin actividad'}`;
          return (
            <button
              key={key}
              title={label}
              aria-label={label}
              aria-pressed={key === selected}
              onClick={() => select(key)}
              style={{ gridRow: i === 0 ? ((date.getDay() + 6) % 7) + 1 : undefined }}
              data-level={!day ? 0 : day.ms < 60000 ? 1 : day.ms < 600000 ? 2 : day.ms < 1800000 ? 3 : 4}
            />
          );
        })}
      </div>
      <small>Intensidad: sin uso · menos de 1 min · 1–9 min · 10–29 min · 30 min o más</small>
      <div aria-live="polite" className="vx-day">
        <strong>
          {new Date(`${selected}T12:00:00`).toLocaleDateString('es', { dateStyle: 'full' })}
        </strong>
        {chosen ? (
          <>
            <p>
              {duration(chosen.ms)} · Última actividad: {new Date(chosen.last).toLocaleTimeString('es')}
            </p>
            {Object.entries(chosen.opens).map(([id, n]) => (
              <p key={id}>
                {getToolById(id)?.name} × {n}
              </p>
            ))}
          </>
        ) : (
          <p>Sin actividad registrada.</p>
        )}
      </div>
      <h3>Más abiertas</h3>
      <div>
        {library([...totals.keys()].sort((a, b) => totals.get(b)! - totals.get(a)!).slice(0, 6), true)}
      </div>
      <h3>Mis favoritas · {favorites.length}</h3>
      <div>{library(favorites)}</div>
      <button
        className="vx-link"
        onClick={() => {
          if (
            !confirm(
              '¿Borrar la actividad de este perfil en este navegador? Se conservan tus favoritas.',
            )
          )
            return;
          try {
            clearDays(user.id);
            setDays({});
            setError('');
          } catch {
            setError('No se pudo borrar la actividad.');
          }
        }}
      >
        Borrar actividad
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
