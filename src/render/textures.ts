import * as THREE from 'three';
import { PALETTE } from './palette';

export interface TextureBag {
  textures: THREE.Texture[];
  track(texture: THREE.Texture): THREE.Texture;
  dispose(): void;
}

export function createTextureBag(): TextureBag {
  const textures: THREE.Texture[] = [];
  return {
    textures,
    track(texture) {
      textures.push(texture);
      return texture;
    },
    dispose() {
      for (const texture of textures) texture.dispose();
      textures.length = 0;
    },
  };
}

export function rand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function canvasTexture(
  bag: TextureBag,
  width: number,
  height: number,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is unavailable');
  paint(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return bag.track(texture) as THREE.CanvasTexture;
}

export function paintFiber(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, amount = 0.045): void {
  const roll = rand(seed);
  const count = Math.floor(w * h * amount);
  for (let i = 0; i < count; i += 1) {
    const x = Math.floor(roll() * w);
    const y = Math.floor(roll() * h);
    ctx.fillStyle = roll() > 0.45 ? 'rgba(255,248,236,0.05)' : 'rgba(70,42,24,0.055)';
    ctx.fillRect(x, y, 1, roll() > 0.75 ? 3 : 1);
  }
}

export function groundTexture(bag: TextureBag): THREE.CanvasTexture {
  return canvasTexture(bag, 1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, 0, w, h);
    const roll = rand(11);
    for (let i = 0; i < 28; i += 1) {
      ctx.fillStyle = roll() > 0.5 ? 'rgba(201,174,134,0.28)' : 'rgba(243,230,208,0.35)';
      ctx.beginPath();
      ctx.ellipse(roll() * w, roll() * h, 40 + roll() * 120, 24 + roll() * 70, roll() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    paintFiber(ctx, w, h, 19, 0.03);
  });
}

export function canalTexture(bag: TextureBag): THREE.CanvasTexture {
  return canvasTexture(bag, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.canal;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.canalDeep;
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 14, w, 14);
    ctx.strokeStyle = PALETTE.canalLine;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      const y = 40 + i * 40;
      ctx.moveTo(8, y);
      ctx.quadraticCurveTo(w * 0.5, y + (i % 2 === 0 ? 10 : -8), w - 8, y + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    paintFiber(ctx, w, h, 23, 0.04);
  });
}

export function streetTexture(bag: TextureBag, seed: number, kind: 'street' | 'start' | 'exit' | 'hinge'): THREE.CanvasTexture {
  return canvasTexture(bag, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.street;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.streetWorn;
    ctx.fillRect(28, 28, w - 56, h - 56);
    const roll = rand(seed + 40);
    ctx.fillStyle = PALETTE.streetDash;
    for (let i = 0; i < 5; i += 1) {
      const y = 48 + i * 34 + Math.floor(roll() * 6);
      ctx.fillRect(70, y, 116, 8);
      ctx.fillStyle = PALETTE.street;
      ctx.fillRect(118, y - 1, 16, 10);
      ctx.fillStyle = PALETTE.streetDash;
    }
    if (kind === 'start') {
      ctx.strokeStyle = PALETTE.indigo;
      ctx.lineWidth = 8;
      ctx.strokeRect(78, 78, 100, 100);
      ctx.fillStyle = PALETTE.cream;
      ctx.fillRect(112, 112, 32, 32);
    }
    if (kind === 'exit') {
      ctx.strokeStyle = PALETTE.post;
      ctx.lineWidth = 10;
      ctx.strokeRect(70, 70, 116, 116);
    }
    if (kind === 'hinge') {
      ctx.fillStyle = PALETTE.brass;
      ctx.beginPath();
      ctx.moveTo(w / 2, 78);
      ctx.lineTo(168, h / 2);
      ctx.lineTo(w / 2, 178);
      ctx.lineTo(88, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.brassDeep;
      ctx.fillRect(18, 18, w - 36, 10);
    }
    paintFiber(ctx, w, h, seed + 7, 0.05);
  });
}

