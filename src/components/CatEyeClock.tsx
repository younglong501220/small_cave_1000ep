import { useEffect, useRef } from 'react';

interface CatEyeClockProps {
  openness: number;
}

export function CatEyeClock({ openness }: CatEyeClockProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 90;
    const h = 90;
    ctx.clearRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(45, 45, 6, 45, 45, 42);
    grad.addColorStop(0, '#f5d76e');
    grad.addColorStop(0.75, '#b38326');
    grad.addColorStop(1, '#38250b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(45, 45, 42, 0, Math.PI * 2);
    ctx.fill();

    const clamped = Math.max(0.05, Math.min(1, openness));
    const rx = 3 + clamped * 29;
    ctx.fillStyle = '#0b0b0c';
    ctx.beginPath();
    ctx.ellipse(45, 45, rx, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(32, 30, 5, 0, Math.PI * 2);
    ctx.fill();
  }, [openness]);

  return (
    <canvas
      ref={canvasRef}
      width={90}
      height={90}
      className="h-12 w-12 shrink-0 rounded-full border border-[#c9a96e]/50 bg-[#1d1a14]"
      aria-label="黑貓瞳孔時辰表"
    />
  );
}
