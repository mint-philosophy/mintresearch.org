import * as T from 'three';
import { hash, elevation, ridgesNear, WATER_LEVEL } from './terrain';

type Point = [number, number, number];
const ink = '#10273d',
  sea = '#207292',
  flash = '#62efe1',
  gold = '#ffad3e',
  pearl = '#fff8dc';
const smooth = T.MathUtils.smoothstep;

// Local +z is forward. The wing's two joints are at the radius and wrist.
// All birds share one draw, with independent bank, upstroke and wrist flex.
function flyers(bird: boolean, count: number) {
  const positions: number[] = [],
    shades: number[] = [],
    hinges: number[] = [];
  const tint = new T.Color();
  const vertex = ([x, y, z]: Point, c: string, wing = false, brightness = 1) => {
    tint.set(c).multiplyScalar(brightness);
    positions.push(x, y, z);
    shades.push(tint.r, tint.g, tint.b);
    hinges.push(wing ? 1 : 0);
  };
  function globe(x: number, y: number, z: number, w: number, h: number, l: number, c: string, n = 8) {
    const sphere = new T.SphereGeometry(1, n, Math.ceil(n * 0.6));
    const p = sphere.attributes.position,
      index = sphere.index!;
    for (let j = 0; j < index.count; j++) {
      const k = index.getX(j);
      vertex([x + w * p.getX(k), y + h * p.getY(k), z + l * p.getZ(k)], c, false, 0.86 + 0.24 * p.getY(k));
    }
    sphere.dispose();
  }
  if (bird) {
    globe(0, 0, 0, 0.116, 0.103, 0.243, sea, 10);
    globe(0, -0.033, 0.014, 0.11, 0.093, 0.22, pearl);
    globe(0, 0.048, 0.168, 0.113, 0.115, 0.123, ink, 10);
    globe(0, 0.004, 0.213, 0.108, 0.076, 0.083, '#ff7952');
    const beak: Point = [0, 0.034, 0.384];
    for (const s of [-1, 1]) {
      globe(s * 0.095, 0.069, 0.217, 0.029, 0.038, 0.036, pearl, 7);
      globe(s * 0.108, 0.072, 0.23, 0.021, 0.029, 0.027, ink, 6);
      globe(s * 0.119, 0.082, 0.247, 0.008, 0.008, 0.008, pearl, 5);
      vertex(beak, gold);
      vertex([s * 0.06, 0.035, 0.269], gold);
      vertex([0, 0.07, 0.258], gold);
      vertex(beak, '#e27533');
      vertex([s * 0.06, 0.035, 0.269], gold);
      vertex([0, 0.002, 0.259], gold);
      vertex([0, 0, -0.135], sea);
      vertex([s * 0.061, 0, -0.135], sea);
      vertex([s * 0.145, 0.043, -0.455], ink);
      vertex([0, 0, -0.135], sea);
      vertex([s * 0.145, 0.043, -0.455], ink);
      vertex([0, 0.025, -0.296], flash);
      // The outer primaries sweep back into a notched tip.
      let front: Point = [s * 0.066, 0.04, 0.115],
        back: Point = [s * 0.061, 0.02, -0.11];
      for (const [span, top, lead, trail, band, tip] of [
        [0.16, 0.053, 0.143, -0.129, sea, flash],
        [0.24, 0.054, 0.134, -0.119, sea, flash],
        [0.309, 0.047, 0.113, -0.098, flash, pearl],
        [0.355, 0.034, 0.09, -0.09, pearl, pearl],
        [0.433, 0.023, 0.059, -0.076, sea, ink],
        [0.496, 0.018, 0.014, -0.084, sea, ink],
        [0.56, 0.015, -0.037, -0.099, ink, ink],
        [0.623, 0.011, -0.092, -0.12, ink, ink],
        [0.689, 0.009, -0.188, -0.188, ink, ink],
      ] as const) {
        const nextFront: Point = [s * span, top, lead],
          nextBack: Point = [s * span, top - 0.016, trail];
        vertex(front, band, true);
        vertex(nextFront, band, true);
        vertex(back, tip, true);
        vertex(back, tip, true);
        vertex(nextFront, band, true);
        vertex(nextBack, tip, true);
        const plume: Point = [
          s * (span + (span > 0.34 ? 0.061 : 0.014)),
          top - 0.042,
          trail - (span > 0.34 ? 0.112 : 0.078),
        ];
        vertex(back, tip, true);
        vertex(nextBack, tip, true);
        vertex(plume, span < 0.34 ? sea : ink, true, 1.35);
        front = nextFront;
        back = nextBack;
      }
    }
  } else {
    globe(0, 0, 0, 0.013, 0.012, 0.076, ink, 5);
    for (const s of [-1, 1]) {
      const rim: Point[] = [
        [0.008, 0, 0.04],
        [0.09, 0, 0.123],
        [0.155, 0, 0.119],
        [0.165, 0, 0.054],
        [0.124, 0, 0.002],
        [0.128, 0, -0.059],
        [0.085, 0, -0.105],
        [0.036, 0, -0.074],
        [0.008, 0, -0.026],
      ];
      const center: Point = [s * 0.008, 0, 0.015];
      for (let i = 1; i < rim.length; i++) {
        const a = rim[i - 1],
          b = rim[i];
        const c: Point = [s * a[0], 0, a[2]],
          d: Point = [s * b[0], 0, b[2]];
        const e: Point = [s * a[0] * 0.79, 0.002, a[2] * 0.81],
          f: Point = [s * b[0] * 0.79, 0.002, b[2] * 0.81];
        vertex(center, ink, true);
        vertex(e, i === 4 ? pearl : '#ffffff', true);
        vertex(f, pearl, true);
        vertex(e, ink, true);
        vertex(f, ink, true);
        vertex(c, ink, true);
        vertex(c, ink, true);
        vertex(d, i === 3 || i === 7 ? pearl : ink, true);
        vertex(f, ink, true);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  geometry.setAttribute('hinge', new T.Float32BufferAttribute(hinges, 1));
  const beat = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('beat', beat);
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, toneMapped: false });
  material.customProgramCacheKey = () => (bird ? 'swallow' : 'butterfly');
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec2 beat; attribute float hinge;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        if (hinge>.5) {
          const float shoulder=${bird ? '.063' : '.008'};
          const float forearm=${bird ? '.244' : '.15'};
          float wing=max(abs(position.x)-shoulder,0.);
          vec2 span=vec2(min(wing,forearm),max(0.,wing-forearm));
          transformed.x=sign(position.x)*(shoulder+dot(span,cos(beat)));
          transformed.y+=dot(span,sin(beat));
          vColor.rgb*=.89+.16*cos(beat.y);
        }`,
      );
  };
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  if (!bird) {
    mesh.setColorAt(0, tint.set('#ffffff'));
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage);
  }
  return {
    mesh,
    beat,
    dispose() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

// The flock loops over the nearest ridge, dipping down the trail on the
// return leg. The low pass follows the surveyed route through the first field.
function circuit(seed: number, p: T.Vector3) {
  const nearby = ridgesNear(seed, p.x, p.z, 70);
  const d = (v: { x: number; z: number }) => Math.hypot(v.x - p.x, v.z - p.z);
  const nearest = nearby.filter((r) => d(r.knoll) < 42).sort((a, b) => d(a.knoll) - d(b.knoll))[0];
  const base = nearest?.knoll ?? p.clone();
  const yaw = nearest ? Math.atan2(nearest.summit.z - base.z, nearest.summit.x - base.x) : 0;
  const dx = Math.cos(yaw),
    dz = Math.sin(yaw);
  const first = nearest?.id === 'survey:0';
  const points = [
    [0, -16, 11],
    [6, -10, 7],
    [10, -3, 6.5],
    [12, 8, 8],
    [20, 16, 11],
    [31, 8, 12],
    [32, -9, 13],
    [17, -19, 11],
    [5, -17, 10],
    [2, -8, 7],
    [0, 0, 2.9],
    [-5, first ? 0.62 : 0, 2.6],
    [-11, first ? 1.9 : 0.4, first ? 2.8 : 6],
    [-20, 4, 10],
    [-18, -12, 12],
    [-10, -18, 12],
  ].map(([u, v, h]) => {
    const x = base.x + dx * u - dz * v,
      z = base.z + dz * u + dx * v;
    const y = Math.max(elevation(seed, x, z), WATER_LEVEL);
    const ground = h < 4 ? y : Math.max(base.y - 1, y * 0.55 + base.y * 0.45);
    return new T.Vector3(x, ground + h, z);
  });
  const path = new T.CatmullRomCurve3(points, true);
  path.arcLengthDivisions = 360;
  return { base, path, duration: path.getLength() / 8.6 };
}

function pollen() {
  const point: number[] = [];
  for (let i = 0; i < 112; i++) point.push(hash(417, i, 0), hash(417, i, 1), hash(417, i, 2));
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(point, 3));
  const t = { value: 0 },
    center = { value: new T.Vector3() };
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { t, center },
    vertexShader: `
      uniform vec3 center;
      uniform float t;
      varying float glow;
      void main(){
        float phase=t*.77+position.y*54.;
        vec3 p=position*vec3(18.,5.,18.)+vec3(t*.21,sin(phase)*.41,cos(phase*.45)*.52);
        vec3 offset=mod(p-center+vec3(9.,1.,9.),vec3(18.,5.,18.))-vec3(9.,1.,9.);
        vec4 v=modelViewMatrix*vec4(center+offset,1.);
        glow=(.38+.32*sin(phase))*(1.-smoothstep(5.,9.,length(offset.xz)))*
          smoothstep(-1.,-.4,offset.y)*(1.-smoothstep(3.,4.,offset.y))*smoothstep(.7,3.,-v.z);
        gl_PointSize=clamp(28./max(1.,-v.z),2.,7.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying float glow;
      void main(){
        float body=1.-smoothstep(.04,.48,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.92,.56,glow*body*body);
      }`,
  });
  const cloud = new T.Points(g, m);
  cloud.frustumCulled = false;
  return {
    cloud,
    t,
    center,
    dispose() {
      g.dispose();
      m.dispose();
    },
  };
}

export interface Bloom {
  x: number;
  y: number;
  z: number;
  phase: number;
  escape: number;
  awayX: number;
  awayZ: number;
}
const silk = ['#ffbf46', '#29e3ff', '#ff8198', '#f7ff8e'].map((c) => new T.Color(c));
export function makeFlight(seed: number) {
  const group = new T.Group();
  const birds = flyers(true, 5),
    insects = flyers(false, 26),
    dust = pollen();
  group.add(birds.mesh, insects.mesh, dust.cloud);
  const dummy = new T.Object3D(),
    tangent = new T.Vector3(),
    next = new T.Vector3();
  let flight: ReturnType<typeof circuit> | undefined;
  let last = 0,
    arriving = -2;
  const wrap = (t: number) => t - Math.floor(t);
  function update(time: number, p: T.Vector3, camera: T.Vector3, patches: Iterable<{ flowers: Bloom[] }>) {
    const dt = Math.max(0, Math.min(0.2, time - last));
    last = time;
    if (!flight || Math.hypot(flight.base.x - p.x, flight.base.z - p.z) > 54) {
      if (flight) arriving = time;
      flight = circuit(seed, p);
    }
    const { path, duration } = flight;
    const visible =
      smooth(time - arriving, 0, 1.2) *
      (1 - smooth(Math.hypot(flight.base.x - p.x, flight.base.z - p.z), 42, 54));
    for (let j = 0; j < birds.mesh.count; j++) {
      const row = Math.ceil(j / 2),
        side = j % 2 ? -1 : 1;
      const u = wrap(0.09 + (time - row * 0.27 - j * 0.06) / duration);
      path.getPointAt(u, dummy.position);
      path.getTangentAt(u, tangent);
      path.getTangentAt(wrap(u + 0.016), next);
      const bank = Math.atan2(next.x * tangent.z - next.z * tangent.x, next.dot(tangent));
      const phase = time * (17.8 + j * 0.68) + j * 1.77 + 0.84;
      const energy = 0.1 + 0.9 * smooth(Math.sin(time * 1.6 - j * 0.42 + 2.3) + tangent.y * 1.2, -0.2, 0.84);
      const lane = side * row * (1.14 + 0.14 * Math.sin(time + j));
      dummy.position.x += lane * tangent.z;
      dummy.position.z -= lane * tangent.x;
      dummy.position.y += row * 0.32 + 0.071 * energy * Math.cos(phase) + Math.sin(time * 1.4 + j) * 0.26;
      dummy.position.y = Math.max(
        dummy.position.y,
        elevation(seed, dummy.position.x, dummy.position.z) + 1.1,
        WATER_LEVEL + 1.3,
      );
      dummy.rotation.set(-Math.asin(tangent.y), Math.atan2(tangent.x, tangent.z), -bank * 1.43, 'YXZ');
      dummy.scale.setScalar(
        visible *
          (j === 0 ? 1.13 : 0.96) *
          (1 - smooth(dummy.position.distanceTo(p), 42, 64)) *
          smooth(dummy.position.distanceTo(camera), 0.9, 2.7),
      );
      dummy.updateMatrix();
      birds.mesh.setMatrixAt(j, dummy.matrix);
      birds.beat.setXY(j, 0.18 + 0.79 * energy * Math.sin(phase), -0.12 + energy * Math.sin(phase - 0.82));
    }
    birds.mesh.instanceMatrix.needsUpdate = birds.beat.needsUpdate = true;
    let count = 0;
    for (const { flowers } of patches)
      for (const f of flowers) {
        const dx = f.x - p.x,
          dz = f.z - p.z;
        const d = dx * dx + dz * dz;
        if (d > 17 ** 2 || count >= insects.mesh.instanceMatrix.count) {
          f.escape = 0;
          continue;
        }
        const distance = Math.sqrt(d);
        const chase = (1 - smooth(distance, 0.95, 2.45)) * (1 - smooth(Math.abs(f.y - p.y), 1.35, 3));
        // Choose a direction at takeoff, so crossing the blossom does not
        // teleport the butterfly back through the player.
        if (chase > 0 && f.escape < 0.04) {
          f.awayX = distance < 0.1 ? Math.cos(f.phase) : dx / distance;
          f.awayZ = distance < 0.1 ? Math.sin(f.phase) : dz / distance;
        }
        f.escape += (chase - f.escape) * (1 - Math.exp(-dt * (chase > f.escape ? 7 : 1.2)));
        const turnAt = time * 1.84 + f.phase;
        const lift = 0.5 + 0.5 * Math.sin(turnAt * 1.34);
        const away = 1.86 * f.escape;
        dummy.position.set(
          f.x + 0.49 * Math.sin(turnAt) + f.awayX * away,
          f.y + 0.11 + 0.49 * lift + 0.079 * Math.cos(turnAt * 4.8) + f.escape * 0.91,
          f.z + 0.34 * Math.cos(turnAt * 1.51) + f.awayZ * away,
        );
        dummy.rotation.set(
          0.32 * Math.cos(turnAt),
          turnAt + 0.32 * Math.sin(turnAt * 2),
          0.45 * Math.sin(turnAt * 0.72),
          'YXZ',
        );
        dummy.scale.setScalar(
          (0.69 + 0.21 * lift) *
            (1 - smooth(distance, 12, 17)) *
            smooth(dummy.position.distanceTo(camera), 0.65, 1.6),
        );
        dummy.updateMatrix();
        insects.mesh.setMatrixAt(count, dummy.matrix);
        insects.mesh.setColorAt(count, silk[Math.floor(f.phase) % silk.length]);
        const flap = 0.55 + Math.sin(time * (31 + f.phase * 0.42) + f.phase) * 0.83;
        insects.beat.setXY(count, flap, flap * 0.91);
        count++;
      }
    insects.mesh.count = count;
    insects.mesh.instanceMatrix.needsUpdate = insects.beat.needsUpdate = true;
    if (insects.mesh.instanceColor) insects.mesh.instanceColor.needsUpdate = true;
    dust.t.value = time;
    dust.center.value.copy(p);
  }
  return {
    group,
    update,
    dispose() {
      group.removeFromParent();
      birds.dispose();
      insects.dispose();
      dust.dispose();
    },
  };
}
