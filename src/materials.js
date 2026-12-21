import * as THREE from 'three';
import { finishCanvas } from './finishes.js';

// Small, deterministic textures keep the scene self-contained for the offline build.
function surfaceCanvas(kind) {
  if (['floor', 'plaster', 'weave'].includes(kind)) return finishCanvas(kind);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const colors = {
    oak: '#ba906d',
    tile: '#d4ddda',
    paving: '#c8c5b9',
    grass: '#a8bc92',
    roof: '#708378',
  };
  ctx.fillStyle = colors[kind];
  ctx.fillRect(0, 0, 256, 256);

  if (kind === 'oak') {
    const rows = 6;
    for (let row = 0; row < rows; row++) {
      const h = 256 / rows;
      ctx.fillStyle = row % 2 ? 'rgba(76, 48, 25, 0.08)' : 'rgba(255, 239, 205, 0.09)';
      ctx.fillRect(0, row * h + 2, 256, h - 4);
      ctx.strokeStyle = 'rgba(74, 51, 33, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, row * h);
      ctx.lineTo(256, row * h);
      ctx.moveTo(row % 2 ? 85 : 185, row * h);
      ctx.lineTo(row % 2 ? 85 : 185, (row + 1) * h);
      ctx.stroke();
    }
    for (let i = 0; i < 35; i++) {
      const y = (i * 79) % 256;
      ctx.strokeStyle = 'rgba(78, 49, 27, 0.10)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(70, y + 3, 140, y - 3, 256, y + 2);
      ctx.stroke();
    }
  } else if (kind === 'tile' || kind === 'paving' || kind === 'roof') {
    const size = kind === 'roof' ? 64 : 128;
    ctx.strokeStyle = kind === 'roof' ? 'rgba(28, 46, 39, 0.35)' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = kind === 'roof' ? 3 : 5;
    for (let at = 0; at <= 256; at += size) {
      ctx.beginPath();
      ctx.moveTo(at, 0);
      ctx.lineTo(at, 256);
      ctx.moveTo(0, at);
      ctx.lineTo(256, at);
      ctx.stroke();
    }
  }

  // A fixed sequence gives subtle surface variation without random changes on reload.
  let seed = 13579;
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const count = kind === 'grass' ? 2100 : 650;
  for (let i = 0; i < count; i++) {
    const x = random() * 256;
    const y = random() * 256;
    ctx.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(41,48,37,0.07)';
    ctx.fillRect(x, y, kind === 'grass' ? 2 : 1, kind === 'grass' ? 4 : 1);
  }
  return canvas;
}

export function createMaterials(renderer) {
  const textures = new Map();
  const canvases = new Map();

  function mat(color, opts = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...opts });
  }

  function surface(kind, repeatX = 1, repeatY = 1) {
    const key = `${kind}:${repeatX}:${repeatY}`;
    if (!textures.has(key)) {
      if (!canvases.has(kind)) canvases.set(kind, surfaceCanvas(kind));
      const texture = new THREE.CanvasTexture(canvases.get(kind));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      textures.set(key, texture);
    }
    return textures.get(key);
  }

  return { mat, surface };
}
