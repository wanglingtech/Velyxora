import React, { useEffect, useRef } from 'react';
import { useTheme } from '../../theme/themeContextValue';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  alpha: number;
}

// Canvas snowfall with an adaptive budget: 24-30/36-45 fps, 28-40/55-80 flakes
// and a devicePixelRatio capped at 1 / 1.25. Low-end devices and reduced-motion
// users get the smaller budget. It pauses when the tab is hidden.
export const ChristmasSnowfall: React.FC = () => {
  const { theme, preferences } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = theme === 'christmas' && preferences.snow;

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const reduceMotion =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.reduceMotion === 'true';
    if (reduceMotion) return;

    const mobile = window.innerWidth < 768;
    const cores = navigator.hardwareConcurrency ?? 8;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    const lowPower = cores <= 4 || memory <= 4;
    const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.25);
    const fps = mobile ? (lowPower ? 24 : 30) : (lowPower ? 36 : 45);
    const count = mobile ? (lowPower ? 28 : 40) : (lowPower ? 55 : 80);
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;
    let running = true;

    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const createFlakes = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.8 + Math.random() * 2.4,
        speed: 18 + Math.random() * 44,
        drift: -10 + Math.random() * 20,
        alpha: 0.35 + Math.random() * 0.55,
      }));
    };

    const draw = (time: number) => {
      if (!running) return;
      frame = window.requestAnimationFrame(draw);
      if (time - last < 1000 / fps) return;
      const delta = Math.min(48, time - last || 16) / 1000;
      last = time;
      const width = window.innerWidth;
      const height = window.innerHeight;
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#EAF6FF';
      for (const flake of flakes) {
        flake.y += flake.speed * delta;
        flake.x += flake.drift * delta;
        if (flake.y - flake.radius > height) {
          flake.y = -flake.radius;
          flake.x = Math.random() * width;
        }
        if (flake.x < -flake.radius) flake.x = width + flake.radius;
        if (flake.x > width + flake.radius) flake.x = -flake.radius;
        context.globalAlpha = flake.alpha;
        context.beginPath();
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(frame);
      } else if (!running) {
        running = true;
        last = 0;
        frame = window.requestAnimationFrame(draw);
      }
    };

    resize();
    createFlakes();
    frame = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);

  if (!active) return null;
  return <canvas ref={canvasRef} className="xm-snow" aria-hidden="true" />;
};