export function wallTexture(bag: TextureBag, base: string, trim: string, seed: number, door: boolean): THREE.CanvasTexture {
  return canvasTexture(bag, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = trim;
    ctx.fillRect(0, 0, w, 22);
    ctx.fillRect(0, h - 36, w, 36);
    ctx.fillStyle = 'rgba(44,38,34,0.18)';
    ctx.fillRect(0, h - 36, w, 8);
    const cols = 2;
    const rows = 3;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (door && r === rows - 1 && c === 0) continue;
        const x = 36 + c * 108;
        const y = 40 + r * 64;
        ctx.fillStyle = PALETTE.windowDark;
        ctx.fillRect(x, y, 52, 40);
        ctx.fillStyle = trim;
        ctx.fillRect(x + 4, y + 4, 44, 32);
        ctx.fillStyle = (r + c + seed) % 2 === 0 ? PALETTE.window : '#d7b56a';
        ctx.fillRect(x + 8, y + 8, 36, 24);
        ctx.fillStyle = 'rgba(44,38,34,0.25)';
        ctx.fillRect(x + 8, y + 18, 36, 3);
      }
    }
    if (door) {
      ctx.fillStyle = PALETTE.ink;
      ctx.fillRect(36, 168, 48, 52);
      ctx.fillStyle = trim;
      ctx.fillRect(42, 174, 36, 40);
      ctx.fillStyle = PALETTE.brass;
      ctx.fillRect(66, 192, 6, 6);
    }
    paintFiber(ctx, w, h, seed + 90, 0.04);
  });
}

export function roofTexture(bag: TextureBag, color: string, seed: number): THREE.CanvasTexture {
  return canvasTexture(bag, 256, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(243,230,208,0.18)';
    for (let y = 8; y < h; y += 16) ctx.fillRect(0, y, w, 5);
    ctx.fillStyle = 'rgba(44,38,34,0.15)';
    for (let x = 10; x < w; x += 28) ctx.fillRect(x, 0, 3, h);
    paintFiber(ctx, w, h, seed + 3, 0.04);
  });
}

export function awningTexture(bag: TextureBag, color: string): THREE.CanvasTexture {
  return canvasTexture(bag, 256, 64, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(243,230,208,0.85)';
    for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 14, h);
    paintFiber(ctx, w, h, 70, 0.05);
  });
}

export function leafTexture(bag: TextureBag, seed: number): THREE.CanvasTexture {
  return canvasTexture(bag, 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const roll = rand(seed + 200);
    ctx.fillStyle = '#6b4a32';
    ctx.fillRect(w / 2 - 8, h * 0.42, 16, h * 0.48);
    const greens = [PALETTE.leafDeep, PALETTE.leaf, PALETTE.leafLite];
    for (let i = 0; i < 18; i += 1) {
      const angle = roll() * Math.PI * 2;
      const rad = 20 + roll() * 70;
      const cx = w / 2 + Math.cos(angle) * rad * 0.85;
      const cy = h * 0.38 + Math.sin(angle) * rad * 0.55;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath();
      ctx.ellipse(cx, cy, 22 + roll() * 16, 14 + roll() * 10, angle, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function faceTexture(bag: TextureBag, guard: boolean): THREE.CanvasTexture {
  return canvasTexture(bag, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.skin;
    ctx.fillRect(0, 0, w, h);
    paintFiber(ctx, w, h, guard ? 4 : 8, 0.03);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(28, guard ? 48 : 52, 14, 16);
    ctx.fillRect(86, guard ? 48 : 52, 14, 16);
    if (guard) {
      ctx.fillRect(22, 40, 26, 6);
      ctx.fillRect(80, 40, 26, 6);
    }
    ctx.fillStyle = guard ? PALETTE.oxblood : '#c46a5a';
    ctx.fillRect(44, 88, 40, 8);
    ctx.fillStyle = 'rgba(196,106,90,0.35)';
    ctx.beginPath();
    ctx.arc(24, 78, 10, 0, Math.PI * 2);
    ctx.arc(104, 78, 10, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function coatTexture(bag: TextureBag, color: string, accent: string): THREE.CanvasTexture {
  return canvasTexture(bag, 128, 160, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(w / 2 - 4, 18, 8, h - 28);
    ctx.fillStyle = PALETTE.brass;
    for (let y = 40; y < h - 20; y += 28) ctx.fillRect(w / 2 - 6, y, 12, 12);
    paintFiber(ctx, w, h, color.charCodeAt(1), 0.04);
  });
}

export function postTexture(bag: TextureBag): THREE.CanvasTexture {
  return canvasTexture(bag, 128, 160, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.post;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.postDeep;
    ctx.fillRect(0, 0, w, 22);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '700 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('POST', w / 2, 48);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(22, 78, w - 44, 16);
    ctx.fillStyle = PALETTE.brass;
    ctx.fillRect(w / 2 - 6, 108, 12, 18);
    paintFiber(ctx, w, h, 15, 0.04);
  });
}

export function stripeTexture(bag: TextureBag, a: string, b: string): THREE.CanvasTexture {
  return canvasTexture(bag, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = b;
    ctx.fillRect(0, h / 2 - 8, w, 16);
    paintFiber(ctx, w, h, 33, 0.04);
  });
}
