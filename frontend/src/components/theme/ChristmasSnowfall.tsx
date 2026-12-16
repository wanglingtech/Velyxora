import React, { useEffect, useRef } from 'react';
import { useTheme } from '../../theme/themeContextValue';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  alpha: number;
  sprite: number;
}

const SPRITE_SIZES = [2, 4, 6, 8] as const;

function makeFlakeSprites(): HTMLCanvasElement[] {
  return SPRITE_SIZES.map((size) => {
    const sprite = document.createElement('canvas');
    sprite.width = size;
    sprite.height = size;
    const context = sprite.getContext('2d');
    if (context) {
      const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.65, '#EAF6FF');
      gradient.addColorStop(1, 'rgba(234,246,255,0)');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      context.fill();
    }
    return sprite;
  });
}

// Canvas snowfall with an adaptive budget for mobile, tablet and low-power
// devices. It renders cached snowflake sprites, throttles to the target fps,
// pauses when hidden or off-screen and respects reduced-motion settings.
export const ChristmasSnowfall: React.FC = () => {
  const { theme, preferences } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = theme === 'christmas' && preferences.snow;

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d', { alpha: true, desynchronized: true });
    if (!context) return;
    const reduceMotion =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reduceMotion === 'true';
    if (reduceMotion) return;

    const mobile = window.innerWidth < 768;
    const tablet = !mobile && window.innerWidth < 1024;
    const cores = navigator.hardwareConcurrency ?? 8;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    const lowPower = cores <= 4 || memory <= 4;
    const dpr = Math.min(window.devicePixelRatio || 1, lowPower || mobile || tablet ? 1 : 1.25);
    const fps = mobile ? (lowPower ? 24 : 30) : tablet ? (lowPower ? 28 : 36) : (lowPower ? 36 : 45);
    const count = mobile ? (lowPower ? 28 : 40) : tablet ? (lowPower ? 36 : 52) : (lowPower ? 55 : 80);
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let running = false;
    let visible = true;
    let resizeTimer = 0;
    const sprites = makeFlakeSprites();
    const frameBudget = 1000 / fps;

    const measure = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.imageSmoothingEnabled = true;
    };

    const createFlakes = () => {
      flakes = Array.from({ length: count }, () => {
        const radius = 0.9 + Math.random() * 2.3;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          radius,
          speed: 18 + Math.random() * 44,
          drift: -10 + Math.random() * 20,
          alpha: 0.35 + Math.random() * 0.55,
          sprite: Math.min(SPRITE_SIZES.length - 1, Math.floor((radius - 0.9) / 0.8)),
        };
      });
    };

    const draw = (time: number) => {
      if (!running) return;
      frame = window.requestAnimationFrame(draw);
      if (time - last < frameBudget) return;
      const delta = Math.min(48, time - last || 16) / 1000;
      last = time;
      context.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += flake.speed * delta;
        flake.x += flake.drift * delta;
        if (flake.y - flake.radius > height) {
          flake.y = -flake.radius;
          flake.x = Math.random() * width;
        }
        if (flake.x < -flake.radius) flake.x = width + flake.radius;
        if (flake.x > width + flake.radius) flake.x = -flake.radius;
        const sprite = sprites[flake.sprite];
        const size = flake.radius * 2.4;
        context.globalAlpha = flake.alpha;
        context.drawImage(sprite, flake.x - size / 2, flake.y - size / 2, size, size);
      }
      context.globalAlpha = 1;
    };

    const start = () => {
      if (running || document.hidden || !visible) return;
      running = true;
      last = 0;
      frame = window.requestAnimationFrame(draw);
    };

    const stop = () => {
      running = false;
      window.cancelAnimationFrame(frame);
    };

    const sync = () => {
      if (document.hidden || !visible) stop();
      else start();
    };

    const onVisibility = () => sync();
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        measure();
        createFlakes();
      }, 140);
    };

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        sync();
      }, { threshold: 0.01 });
      observer.observe(canvas);
    }

    measure();
    createFlakes();
    start();
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      observer?.disconnect();
    };
  }, [active]);

  if (!active) return null;
  return <canvas ref={canvasRef} className="xm-snow" aria-hidden="true" />;
};
