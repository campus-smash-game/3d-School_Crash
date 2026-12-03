import * as THREE from 'three';
import {barkTexture, canopyTexture} from './treeAppearance';

// A shared distant sky lights glossy surfaces without rendering a second camera.
export function outdoorSky() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#5686b3');
  sky.addColorStop(.32, '#97bddd');
  sky.addColorStop(.5, '#d6e0df');
  sky.addColorStop(.54, '#91968a');
  sky.addColorStop(1, '#697264');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Render-space sun direction after the world's Z reflection.
  const u = .5 + Math.atan2(-30, -35) / (2 * Math.PI);
  const v = .5 - Math.atan2(82, Math.hypot(35, 30)) / Math.PI;
  const x = u * canvas.width, y = v * canvas.height;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 24);
  glow.addColorStop(0, 'rgba(255,251,231,.93)');
  glow.addColorStop(.12, 'rgba(255,246,220,.55)');
  glow.addColorStop(1, 'rgba(255,246,220,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function surfaceTile(pattern: 'grain' | 'pavers' | 'ground') {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 317;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = seed / 4294967296;
      const row = Math.floor(y / 16);
      const col = (x + (row % 2) * 16) % size;
      const joint = col % 32 === 0 || y % 16 === 0;
      const stone = (row * 17 + Math.floor(col / 32) * 7) % 11;
      let value = 215 + grain * 40;
      if (pattern === 'pavers') value = (joint ? 167 : 231 + stone) + grain * 12;
      if (pattern === 'ground') {
        const angle = 2 * Math.PI / size;
        const tufts = Math.sin(x * angle * 7 + Math.cos(y * angle * 3));
        const patches = Math.cos((x - y) * angle * 2) * Math.sin(y * angle);
        value = 178 + 14 * tufts + 16 * patches + 42 * grain;
      }
      const offset = (y * size + x) * 4;
      pixels.fill(value, offset, offset + 3);
      pixels[offset + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  // Linear scalar multipliers preserve the existing vertex and material hues.
  return texture;
}

export function finishOutdoorSurfaces(world: THREE.Scene) {
  const grain = surfaceTile('grain'), pavers = surfaceTile('pavers'), ground = surfaceTile('ground');
  let leaves: THREE.Texture | undefined;
  let bark: THREE.Texture | undefined;
  world.traverse(object => {
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
    if (object.material.name === 'tree-bark') {
      object.material.map = bark ??= barkTexture();
      return;
    }
    if (object.material.name === 'leaf-canopy') {
      object.material.map = leaves ??= canopyTexture();
      object.material.alphaTest = .32;
      return;
    }
    if (object.userData.role === 'walls' && object.geometry.hasAttribute('uv')) {
      object.material.roughnessMap ??= grain;
      object.material.map ??= grain;
      return;
    }
    const road = object.name === 'campus-road-surface';
    const terrain = object.name === 'campus-terrain';
    if (!road && !terrain && object.name !== 'campus-pedestrian-surface') return;
    const positions = object.geometry.getAttribute('position');
    const uv = new Float32Array(positions.count * 2);
    const repeatMeters = terrain ? 3.2 : road ? .8 : 1.6;
    for (let i = 0; i < positions.count; i++) {
      uv[i * 2] = positions.getX(i) / repeatMeters;
      uv[i * 2 + 1] = positions.getZ(i) / repeatMeters;
    }
    object.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    object.material.map = terrain ? ground : road ? grain : pavers;
  });
}
