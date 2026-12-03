import * as T from 'three';
import { biome, CHUNK_SIZE, elevation, hash, ridgesNear, STARTER_SITES, WATER_LEVEL } from './terrain';
import type { HighGround } from './terrain';

const meadow = new T.Color('#96ad71'),
  moss = new T.Color('#5f936e'),
  shore = new T.Color('#c7b48c');
const stone = new T.Color('#927e70'),
  dry = new T.Color('#c8ad73'),
  track = new T.Color('#d6bc89');
const colors = Object.fromEntries(
  Object.entries({
    station: '#9fab77',
    delta: '#719e7b',
    exchange: '#b29e73',
    compute: '#8da191',
    canopy: '#76a36f',
    uplands: '#9da483',
  }).map(([name, color]) => [name, new T.Color(color)])
);
const twig = new T.CylinderGeometry(0.3, 0.43, 1, 6),
  rock = new T.IcosahedronGeometry(1, 0);
const crown = new T.IcosahedronGeometry(1, 0),
  upperCrown = new T.DodecahedronGeometry(1, 0);
const blade = new T.ConeGeometry(1, 1, 4),
  cup = new T.IcosahedronGeometry(1, 0);
const flora = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
const earth = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
const sightline = { value: new T.Vector3() };
flora.onBeforeCompile = (shader) => {
  shader.uniforms.clearPlayer = sightline;
  shader.vertexShader =
    'varying vec3 frWorldPoint;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nfrWorldPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;'
    );
  shader.fragmentShader =
    'uniform vec3 clearPlayer; varying vec3 frWorldPoint;\n' +
    shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `
    #include <clipping_planes_fragment>
    vec3 v=clearPlayer-cameraPosition; float f=dot(frWorldPoint-cameraPosition,v)/dot(v,v);
    float gap=length(frWorldPoint-(cameraPosition+v*f));
    if(f>0. && f<.97){float visibility=smoothstep(mix(2.4,.74,f),mix(3.45,1.2,f),gap);
      if(visibility<fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.56984))))discard;}`
    );
};
export function clearViewAt(x: number, y: number, z: number) {
  sightline.value.set(x, y, z);
}
const dummy = new T.Object3D();
type Plant = [
  T.BufferGeometry,
  T.ColorRepresentation,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number?,
];
function pathDistance(x: number, z: number) {
  return Math.min(
    ...STARTER_SITES.map((site) => {
      const f = Math.max(0, Math.min(1, (x * site.x + z * site.z) / (site.x * site.x + site.z * site.z)));
      return Math.hypot(x - site.x * f - Math.sin(f * 6) * 1.3, z - site.z * f);
    })
  );
}
function clearAround(x: number, z: number) {
  return (
    Math.hypot(x, z) < 5 ||
    STARTER_SITES.some((s) => Math.hypot(s.x - x, s.z - z) < 5.5) ||
    pathDistance(x, z) < 1.15
  );
}
// A scuffed footpath follows the real saddle. Its middle disappears first as water rises.
function ridgePathDistance(x: number, z: number, ridges: readonly HighGround[]) {
  let nearest = Infinity;
  for (const { knoll, summit } of ridges) {
    const dx = summit.x - knoll.x,
      dz = summit.z - knoll.z,
      length = Math.hypot(dx, dz);
    const u = Math.min(1, Math.max(0, ((x - knoll.x) * dx + (z - knoll.z) * dz) / (length * length)));
    const bend = Math.sin(2 * Math.PI * u) * 0.88;
    const offset = Math.hypot(
      x - (knoll.x + dx * u - (dz / length) * bend),
      z - (knoll.z + dz * u + (dx / length) * bend)
    );
    nearest = Math.min(nearest, offset);
  }
  return nearest;
}
export function terrainChunk(seed: number, cx: number, cz: number) {
  const group = new T.Group(),
    startX = cx * CHUNK_SIZE,
    startZ = cz * CHUNK_SIZE,
    grid = 16,
    spacing = CHUNK_SIZE / grid;
  const ridges = ridgesNear(seed, startX + CHUNK_SIZE * 0.5, startZ + CHUNK_SIZE * 0.5, CHUNK_SIZE * 1.12);
  const positions: number[] = [],
    shades: number[] = [],
    indices: number[] = [];
  for (let iz = 0; iz <= grid; iz++)
    for (let ix = 0; ix <= grid; ix++) {
      const x = startX + ix * spacing,
        z = startZ + iz * spacing,
        y = elevation(seed, x, z);
      positions.push(x, y, z);
      const grit = hash(seed + 71, cx * grid + ix, cz * grid + iz);
      const broad = (Math.sin(x * 0.27 + Math.cos(z * 0.18)) * Math.cos(z * 0.25) + 1) * 0.5;
      const slope = Math.max(
        Math.abs(elevation(seed, x + 0.7, z) - y),
        Math.abs(elevation(seed, x, z + 0.7) - y)
      );
      const c = colors[biome(seed, x, z)].clone().lerp(broad > 0.5 ? meadow : moss, 0.2 + broad * 0.12);
      if (slope > 0.32) c.lerp(stone, Math.min(0.88, (slope - 0.32) * 1.6));
      if (y < WATER_LEVEL + 1) c.lerp(shore, Math.min(0.9, Math.max(0, 1 - (y - WATER_LEVEL) * 0.75)));
      if (y > 4) c.lerp(dry, Math.min(0.55, (y - 4) * 0.1));
      const trodden = Math.max(1 - pathDistance(x, z) / 1.25, 1 - ridgePathDistance(x, z, ridges) / 1.45);
      c.lerp(track, Math.max(0, trodden) * 0.67).multiplyScalar(0.93 + grit * 0.12);
      shades.push(c.r, c.g, c.b);
      if (ix < grid && iz < grid) {
        const a = iz * (grid + 1) + ix,
          b = a + 1,
          c = a + grid + 1,
          d = c + 1;
        if ((ix + iz) % 2) indices.push(a, c, b, b, c, d);
        else indices.push(a, c, d, a, d, b);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const ground = new T.Mesh(geo, earth);
  ground.receiveShadow = true;
  group.add(ground);
  const plants: Plant[] = [];
  for (let n = 0; n < 224; n++) {
    const a = cx * 151 + n,
      b = cz * 151,
      roll = (k: number) => hash(seed + k * 193, a, b);
    const x = startX + roll(1) * CHUNK_SIZE,
      z = startZ + roll(2) * CHUNK_SIZE,
      y = elevation(seed, x, z);
    const land = biome(seed, x, z),
      v = roll(3),
      yaw = roll(4) * Math.PI * 2,
      size = 0.65 + roll(5) * 0.8;
    if (clearAround(x, z) || y < WATER_LEVEL - 0.3) continue;
    const pass = ridgePathDistance(x, z, ridges);
    // Keep sightlines open from the trophy to the high beacon; sedges can still fringe the path.
    if (pass < (n < 28 ? 3.5 : 0.64)) continue;
    if (
      n < 14 &&
      v < (land === 'canopy' ? 0.9 : land === 'delta' ? 0.46 : land === 'station' ? 0.17 : 0.36) &&
      y > WATER_LEVEL + 0.6
    ) {
      const h = (2.6 + roll(9) * 3.1) * size;
      plants.push([twig, '#755d46', x, y + h * 0.31, z, 0.48 * size, h * 0.64, 0.48 * size, yaw, 0.075]);
      const greens =
        land === 'exchange'
          ? ['#8b9356', '#acac60', '#c5ad69']
          : land === 'delta'
            ? ['#476e59', '#65865e', '#8eab76']
            : ['#497c63', '#64956c', '#92ae72'];
      plants.push(
        [crown, greens[0], x, y + h * 0.62, z, h * 0.29, h * 0.23, h * 0.31, yaw],
        [
          upperCrown,
          greens[1],
          x - 0.18 * size,
          y + h * 0.79,
          z + 0.13 * size,
          h * 0.27,
          h * 0.25,
          h * 0.25,
          yaw + 0.4,
        ],
        [crown, greens[2], x + 0.31 * size, y + h * 0.9, z + 0.1 * size, h * 0.18, h * 0.17, h * 0.2, yaw + 1]
      );
      if (v < 0.21) {
        plants.push(
          [twig, '#856c4c', x + 0.35 * size, y + h * 0.52, z, 0.24 * size, h * 0.36, 0.24 * size, yaw, -0.39],
          [crown, greens[1], x + 0.74 * size, y + h * 0.66, z, h * 0.18, h * 0.16, h * 0.17, yaw]
        );
      }
    } else if (n < 28 && v < 0.67) {
      plants.push([
        rock,
        v < 0.35 ? '#718980' : '#9c9b80',
        x,
        y + 0.1 * size,
        z,
        0.45 * size,
        0.28 * size,
        0.64 * size,
        yaw,
      ]);
    } else if (y < WATER_LEVEL + 1.25 || (land === 'delta' && v < 0.52)) {
      for (let k = 0; k < 4; k++) {
        const ox = (roll(10 + k) - 0.5) * 0.52,
          oz = (roll(18 + k) - 0.5) * 0.44,
          h = (0.4 + roll(20 + k) * 0.8) * size;
        plants.push([
          blade,
          k % 2 ? '#84985a' : '#abb27a',
          x + ox,
          y + h * 0.45,
          z + oz,
          0.065,
          h,
          0.06,
          yaw + k,
          0.15,
        ]);
        if (k === 0)
          plants.push([
            twig,
            '#966e45',
            x + ox + 0.04,
            y + h * 0.9,
            z + oz,
            0.115,
            h * 0.26,
            0.115,
            yaw,
            0.15,
          ]);
      }
    } else if (v < 0.61) {
      for (let k = 0; k < 3; k++)
        plants.push([
          blade,
          k === 0 ? '#8c9e57' : '#b5b875',
          x + 0.13 * k,
          y + 0.13 * size,
          z - 0.09 * k,
          0.07,
          0.33 * size,
          0.08,
          yaw + 0.6 * k,
          0.32,
        ]);
      if (v < 0.23)
        for (let k = 0; k < 3; k++)
          plants.push([
            cup,
            v < 0.1 ? '#db9b9b' : '#f6db82',
            x + 0.14 * k,
            y + (0.28 + 0.07 * k) * size,
            z - 0.1 * k,
            0.08,
            0.055,
            0.08,
            yaw,
          ]);
    }
  }
  const batches = new Map<T.BufferGeometry, Plant[]>();
  for (const plant of plants) {
    const list = batches.get(plant[0]) || [];
    list.push(plant);
    batches.set(plant[0], list);
  }
  for (const [shape, list] of batches) {
    const mesh = new T.InstancedMesh(shape, flora, list.length);
    list.forEach(([, color, x, y, z, sx, sy, sz, ry, rz = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, ry, rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    mesh.castShadow = shape !== blade && shape !== cup;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  group.userData.dispose = () => {
    geo.dispose();
    for (const obj of group.children) if (obj instanceof T.InstancedMesh) obj.dispose();
  };
  return group;
}

export function makeWater() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec2 wp; varying float depth;void main(){vec4 p=modelMatrix*vec4(position,1.0);wp=p.xz;vec4 mv=viewMatrix*p;depth=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `varying vec2 wp;varying float depth;uniform float clock;
    float rnd(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1)),f.x),f.y);}
    void main(){float t=clock;float flow=noise(wp*.38+vec2(0.,-t*.08));float ripple=sin(wp.y*8.2+wp.x*1.5+t*1.8+flow*7.);
      float glint=smoothstep(.89,.99,ripple)*smoothstep(.50,.72,noise(wp*vec2(2.1,.85)+vec2(0.,-t*.16)));
      vec3 tone=mix(vec3(.16,.42,.46),vec3(.48,.72,.65),flow);tone=mix(tone,vec3(.90,.88,.71),glint*.68);tone=mix(tone,vec3(.72,.80,.74),smoothstep(28.,100.,depth)*.6);gl_FragColor=vec4(tone,.86);}`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(240, 240), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = WATER_LEVEL + 0.015;
  mesh.renderOrder = 1;
  return { mesh, material };
}
