import React, { useEffect, useRef } from 'react';

const MOTION_QUERY = '(min-width: 640px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
const PARTICLE_COUNT = 58;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const PARTICLE_COLORS = ['#c2410c', '#be5477', '#b7791f'];
const PARTICLE_SIZES = [2, 3, 2.5, 4, 3.5];
const makeParticles = (count) => Array.from({ length: count }, (_, index) => {
  const angle = index * GOLDEN_ANGLE;
  const radius = Math.sqrt(0.16 + 0.84 * (index / count));
  const size = PARTICLE_SIZES[index % PARTICLE_SIZES.length];
  return {
    x: 0.5 + Math.cos(angle) * radius * 0.46,
    y: 0.45 + Math.sin(angle) * radius * 0.34 + Math.sin(2 * angle) * 0.03,
    size,
    phase: angle,
    color: PARTICLE_COLORS[index % PARTICLE_COLORS.length],
    opacity: 0.32 + radius * 0.22,
  };
});

const staticParticles = makeParticles(PARTICLE_COUNT);
const flowingParticles = makeParticles(132);

export default function HeroBackdrop({ heroRef }) {
  const canvasRef = useRef(null);
  const fallbackRef = useRef(null);

  useEffect(() => {
    const hero = heroRef.current;
    const canvas = canvasRef.current;
    const fallback = fallbackRef.current;
    const motion = window.matchMedia(MOTION_QUERY);
    const cursor = { x: 0, y: 0, strength: 0 };
    let pointer = null;
    let context;
    let width = 0;
    let height = 0;
    let frame = null;
    let inView = false;
    let lastTime = null;
    let time = 0;

    const move = (event) => {
      if (event.pointerType !== 'mouse' || canvas.hidden) return;
      const bounds = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    };

    const clearPointer = () => {
      pointer = null;
    };

    const render = (timestamp) => {
      const dt = lastTime === null ? 0 : Math.min((timestamp - lastTime) / 1000, 0.05);
      lastTime = timestamp;
      time += dt;
      const follow = 1 - Math.exp(-dt * 7);
      if (pointer) {
        cursor.x += (pointer.x - cursor.x) * follow;
        cursor.y += (pointer.y - cursor.y) * follow;
      }
      cursor.strength += ((pointer ? 1 : 0) - cursor.strength) * follow;

      context.clearRect(0, 0, width, height);
      for (const particle of flowingParticles) {
        const phase = particle.phase;
        const drift = time * 0.9 + phase;
        const x = width * particle.x + Math.sin(drift) * 18 + Math.sin(time * 0.42 + phase * 0.3) * 12;
        const y = height * particle.y + Math.cos(drift * 0.86 + phase) * 15;
        const dx = cursor.x - x;
        const dy = cursor.y - y;
        const falloff = Math.max(0, 1 - Math.hypot(dx, dy) / 300);
        const influence = falloff ** 2 * cursor.strength;
        const pullX = (dx * 0.52 - dy * 0.56) * influence;
        const pullY = (dy * 0.52 + dx * 0.56) * influence;

        context.globalAlpha = particle.opacity * (0.81 + Math.sin(drift) * 0.16) + influence * 0.09;
        context.fillStyle = particle.color;
        context.beginPath();
        context.ellipse(x + pullX, y + pullY, particle.size * (0.55 + influence * 0.35),
          particle.size * 0.42, drift * 0.3 + influence, 0, Math.PI * 2);
        context.fill();
      }
      frame = requestAnimationFrame(render);
    };

    const stop = () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      lastTime = null;
      cursor.strength = 0;
      clearPointer();
    };

    const resize = () => {
      if (canvas.hidden) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const density = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
      clearPointer();
    };

    const sync = () => {
      if (motion.matches) context ??= canvas.getContext('2d');
      const canAnimate = motion.matches && Boolean(context);
      if (canvas.hidden === canAnimate) {
        canvas.hidden = !canAnimate;
        fallback.hidden = canAnimate;
        resize();
      }

      if (canAnimate && inView && document.visibilityState === 'visible') {
        if (frame === null) frame = requestAnimationFrame(render);
      } else {
        stop();
      }
    };

    const intersection = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    const sizeObserver = new ResizeObserver(resize);

    intersection.observe(hero);
    sizeObserver.observe(hero);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerleave', clearPointer);
    sync();

    return () => {
      stop();
      intersection.disconnect();
      sizeObserver.disconnect();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', clearPointer);
      canvas.hidden = true;
      fallback.hidden = false;
    };
  }, [heroRef]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_44%,rgba(255,226,201,0.32)_0%,transparent_58%)]" />
      <div
        data-hero-backdrop=""
        className="absolute -inset-[12%] bg-[radial-gradient(ellipse_34%_25%_at_54%_41%,rgba(235,111,170,0.15)_0%,rgba(247,168,199,0.08)_45%,transparent_100%),radial-gradient(ellipse_38%_24%_at_46%_51%,rgba(246,189,76,0.18)_0%,rgba(255,212,130,0.10)_48%,transparent_100%)]"
      >
        <canvas ref={canvasRef} hidden className="absolute left-[10%] top-[10%] h-[80%] w-[80%]" />
        <div ref={fallbackRef} className="absolute inset-[10%] [&>span:nth-child(even)]:hidden sm:[&>span:nth-child(even)]:block">
          {staticParticles.map(({ x, y, size, color, opacity }) => (
            <span
              key={x}
              className="absolute rounded-full"
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: size, height: size, backgroundColor: color, opacity }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
