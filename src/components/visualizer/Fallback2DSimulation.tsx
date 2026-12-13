import React, { useEffect, useRef } from 'react';
import { useTheme } from '../../contexts/ThemeContext';

interface Fallback2DSimulationProps {
  sceneId?: string;
  playing: boolean;
  paramValues?: Record<string, number | string>;
  resetKey?: number;
}

function num(params: Record<string, number | string> | undefined, key: string, fallback: number): number {
  const val = params?.[key];
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = parseFloat(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function str(params: Record<string, number | string> | undefined, key: string, fallback: string): string {
  const val = params?.[key];
  return typeof val === 'string' && val ? val : fallback;
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth = 2.5
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const angle = Math.atan2(dy, dx);
  const head = Math.min(11, Math.max(6, len * 0.25));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export const Fallback2DSimulation: React.FC<Fallback2DSimulationProps> = ({
  sceneId = 'p1-projectile',
  playing,
  paramValues,
  resetKey = 0,
}) => {
  const { darkMode } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simTimeRef = useRef(0);
  const pointerScrubRef = useRef<number | null>(null);

  useEffect(() => {
    simTimeRef.current = 0;
  }, [sceneId, resetKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId: number | null = null;
    let lastTs = performance.now();

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(240, Math.floor(rect.width * dpr));
      const h = Math.max(180, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return { width: rect.width, height: rect.height, dpr };
    };

    const drawGridAndBg = (w: number, h: number) => {
      ctx.fillStyle = darkMode ? '#0d0d11' : '#eef3f9';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
      ctx.lineWidth = 1;
      const step = 32;
      for (let x = 0; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    };

    const drawHudBadge = (w: number, lines: string[]) => {
      const padX = 12;
      const padY = 8;
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      const maxWidth = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
      const boxW = maxWidth + padX * 2;
      const boxH = lines.length * 18 + padY * 2 - 4;
      const x = Math.max(12, w - boxW - 14);
      const y = 14;

      ctx.fillStyle = darkMode ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = darkMode ? 'rgba(96,165,250,0.4)' : 'rgba(0,122,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = darkMode ? '#f1f5f9' : '#0f172a';
      lines.forEach((line, idx) => {
        ctx.fillText(line, x + padX, y + padY + 13 + idx * 18);
      });
    };

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      if (playing && pointerScrubRef.current === null) {
        simTimeRef.current += dt;
      }

      const { width: w, height: h, dpr } = syncCanvasSize();
      ctx.save();
      ctx.scale(dpr, dpr);
      drawGridAndBg(w, h);

      const t = simTimeRef.current;
      const textColor = darkMode ? '#e2e8f0' : '#0f172a';
      const mutedColor = darkMode ? '#94a3b8' : '#475569';
      const groundY = h - 42;

      if (sceneId === 'p1-projectile') {
        const angle = num(paramValues, 'angle', 45);
        const speed = num(paramValues, 'speed', 14);
        const g = num(paramValues, 'gravity', 9.81);
        const rad = (angle * Math.PI) / 180;
        const vx = speed * Math.cos(rad);
        const vy0 = speed * Math.sin(rad);
        const totalFlight = Math.max(0.25, (2 * vy0) / g);
        const range = Math.max(1, vx * totalFlight);
        const maxH = Math.max(1, (vy0 * vy0) / (2 * g));

        const cycle = (t % (totalFlight + 0.7));
        const curT = pointerScrubRef.current !== null ? pointerScrubRef.current * totalFlight : Math.min(cycle, totalFlight);

        const padX = 56;
        const usableW = Math.max(120, w - padX * 2);
        const usableH = Math.max(80, groundY - 60);
        const scale = Math.min(usableW / range, usableH / maxH);
        const startX = (w - range * scale) / 2;

        // Ground
        ctx.strokeStyle = mutedColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20, groundY);
        ctx.lineTo(w - 20, groundY);
        ctx.stroke();

        // Parabolic arc
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const ti = (i / 50) * totalFlight;
          const px = startX + vx * ti * scale;
          const py = groundY - Math.max(0, vy0 * ti - 0.5 * g * ti * ti) * scale;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Cannon barrel
        ctx.save();
        ctx.translate(startX, groundY - 8);
        ctx.rotate(-rad);
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(0, -6, 30, 12);
        ctx.restore();

        // Ball
        const xm = vx * curT;
        const ym = Math.max(0, vy0 * curT - 0.5 * g * curT * curT);
        const vyNow = vy0 - g * curT;
        const bx = startX + xm * scale;
        const by = groundY - ym * scale - 9;

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 2;
        ctx.stroke();

        const vScale = 2.6;
        drawArrow(ctx, bx, by, bx + vx * vScale, by - vyNow * vScale, '#10b981', 2.5);
        drawHudBadge(w, [
          `x = ${xm.toFixed(1)} m   y = ${ym.toFixed(1)} m`,
          `vx = ${vx.toFixed(1)}   vy = ${vyNow.toFixed(1)} m/s`,
          `Range = ${range.toFixed(1)} m   Hmax = ${maxH.toFixed(1)} m`,
        ]);
      } else if (sceneId === 'p1-freefall') {
        const h0 = num(paramValues, 'height', 12);
        const g = num(paramValues, 'gravity', 9.81);
        const m = num(paramValues, 'mass', 2);
        const tImpact = Math.sqrt((2 * h0) / g);
        const curT = pointerScrubRef.current !== null ? pointerScrubRef.current * tImpact : Math.min(t % (tImpact + 0.7), tImpact);
        const y = Math.max(0, h0 - 0.5 * g * curT * curT);
        const v = -g * curT;

        const towerX = w * 0.42;
        const topY = 48;
        const dropSpan = groundY - topY - 20;
        const ballY = topY + (1 - y / h0) * dropSpan;

        ctx.fillStyle = '#64748b';
        ctx.fillRect(towerX - 55, topY, 10, groundY - topY);
        ctx.fillRect(towerX - 55, topY, 65, 8);
        ctx.fillStyle = '#334155';
        ctx.fillRect(towerX - 40, groundY, 90, 10);

        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(towerX + 5, ballY, 14, 0, Math.PI * 2);
        ctx.fill();
        drawArrow(ctx, towerX + 5, ballY + 14, towerX + 5, ballY + 14 + Math.min(48, Math.abs(v) * 2.5), '#ef4444');
        drawHudBadge(w, [
          `y = ${y.toFixed(2)} m   t = ${curT.toFixed(2)} s`,
          `v = ${v.toFixed(2)} m/s   KE = ${(0.5 * m * v * v).toFixed(0)} J`,
        ]);
      } else if (sceneId === 'p1-incline') {
        const angle = num(paramValues, 'angle', 28);
        const mu = num(paramValues, 'mu', 0.2);
        const m = num(paramValues, 'mass', 5);
        const g = 9.81;
        const rad = (angle * Math.PI) / 180;
        const a = Math.max(0, g * (Math.sin(rad) - mu * Math.cos(rad)));
        const rampLen = Math.min(w * 0.56, 300);
        const x1 = w * 0.24;
        const y1 = groundY;
        const x2 = x1 + rampLen * Math.cos(rad);
        const y2 = y1 - rampLen * Math.sin(rad);

        ctx.fillStyle = darkMode ? '#1e293b' : '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y1);
        ctx.lineTo(x2, y2);
        ctx.closePath();
        ctx.fill();

        const slideFrac = a > 0.01 ? ((t * (0.35 + a * 0.08)) % 1) : 0.15;
        const cx = x2 - slideFrac * (x2 - x1) * 0.78 - 14;
        const cy = y2 + slideFrac * (y1 - y2) * 0.78 - 14;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-rad);
        ctx.fillStyle = '#d97706';
        ctx.fillRect(-18, -14, 36, 28);
        ctx.restore();

        drawArrow(ctx, cx, cy, cx, cy + 44, '#ef4444');
        drawHudBadge(w, [
          `Angle = ${angle.toFixed(0)}°   μk = ${mu.toFixed(2)}`,
          `a = ${a.toFixed(2)} m/s²   m = ${m.toFixed(1)} kg`,
        ]);
      } else if (sceneId === 'p1-pendulum') {
        const length = num(paramValues, 'length', 2.4);
        const maxAngleDeg = num(paramValues, 'angle', 28);
        const g = num(paramValues, 'gravity', 9.81);
        const omega = Math.sqrt(g / Math.max(0.2, length));
        const period = (2 * Math.PI) / omega;
        const theta = ((maxAngleDeg * Math.PI) / 180) * Math.cos(omega * t);
        const px = w * 0.5;
        const py = 54;
        const armPx = Math.min(h - 110, 80 + length * 36);
        const bx = px + Math.sin(theta) * armPx;
        const by = py + Math.cos(theta) * armPx;

        ctx.fillStyle = '#475569';
        ctx.fillRect(px - 60, py - 8, 120, 10);
        ctx.strokeStyle = mutedColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(bx, by);
        ctx.stroke();

        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(bx, by, 16, 0, Math.PI * 2);
        ctx.fill();
        drawHudBadge(w, [
          `θ = ${((theta * 180) / Math.PI).toFixed(1)}°   L = ${length.toFixed(1)} m`,
          `Period T = ${period.toFixed(2)} s`,
        ]);
      } else if (sceneId === 'p1-collisions') {
        const m1 = Math.max(0.1, num(paramValues, 'm1', 3));
        const m2 = Math.max(0.1, num(paramValues, 'm2', 2));
        const v1 = num(paramValues, 'v1', 5);
        const v2 = num(paramValues, 'v2', -2);
        const isElastic = paramValues?.collisionType !== 'inelastic';
        const totalP = m1 * v1 + m2 * v2;
        const v1After = isElastic
          ? ((m1 - m2) * v1 + 2 * m2 * v2) / (m1 + m2)
          : totalP / (m1 + m2);
        const v2After = isElastic
          ? ((m2 - m1) * v2 + 2 * m1 * v1) / (m1 + m2)
          : totalP / (m1 + m2);

        const cy = groundY - 22;
        const phase = (t % 4) / 4;
        const hitAt = 0.45;
        const xMid = w * 0.5;
        const pxPerVel = 34;

        let pos1: number;
        let pos2: number;
        if (phase < hitAt) {
          const dtBefore = (hitAt - phase) * 4;
          const sepScale = Math.max(1.2, Math.abs(v1 - v2) * 0.45);
          pos1 = xMid - 22 - dtBefore * pxPerVel * Math.max(0.8, Math.abs(v1) / sepScale + 0.6);
          pos2 = xMid + 22 + dtBefore * pxPerVel * Math.max(0.8, Math.abs(v2) / sepScale + 0.6);
        } else {
          const dtAfter = (phase - hitAt) * 4;
          pos1 = xMid - 22 + v1After * pxPerVel * dtAfter * 0.65;
          pos2 = xMid + 22 + v2After * pxPerVel * dtAfter * 0.65;
        }
        pos1 = Math.max(40, Math.min(w - 40, pos1));
        pos2 = Math.max(40, Math.min(w - 40, pos2));

        ctx.strokeStyle = mutedColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(30, groundY);
        ctx.lineTo(w - 30, groundY);
        ctx.stroke();

        ctx.fillStyle = '#2563eb';
        ctx.fillRect(pos1 - 22, cy - 18, 44, 36);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(pos2 - 22, cy - 18, 44, 36);
        drawHudBadge(w, [
          `${isElastic ? 'Elastic' : 'Inelastic'} · m₁=${m1}kg (v₁'=${v1After.toFixed(1)})  m₂=${m2}kg (v₂'=${v2After.toFixed(1)})`,
          `p(total) = ${totalP.toFixed(1)} kg·m/s`,
        ]);
      } else if (sceneId === 'p1-circular' || sceneId === 'p2-orbit' || sceneId === 'p1-torque') {
        const cx = w * 0.48;
        const cy = h * 0.54;
        const r = Math.min(w, h) * 0.28;
        const omega = sceneId === 'p2-orbit' ? 1.1 : 1.9;
        const angle = t * omega;
        const ox = cx + Math.cos(angle) * r;
        const oy = cy + Math.sin(angle) * r;

        ctx.strokeStyle = '#3b82f6';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = sceneId === 'p2-orbit' ? '#0284c7' : '#334155';
        ctx.beginPath();
        ctx.arc(cx, cy, sceneId === 'p2-orbit' ? 24 : 10, 0, Math.PI * 2);
        ctx.fill();

        if (sceneId !== 'p2-orbit') {
          ctx.strokeStyle = mutedColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(ox, oy);
          ctx.stroke();
        }

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(ox, oy, 11, 0, Math.PI * 2);
        ctx.fill();

        // Centripetal & tangential vectors
        drawArrow(ctx, ox, oy, ox - Math.cos(angle) * 40, oy - Math.sin(angle) * 40, '#ef4444');
        drawArrow(ctx, ox, oy, ox - Math.sin(angle) * 44, oy + Math.cos(angle) * 44, '#10b981');
        drawHudBadge(w, [
          sceneId === 'p2-orbit'
            ? 'Orbital Velocity & Gravity Vector'
            : sceneId === 'p1-torque'
            ? 'Torque & Rotational Inertia Disk'
            : 'Centripetal Force & Tangential Velocity',
          `θ = ${(((angle * 180) / Math.PI) % 360).toFixed(0)}°`,
        ]);
      } else if (sceneId === 'p2-buoyancy' || sceneId === 'p2-hydraulics' || sceneId === 'p2-bernoulli' || sceneId === 'p2-thermo') {
        const tankX = w * 0.25;
        const tankW = w * 0.5;
        const tankY = 58;
        const tankH = h - 102;
        const waterTop = tankY + tankH * 0.35;

        ctx.strokeStyle = mutedColor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tankX, tankY, tankW, tankH);

        ctx.fillStyle = darkMode ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.38)';
        ctx.fillRect(tankX + 2, waterTop, tankW - 4, tankY + tankH - waterTop - 2);

        const bobY =
          sceneId === 'p2-bernoulli'
            ? waterTop + 30
            : waterTop + Math.sin(t * 2.2) * 14;
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(w * 0.5 - 28, bobY - 22, 56, 44);
        drawArrow(ctx, w * 0.5, bobY - 24, w * 0.5, bobY - 62, '#10b981');
        drawArrow(ctx, w * 0.5, bobY + 24, w * 0.5, bobY + 58, '#ef4444');

        drawHudBadge(w, [
          sceneId === 'p2-hydraulics'
            ? 'Pascal Hydraulic Pressure: F₁/A₁ = F₂/A₂'
            : sceneId === 'p2-bernoulli'
            ? 'Continuity & Bernoulli Pressure Balance'
            : sceneId === 'p2-thermo'
            ? 'Thermodynamic Cycle: ΔU = Q - W'
            : 'Buoyancy Force vs Weight: Fb = ρ·V(sub)·g',
        ]);
      } else if (sceneId === 'p2-thermal') {
        const barX = w * 0.2;
        const barY = h * 0.55;
        const dT = num(paramValues, 'deltaT', 60);
        const expand = Math.sin(t * 1.4) * 0.5 + 0.5;
        const barW = w * 0.5 + expand * (12 + dT * 0.25);

        ctx.fillStyle = `rgb(${Math.round(140 + expand * 110)}, 90, ${Math.round(200 - expand * 140)})`;
        ctx.fillRect(barX, barY - 16, barW, 32);
        drawArrow(ctx, barX + barW, barY, barX + barW + 34, barY, '#ef4444');
        drawHudBadge(w, [
          `Thermal Expansion: ΔL = α·L₀·ΔT`,
          `ΔT = ${dT.toFixed(0)} °C`,
        ]);
      } else if (sceneId === 'p3-circuits') {
        const mode = str(paramValues, 'mode', 'series');
        const v = num(paramValues, 'voltage', 12);
        const r1 = num(paramValues, 'r1', 6);
        const r2 = num(paramValues, 'r2', 6);
        const req = mode === 'parallel' ? (r1 * r2) / Math.max(0.1, r1 + r2) : r1 + r2;
        const current = v / Math.max(0.1, req);

        const lx = w * 0.24;
        const rx = w * 0.76;
        const ty = h * 0.34;
        const by = h * 0.72;

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.strokeRect(lx, ty, rx - lx, by - ty);

        if (mode === 'parallel') {
          const midY = (ty + by) / 2;
          ctx.beginPath();
          ctx.moveTo(lx, midY);
          ctx.lineTo(rx, midY);
          ctx.stroke();
        }

        // Animated electron dots
        for (let i = 0; i < 6; i++) {
          const u = ((t * (0.2 + current * 0.05) + i / 6) % 1);
          const px = lx + u * (rx - lx);
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(px, ty, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#ef4444';
        ctx.fillRect(lx - 18, (ty + by) / 2 - 22, 36, 44);
        ctx.fillStyle = textColor;
        ctx.font = '700 12px sans-serif';
        ctx.fillText(`${v}V`, lx - 12, (ty + by) / 2 + 4);

        drawHudBadge(w, [
          `Mode: ${mode.toUpperCase()}   Req = ${req.toFixed(2)} Ω`,
          `I = ${current.toFixed(2)} A   P = ${(v * current).toFixed(1)} W`,
        ]);
      } else {
        // Electrostatics / Magnetic Field / Induction / Motor-Gen
        const cx = w * 0.5;
        const cy = h * 0.54;
        const sep = 86;
        const q1x = cx - sep;
        const q2x = cx + sep;

        for (let i = 1; i <= 3; i++) {
          const radRing = 28 + i * 24 + ((t * 24) % 24);
          ctx.strokeStyle = darkMode ? 'rgba(56,189,248,0.35)' : 'rgba(0,122,255,0.28)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, radRing, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(q1x, cy, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(q2x, cy, 16, 0, Math.PI * 2);
        ctx.fill();

        drawArrow(ctx, q1x + 20, cy, q2x - 20, cy, '#10b981');
        drawHudBadge(w, [
          sceneId === 'p3-coulomb'
            ? 'Coulomb Force & Electric Field Vectors'
            : sceneId === 'p3-magfield'
            ? 'Magnetic Field Rings (Right-Hand Rule)'
            : sceneId === 'p3-induction'
            ? 'Faraday Magnetic Flux & Induced EMF'
            : 'Electromagnetic Torque & AC Generator',
        ]);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [sceneId, playing, paramValues, darkMode]);

  return (
    <div className="relative h-full w-full select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          pointerScrubRef.current = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) {
            const rect = e.currentTarget.getBoundingClientRect();
            pointerScrubRef.current = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          }
        }}
        onPointerUp={() => {
          pointerScrubRef.current = null;
        }}
        onPointerLeave={() => {
          pointerScrubRef.current = null;
        }}
        className="block h-full w-full cursor-pointer"
        style={{ touchAction: 'none' }}
      />
      <div className="pointer-events-none absolute top-3 left-3 rounded-full bg-slate-900/80 px-3 py-1 text-[11px] font-semibold text-white">
        2D Interactive Physics Mode · Always Responsive
      </div>
    </div>
  );
};
