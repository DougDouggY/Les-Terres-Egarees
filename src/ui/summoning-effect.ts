/** Existing creature artwork rises above a ground mask. No game state is mutated. */
export function drawSummoning(
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  x: number,
  ground: number,
  size: number,
  creature: () => void,
) {
  const t = Math.max(0, Math.min(1, (elapsed - 180) / 1150));
  const rise = t * t * (3 - 2 * t);
  const dust = Math.max(0, 1 - Math.max(0, elapsed - 1000) / 650);
  ctx.save();
  if (elapsed > 0 && elapsed < 1650) {
    ctx.globalAlpha = dust;
    ctx.fillStyle = "#17160fd9";
    ctx.beginPath();
    ctx.ellipse(x, ground - 1, size * 0.32, size * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8e7350";
    ctx.lineWidth = Math.max(0.7, size / 160);
    ctx.beginPath();
    ctx.moveTo(x - size * 0.43, ground);
    ctx.lineTo(x - size * 0.17, ground - size * 0.04);
    ctx.lineTo(x + size * 0.12, ground + size * 0.03);
    ctx.lineTo(x + size * 0.43, ground - size * 0.02);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - size, ground - size * 2, size * 2, size * 2);
  ctx.clip();
  ctx.globalAlpha = Math.min(1, t * 5);
  ctx.translate(0, (1 - rise) * size * 1.12);
  creature();
  ctx.restore();
  if (elapsed <= 0 || elapsed > 1650) return;
  ctx.save();
  ctx.fillStyle = "#947347";
  for (let i = 0; i < 12; i++) {
    const phase = Math.min(1, Math.max(0, (elapsed - 120 - i * 25) / 1050));
    ctx.globalAlpha = Math.sin(phase * Math.PI) * dust * 0.7;
    const side = i % 2 ? 1 : -1;
    const px = x + side * size * (0.07 + phase * (0.16 + (i % 3) * 0.06));
    const py =
      ground - Math.sin(phase * Math.PI) * size * (0.06 + (i % 4) * 0.025);
    ctx.beginPath();
    ctx.ellipse(
      px,
      py,
      size * 0.012 * (1 + phase),
      size * 0.008,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}
