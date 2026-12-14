import React, { useEffect, useRef } from 'react';

interface Interactive3DBackgroundProps {
  enabled?: boolean;
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
}

interface Node3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  kind: 'dot' | 'cross' | 'ring';
  hue: 'emerald' | 'teal' | 'sky';
  phase: number;
}

interface PulseWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const COLORS: Record<Node3D['hue'], { fill: string; stroke: string; glow: string }> = {
  emerald: {
    fill: 'rgba(16, 185, 129, 0.85)',
    stroke: 'rgba(5, 150, 105, 0.55)',
    glow: 'rgba(16, 185, 129, 0.35)',
  },
  teal: {
    fill: 'rgba(20, 184, 166, 0.82)',
    stroke: 'rgba(13, 148, 136, 0.5)',
    glow: 'rgba(20, 184, 166, 0.3)',
  },
  sky: {
    fill: 'rgba(14, 165, 233, 0.72)',
    stroke: 'rgba(2, 132, 199, 0.45)',
    glow: 'rgba(56, 189, 248, 0.28)',
  },
};

export const Interactive3DBackground: React.FC<Interactive3DBackgroundProps> = ({
  enabled = true,
  pointerRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const nodeCount = width < 640 ? 34 : 62;
    const depth = 760;
    const focalLength = 520;
    const hues: Node3D['hue'][] = ['emerald', 'teal', 'emerald', 'sky'];
    const kinds: Node3D['kind'][] = ['dot', 'dot', 'dot', 'cross', 'ring'];

    const nodes: Node3D[] = Array.from({ length: nodeCount }, (_, i) => ({
      x: (Math.random() - 0.5) * width * 1.15,
      y: (Math.random() - 0.5) * height * 1.15,
      z: (Math.random() - 0.5) * depth,
      vx: (Math.random() - 0.5) * 0.32,
      vy: (Math.random() - 0.5) * 0.32,
      vz: (Math.random() - 0.5) * 0.35,
      radius: 2.2 + Math.random() * 3.2,
      kind: kinds[i % kinds.length],
      hue: hues[i % hues.length],
      phase: Math.random() * Math.PI * 2,
    }));

    const pulses: PulseWave[] = [];

    const handlePointerDown = (e: PointerEvent) => {
      if (!enabled) return;
      pulses.push({
        x: e.clientX,
        y: e.clientY,
        radius: 12,
        maxRadius: Math.max(width, height) * 0.45,
        alpha: 0.65,
      });
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', handlePointerDown);

    let camRotX = 0;
    let camRotY = 0;
    let time = 0;

    const project = (x: number, y: number, z: number) => {
      const cosY = Math.cos(camRotY);
      const sinY = Math.sin(camRotY);
      const cosX = Math.cos(camRotX);
      const sinX = Math.sin(camRotX);

      // Rotate around Y then X for smooth 3D orbital feel
      const x1 = x * cosY - z * sinY;
      const z1 = z * cosY + x * sinY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = z1 * cosX + y * sinX;

      const zOffset = focalLength + z2 + depth * 0.45;
      if (zOffset <= 40) return null;

      const scale = focalLength / zOffset;
      return {
        sx: width / 2 + x1 * scale,
        sy: height / 2 + y2 * scale,
        scale,
        z: z2,
      };
    };

    const drawMedicalCross = (
      sx: number,
      sy: number,
      size: number,
      rot: number,
      color: string
    ) => {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rot);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.2, size * 0.28);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.lineTo(size, 0);
      ctx.moveTo(0, -size);
      ctx.lineTo(0, size);
      ctx.stroke();
      ctx.restore();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      time += 0.016;

      const targetRotY = enabled ? pointerRef.current.x * 0.28 : 0;
      const targetRotX = enabled ? -pointerRef.current.y * 0.22 : 0;
      camRotY += (targetRotY - camRotY) * 0.06;
      camRotX += (targetRotX - camRotX) * 0.06;

      const mouseScreenX = width / 2 + pointerRef.current.x * (width / 2);
      const mouseScreenY = height / 2 + pointerRef.current.y * (height / 2);

      const halfW = width * 0.62;
      const halfH = height * 0.62;
      const halfD = depth * 0.5;

      const projected: Array<{
        node: Node3D;
        sx: number;
        sy: number;
        scale: number;
        z: number;
      }> = [];

      for (const node of nodes) {
        if (enabled) {
          node.x += node.vx + Math.sin(time + node.phase) * 0.08;
          node.y += node.vy + Math.cos(time * 0.9 + node.phase) * 0.08;
          node.z += node.vz;

          if (node.x > halfW) node.x = -halfW;
          if (node.x < -halfW) node.x = halfW;
          if (node.y > halfH) node.y = -halfH;
          if (node.y < -halfH) node.y = halfH;
          if (node.z > halfD) node.z = -halfD;
          if (node.z < -halfD) node.z = halfD;
        }

        const p = project(node.x, node.y, node.z);
        if (!p) continue;

        // Interactive cursor magnetic push in screen-projected space
        if (enabled && pointerRef.current.active) {
          const dx = p.sx - mouseScreenX;
          const dy = p.sy - mouseScreenY;
          const dist = Math.hypot(dx, dy);
          if (dist < 170 && dist > 1) {
            const force = ((170 - dist) / 170) * 14 * p.scale;
            p.sx += (dx / dist) * force;
            p.sy += (dy / dist) * force;
          }
        }

        projected.push({ node, ...p });
      }

      // Painter's algorithm: far to near
      projected.sort((a, b) => b.z - a.z);

      // Draw connecting 3D neural/clinical edges between nearby nodes
      const maxLinkDist = width < 640 ? 110 : 145;
      for (let i = 0; i < projected.length; i++) {
        const a = projected[i];
        for (let j = i + 1; j < projected.length; j++) {
          const b = projected[j];
          const dx = a.sx - b.sx;
          const dy = a.sy - b.sy;
          const dist = Math.hypot(dx, dy);
          if (dist < maxLinkDist) {
            const depthFade = Math.min(1, Math.max(0.15, (a.scale + b.scale) * 0.45));
            const alpha = (1 - dist / maxLinkDist) * 0.28 * depthFade;
            ctx.strokeStyle = `rgba(13, 148, 136, ${alpha.toFixed(3)})`;
            ctx.lineWidth = Math.max(0.6, ((a.scale + b.scale) * 0.5) * 1.1);
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }

        // Connect near nodes subtly to cursor for interactive feedback
        if (enabled && pointerRef.current.active) {
          const mdx = a.sx - mouseScreenX;
          const mdy = a.sy - mouseScreenY;
          const mDist = Math.hypot(mdx, mdy);
          if (mDist < 180) {
            const alpha = (1 - mDist / 180) * 0.32;
            ctx.strokeStyle = `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(mouseScreenX, mouseScreenY);
            ctx.stroke();
          }
        }
      }

      // Draw 3D nodes
      for (const item of projected) {
        const { node, sx, sy, scale } = item;
        const palette = COLORS[node.hue];
        const size = Math.max(1.4, node.radius * scale * 1.45);
        const alpha = Math.min(0.95, Math.max(0.18, scale * 0.85));

        ctx.save();
        ctx.globalAlpha = alpha;

        if (node.kind === 'cross') {
          drawMedicalCross(sx, sy, size * 1.65, time * 0.35 + node.phase, palette.stroke);
        } else if (node.kind === 'ring') {
          ctx.strokeStyle = palette.stroke;
          ctx.lineWidth = Math.max(1, scale * 1.4);
          ctx.beginPath();
          ctx.arc(sx, sy, size * 1.7, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.shadowColor = palette.glow;
          ctx.shadowBlur = 10 * scale;
          ctx.fillStyle = palette.fill;
          ctx.beginPath();
          ctx.arc(sx, sy, size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw click ripple waves
      for (let i = pulses.length - 1; i >= 0; i--) {
        const pulse = pulses[i];
        pulse.radius += 7.5;
        pulse.alpha *= 0.94;
        if (pulse.alpha <= 0.02 || pulse.radius >= pulse.maxRadius) {
          pulses.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(16, 185, 129, ${pulse.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      animationFrameId = window.requestAnimationFrame(render);
    };

    animationFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [enabled, pointerRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[1]"
    />
  );
};
