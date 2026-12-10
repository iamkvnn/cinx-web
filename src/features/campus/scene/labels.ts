import * as THREE from "three";

const FONT = `"Be Vietnam Pro", "Plus Jakarta Sans Variable", system-ui, sans-serif`;

/** A canvas-backed texture that can be redrawn in place (boards, screens, timers). */
export function canvasTexture(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return {
    texture,
    ctx,
    draw(paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
      ctx.clearRect(0, 0, width, height);
      paint(ctx, width, height);
      texture.needsUpdate = true;
    },
  };
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function font(weight: number, size: number) {
  return `${weight} ${size}px ${FONT}`;
}

/** Breaks `text` into at most `max` lines that fit `width`, the last one ellipsised. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, max: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) line = next;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > max) {
    lines.length = max;
    lines[max - 1] = `${lines[max - 1].slice(0, Math.max(0, lines[max - 1].lastIndexOf(" ")))}…`;
  }
  return lines;
}

function sprite(texture: THREE.Texture, w: number, h: number) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, transparent: true }));
  s.scale.set(w, h, 1);
  s.renderOrder = 10;
  return s;
}

export function nameTag(name: string, dot: string) {
  const c = canvasTexture(320, 72);
  c.draw((ctx, w, h) => {
    ctx.font = font(700, 30);
    const tw = Math.min(w - 64, ctx.measureText(name).width);
    const bw = tw + 64;
    const x = (w - bw) / 2;
    ctx.fillStyle = "rgba(20,19,43,0.72)";
    roundRect(ctx, x, 10, bw, h - 20, (h - 20) / 2);
    ctx.fill();
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(x + 24, h / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.fillText(name, x + 42, h / 2 + 1, tw);
  });
  return sprite(c.texture, 2.2, 0.5);
}

export type MicBadgeState = "on" | "speaking" | "muted";

/** A round microphone badge over a person: on (dark), speaking (green), muted by the host (red, struck through). */
export function micBadge() {
  const c = canvasTexture(96, 96);
  const s = sprite(c.texture, 0.42, 0.42);
  return {
    sprite: s,
    set(state: MicBadgeState) {
      c.draw((ctx, w, h) => {
        ctx.fillStyle = state === "speaking" ? "#16a34a" : state === "muted" ? "#dc2626" : "rgba(20,19,43,0.78)";
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.fillStyle = "#ffffff";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        roundRect(ctx, w / 2 - 10, 22, 20, 34, 10);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(w / 2, 44, 18, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(w / 2, 62);
        ctx.lineTo(w / 2, 74);
        ctx.stroke();
        if (state === "muted") {
          ctx.beginPath();
          ctx.moveTo(24, 24);
          ctx.lineTo(w - 24, h - 24);
          ctx.stroke();
        }
      });
    },
  };
}

/** A person's status line, smaller and softer than the name: one line, ellipsised. */
export function statusTag(text: string) {
  const c = canvasTexture(320, 48);
  c.draw((ctx, w, h) => {
    ctx.font = font(500, 22);
    const [line = ""] = wrap(ctx, text, w - 40, 1);
    const bw = Math.min(w - 4, ctx.measureText(line).width + 32);
    ctx.fillStyle = "rgba(20,19,43,0.5)";
    roundRect(ctx, (w - bw) / 2, 6, bw, h - 12, (h - 12) / 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(line, w / 2, h / 2 + 1);
  });
  return sprite(c.texture, 2.2, 0.33);
}

export function bubble() {
  const c = canvasTexture(560, 200);
  const s = sprite(c.texture, 3.4, 1.21);
  return {
    sprite: s,
    set(text: string) {
      c.draw((ctx, w) => {
        ctx.font = font(600, 34);
        const lines = wrap(ctx, text, w - 80, 3);
        const lh = 42;
        const bh = lines.length * lh + 36;
        const bw = Math.min(w - 8, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 56);
        const x = (w - bw) / 2;
        const y = 200 - 26 - bh;
        ctx.shadowColor = "rgba(20,19,43,0.18)";
        ctx.shadowBlur = 10;
        ctx.fillStyle = "#ffffff";
        roundRect(ctx, x, y, bw, bh, 26);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w / 2 - 14, y + bh - 1);
        ctx.lineTo(w / 2, y + bh + 20);
        ctx.lineTo(w / 2 + 14, y + bh - 1);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#14132b";
        ctx.textBaseline = "top";
        lines.forEach((l, i) => ctx.fillText(l, x + 28, y + 18 + i * lh));
      });
    },
  };
}

export function emojiSprite() {
  const c = canvasTexture(160, 160);
  const s = sprite(c.texture, 1.1, 1.1);
  return {
    sprite: s,
    set(emoji: string) {
      c.draw((ctx, w, h) => {
        ctx.font = `120px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(emoji, w / 2, h / 2 + 8);
      });
    },
  };
}

/** A flat plane carrying a redrawable canvas: a sign, a board or a screen. */
export function panel(width: number, height: number, px = 128, emissive = false) {
  const c = canvasTexture(Math.round(width * px), Math.round(height * px));
  const mat = emissive
    ? new THREE.MeshBasicMaterial({ map: c.texture, toneMapped: false })
    : new THREE.MeshLambertMaterial({ map: c.texture });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  return { mesh, draw: c.draw };
}
