import { useEffect, useState, type RefObject } from 'react';

/**
 * Pauses CSS animations inside a scene layer when it is off-screen or the tab
 * is hidden. The CSS rules react to the returned flag through `.xm-paused`.
 */
export function useScenePaused(ref: RefObject<HTMLElement | null>): boolean {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const element = ref.current;
    let visible = true;
    const sync = () => setPaused(document.hidden || !visible);

    const onVisibility = () => sync();
    document.addEventListener('visibilitychange', onVisibility);

    let observer: IntersectionObserver | undefined;
    if (element && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        sync();
      }, { threshold: 0.01 });
      observer.observe(element);
    }

    sync();
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, [ref]);

  return paused;
}

/** Mirrors document visibility onto <html> so every Christmas animation pauses together. */
export function useChristmasVisibilitySync(active: boolean): void {
  useEffect(() => {
    const root = document.documentElement;
    if (!active) {
      delete root.dataset.xmHidden;
      return;
    }
    const sync = () => {
      if (document.hidden) root.dataset.xmHidden = 'true';
      else delete root.dataset.xmHidden;
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      delete root.dataset.xmHidden;
    };
  }, [active]);
}
