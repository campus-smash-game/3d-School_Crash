import * as THREE from 'three';

// Three intersecting cutouts keep a leafy silhouette as the viewer walks around a tree.
export function canopyGeometry() {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3, dx = Math.cos(a), dz = Math.sin(a);
    const base = i * 4;
    positions.push(-dx,-1,-dz, dx,-1,dz, dx,1,dz, -dx,1,-dz);
    // A rounded canopy receives light as a volume. The reverse triangles share
    // its normals so the intersecting sheets do not produce dark vertical seams.
    normals.push(-dx,.35,-dz, dx,.35,dz, dx,1.5,dz, -dx,1.5,-dz);
    uvs.push(0,0, 1,0, 1,1, 0,1);
    indices.push(base,base+1,base+2, base,base+2,base+3);
    indices.push(base+2,base+1,base, base+3,base+2,base);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.normalizeNormals();
  return geometry;
}

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function canopyTexture() {
  const size = 256, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!, random = seededRandom(291);
  // The leaf clusters overlap toward the centre and break into small sprays at the edges.
  const clusters = [];
  for (let i = 0; i < 76; i++) {
    const a = i * 2.39996, r = Math.sqrt((i + random()) / 76);
    const x = 128 + Math.cos(a) * r * 93, y = 119 + Math.sin(a) * r * 89;
    clusters.push({x, y, radius: 10 + random() * 17, light: 128 + random() * 57 + (1-y/230)*33});
  }
  ctx.lineCap = 'round';
  for (const {x,y} of clusters) {
    ctx.strokeStyle = '#745b48';
    ctx.lineWidth = 1 + random()*1.7;
    ctx.beginPath(); ctx.moveTo(128,212);
    ctx.quadraticCurveTo(128+(x-128)*.3, y+37, x,y); ctx.stroke();
  }
  for (const {x,y,radius,light} of clusters.sort((a,b)=>b.y-a.y)) {
    for (let j=0; j<85; j++) {
      const a=random()*Math.PI*2, r=Math.sqrt(random())*radius;
      const dy=Math.sin(a)*r, shade=Math.round(light - dy*.7 + random()*28);
      ctx.fillStyle = `rgb(${shade},${Math.min(255,shade+8)},${Math.round(shade*.87)})`;
      ctx.beginPath();
      ctx.ellipse(x+Math.cos(a)*r,y+dy,1.3+random()*2.6,1+random()*1.7,a,0,Math.PI*2);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function barkTexture() {
  const width = 64, height = 128, data = new Uint8Array(width * height * 4);
  const random = seededRandom(147);
  const grain = Array.from({length: width}, () => 138 + random() * 105);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const drift = 2 * Math.sin(y * Math.PI / 64 + .5 * Math.sin(x * Math.PI / 16));
      const level = grain[(width + x + Math.round(drift)) % width] + random() * 11;
      const i = (y * width + x) * 4;
      data.fill(level, i, i + 3);
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.wrapS = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}
