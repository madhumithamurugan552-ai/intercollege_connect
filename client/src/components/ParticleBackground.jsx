import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export default function ParticleBackground() {
  const canvasRef = useRef(null);
  const { pathname } = useLocation();
  const isLanding = pathname === '/';

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let frame = 0;
    let particles = [];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sequence = (index, base) => {
      let value = 0;
      let fraction = 1 / base;
      let current = index;
      while (current > 0) {
        value += (current % base) * fraction;
        current = Math.floor(current / base);
        fraction /= base;
      }
      return value;
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 680 ? 1 : 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(75, Math.floor((width * height) / 18000));
      particles = Array.from({ length: count }, (_unused, index) => {
        const point = index + 1;
        return {
          x: sequence(point, 2) * width,
          y: sequence(point, 3) * height,
          vx: (sequence(point, 5) - 0.5) * 0.22,
          vy: (sequence(point, 7) - 0.5) * 0.22
        };
      });
    };

    const draw = () => {
      frame = 0;
      if (document.hidden) return;
      context.clearRect(0, 0, width, height);
      const color = isLanding
        ? '200, 124, 121'
        : document.documentElement.dataset.theme === 'light' ? '30, 95, 160' : '139, 92, 246';
      particles.forEach((particle, index) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        if (particle.x < 0 || particle.x > width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > height) particle.vy *= -1;
        context.beginPath();
        context.arc(particle.x, particle.y, 1.5, 0, Math.PI * 2);
        context.fillStyle = `rgba(${color}, .55)`;
        context.fill();
        for (let otherIndex = index + 1; otherIndex < particles.length; otherIndex += 1) {
          const other = particles[otherIndex];
          const distance = Math.hypot(particle.x - other.x, particle.y - other.y);
          if (distance < 125) {
            context.beginPath();
            context.moveTo(particle.x, particle.y);
            context.lineTo(other.x, other.y);
            context.strokeStyle = `rgba(${color}, ${0.1 * (1 - distance / 125)})`;
            context.stroke();
          }
        }
      });
      if (!reducedMotion) frame = window.requestAnimationFrame(draw);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
      } else if (reducedMotion) {
        draw();
      } else if (!frame) {
        frame = window.requestAnimationFrame(draw);
      }
    };

    resize();
    draw();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.cancelAnimationFrame(frame);
    };
  }, [isLanding]);

  return <canvas ref={canvasRef} className={`particle-background${isLanding ? ' particle-background-landing' : ''}`} aria-hidden="true" />;
}
