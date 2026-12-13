import * as T from 'three';
import { CHUNK_SIZE, TERRAIN_STEPS, WATER_LEVEL, elevation, hash } from './terrain';

const water = WATER_LEVEL + 0.015;
const smooth = T.MathUtils.smoothstep,
  turn = Math.PI * 2;
type Flood = (x: number, z: number) => number;
export interface MarshSite {
  x: number;
  z: number;
  depth: number;
  side: number;
  phase: number;
  bird: 'heron' | 'mallard' | 'wood';
  takeoff: number;
  landing: number;
  urgent: boolean;
}

// Survey the actual rendered riverbed. Herons like ankle-deep shelves.
// The whole swimming circuit, including a turn at each end, must fit in water.
export function marshSites(seed: number, cx: number, cz: number, terrain: T.BufferGeometry) {
  const g = terrain.attributes.position,
    n = TERRAIN_STEPS,
    stride = n + 1;
  const sites: MarshSite[] = [];
  const first = cx === 0 && (cz === 0 || cz === -1);
  const at = (i: number, j: number) => g.getY(i + j * stride);
  const local = hash(seed + 499, cx, cz);
  if (!first && local < 0.22) return sites;
  for (const heron of [true, false]) {
    let best = -1,
      chosen: MarshSite | undefined;
    for (let j = 2; j < n - 1; j++)
      for (let i = 1; i < n; i++) {
        const depth = water - at(i, j);
        if (depth < 0.24) continue;
        let x = g.getX(i + j * stride);
        const z = g.getZ(i + j * stride);
        const side = at(i - 1, j) > at(i + 1, j) ? 1 : -1;
        if (heron) {
          const outer = water - at(i - side, j);
          if (outer > 0.24 || water - at(i + side, j) < 0.24) continue;
          x -= ((side * (depth - 0.24)) / (depth - outer)) * (CHUNK_SIZE / n);
          const h = elevation(seed, x, z);
          if (h > water - 0.08 || h < water - 0.51) continue;
        } else {
          let room = true;
          for (let row = j - 2; room && row <= j + 2; row++)
            for (let k = i - 1; k <= i + 1; k++) if (at(k, row) > water - 0.13) room = false;
          if (!room || sites.some((s) => Math.hypot(x - s.x, z - s.z) < 4.5)) continue;
        }
        const preferred = cz === 0 ? (heron ? 4 : 10) : heron ? -17 : -23;
        const score = hash(seed + 19, cx * n + i, cz * n + j) - (first ? Math.abs(z - preferred) * 0.19 : 0);
        if (score <= best) continue;
        best = score;
        chosen = {
          x,
          z,
          depth: heron ? 0.24 : depth,
          side,
          phase: turn * hash(seed + 1331, cx * n + i, cz * n + j),
          bird: heron ? 'heron' : first ? (cz === 0 ? 'wood' : 'mallard') : local < 0.61 ? 'wood' : 'mallard',
          takeoff: -1,
          landing: -1,
          urgent: false,
        };
      }
    if (chosen) sites.push(chosen);
  }
  return sites;
}

const ink = 0x192536,
  cream = 0xffefd2,
  white = 0xfffbee,
  blue = 0x8297b2,
  slate = 0x506481,
  gray = 0xbbcada,
  rust = 0xc57c48,
  amber = 0xffba44,
  dark = 0x1e2630;
const up = new T.Vector3(0, 1, 0);

// Reuse one sphere batch for bodies and joints and another for all tapered
// feathers and bills. Continuous necks and ripples add two more draws in total.
export function makeMarsh(seed: number) {
  const group = new T.Group();
  const material = new T.MeshLambertMaterial();
  const foam = new T.MeshBasicMaterial({
    color: 0xe0ffeb,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const round = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), material, 1024);
  const points = new T.InstancedMesh(new T.ConeGeometry(1, 1, 8), material, 512);
  const ripples = new T.InstancedMesh(new T.RingGeometry(0.956, 1, 32).rotateX(-Math.PI / 2), foam, 40);
  const batches = [round, points, ripples];
  for (const batch of batches) {
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.frustumCulled = false;
    group.add(batch);
  }
  const part = new T.Object3D(),
    root = new T.Object3D(),
    axis = new T.Vector3(),
    paint = new T.Color();
  const matrix = new T.Matrix4();
  function pose(x: number, y: number, z: number, yaw: number, size: number, pitch = 0) {
    root.position.set(x, y, z);
    root.rotation.set(pitch, yaw, 0, 'YXZ');
    root.scale.setScalar(size);
    root.updateMatrix();
  }
  function add(batch: T.InstancedMesh, color: number) {
    part.updateMatrix();
    batch.setMatrixAt(batch.count, matrix.multiplyMatrices(root.matrix, part.matrix));
    batch.setColorAt(batch.count++, paint.set(color));
  }
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    color: number,
    pitch = 0,
    roll = 0,
  ) {
    part.position.set(x, y, z);
    part.scale.set(w, h, l);
    part.rotation.set(pitch, 0, roll);
    add(round, color);
  }
  function span(
    x: number,
    y: number,
    z: number,
    ex: number,
    ey: number,
    ez: number,
    r: number,
    c: number,
    point = false,
  ) {
    axis.set(ex - x, ey - y, ez - z);
    part.position.set((x + ex) * 0.5, (y + ey) * 0.5, (z + ez) * 0.5);
    part.scale.set(r, axis.length() * (point ? 1 : 0.69), r);
    part.quaternion.setFromUnitVectors(up, axis.normalize());
    add(point ? points : round, c);
  }
  function ring(x: number, z: number, size: number, stretch = 1, yaw = 0) {
    part.position.set(x, water + 0.017, z);
    part.rotation.set(0, yaw, 0);
    part.scale.set(size, 1, size * stretch);
    part.updateMatrix();
    ripples.setMatrixAt(ripples.count++, part.matrix);
  }
  function eye(s: number, y: number, z: number, scale: number, tint: number, blink: number) {
    const x = s * 0.132 * scale;
    oval(x, y, z, 0.044 * scale, 0.052 * scale * blink, 0.053 * scale, tint);
    oval(
      x + s * 0.023 * scale,
      y,
      z + 0.011 * scale,
      0.032 * scale,
      0.042 * scale * blink,
      0.037 * scale,
      ink,
    );
    if (blink > 0.5)
      oval(
        x + s * 0.05 * scale,
        y + 0.014 * scale,
        z + 0.024 * scale,
        0.012 * scale,
        0.012 * scale,
        0.012 * scale,
        white,
      );
  }
  function wing(
    s: number,
    lift: number,
    angle: number,
    scale: number,
    y: number,
    front: number,
    tone: number,
  ) {
    const reach = scale * lift;
    const elbow = s * (0.14 * scale + reach * 0.53 * Math.cos(angle));
    const top = y + reach * 0.53 * Math.sin(angle);
    const outer = angle - 0.32 * Math.sin(angle + 0.68);
    span(s * 0.12 * scale, y, front, elbow, top, front + 0.06, scale * 0.113, tone);
    for (let j = 0; j < 9; j++) {
      const t = j / 8;
      const ex = elbow + s * (0.78 - 0.53 * t) * reach * Math.cos(outer);
      const ey = top + (0.78 - 0.53 * t) * reach * Math.sin(outer);
      span(
        elbow * (1 - t * 0.7),
        top - (top - y) * t * 0.7,
        front + 0.05 - t * 0.32 * scale,
        ex,
        ey,
        front - (0.12 + t * 0.53) * scale,
        scale * (0.086 - 0.026 * t),
        j < 4 ? ink : slate,
        true,
      );
      span(
        elbow * (1 - t * 0.65),
        top - (top - y) * t * 0.65,
        front + 0.076 - t * 0.24 * scale,
        (ex + elbow) * 0.46,
        (ey + top) * 0.5 + 0.035,
        front - (0.09 + t * 0.35) * scale,
        scale * 0.093,
        j < 5 ? tone : blue,
        true,
      );
    }
  }
  const curve = new T.CatmullRomCurve3(Array.from({ length: 5 }, () => new T.Vector3()));
  const neck = new T.Vector3(),
    point = new T.Vector3(),
    normal = new T.Vector3();
  const rings = 22,
    sides = 12,
    limit = 9;
  const skin = new T.BufferGeometry(),
    indices: number[] = [];
  const knit = () =>
    new T.BufferAttribute(new Float32Array((rings + 1) * sides * limit * 3), 3).setUsage(T.DynamicDrawUsage);
  const positions = knit(),
    normals = knit();
  skin.setAttribute('position', positions);
  skin.setAttribute('normal', normals);
  for (let i = 0; i < limit; i++)
    for (let k = 0; k < rings; k++)
      for (let j = 0; j < sides; j++) {
        const row = (i * (rings + 1) + k) * sides;
        const a = row + j,
          b = row + ((j + 1) % sides);
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
  skin.setIndex(indices);
  const necks = new T.Mesh(skin, new T.MeshLambertMaterial({ color: cream }));
  necks.frustumCulled = false;
  group.add(necks);
  let count = 0;
  function bendNeck() {
    for (let k = 0; k <= rings; k++) {
      const t = k / rings,
        r = 0.137 - 0.048 * t;
      curve.getPoint(t, neck);
      curve.getTangent(t, axis);
      for (let j = 0; j < sides; j++) {
        const a = (j * turn) / sides,
          b = Math.sin(a);
        normal.set(Math.cos(a), -b * axis.z, b * axis.y);
        point.copy(neck).addScaledVector(normal, r).applyMatrix4(root.matrix);
        normal.transformDirection(root.matrix);
        const i = (count * (rings + 1) + k) * sides + j;
        positions.setXYZ(i, point.x, point.y, point.z);
        normals.setXYZ(i, normal.x, normal.y, normal.z);
      }
    }
    count++;
  }
  function heron(clock: number, air: number, phase: number, at: MarshSite, angle: number) {
    const cycle = (clock + phase) % 6.8;
    const dip = (smooth(cycle, 3.68, 4.08) - smooth(cycle, 4.19, 4.83)) * (1 - air);
    const flex = Math.sin(clock * 1.6 + phase) * (1 - dip) * (1 - air);
    const blink = Math.abs(Math.sin(clock * 1.32 + phase)) < 0.065 ? 0.12 : 1;
    // The neck bends into a tighter S as the bird tucks its head in flight.
    const hy = 1.66 - 1.27 * dip - 0.53 * air + flex * 0.054;
    const hz = 0.42 + 0.47 * dip + 0.31 * air;
    const body = 0.82 - dip * 0.15;
    const c = curve.points;
    c[0].set(0, body, 0.25);
    c[1].set(0, body + 0.21 - 0.3 * dip, 0.402 + 0.074 * air);
    c[2].set(0, 1.24 - 0.5 * dip - 0.19 * air, 0.18 + 0.46 * dip + 0.11 * air);
    c[3].set(0, hy - 0.13 + 0.22 * dip, 0.24 + 0.51 * dip + 0.25 * air);
    c[4].set(0, hy, hz);
    bendNeck();
    oval(0, body, 0, 0.252, 0.253, 0.493, gray, -0.1 + 0.38 * dip);
    oval(0, body - 0.06, 0.172, 0.212, 0.205, 0.315, cream);
    oval(0, hy, hz, 0.159, 0.156, 0.222, cream);
    oval(0, hy + 0.086, hz - 0.02, 0.155, 0.088, 0.198, ink);
    oval(0, hy + 0.116, hz + 0.059, 0.093, 0.069, 0.131, white);
    const pitch = 0.115 + 1.03 * dip + 0.09 * flex;
    const tipY = hy - 0.018 - 0.62 * Math.sin(pitch),
      tipZ = hz + 0.111 + 0.62 * Math.cos(pitch);
    span(0, hy, hz + 0.137, 0, tipY, tipZ, 0.066, amber, true);
    span(0, hy - 0.038, hz + 0.113, 0, tipY - 0.019, tipZ, 0.051, 0xdb7926, true);
    for (const s of [-1, 1]) {
      eye(s, hy + 0.027, hz + 0.115, 0.97, amber, blink);
      span(s * 0.106, hy + 0.112, hz + 0.063, s * 0.119, hy + 0.071, hz - 0.231, 0.049, ink, true);
      for (let i = 0; i < 2; i++)
        span(
          s * 0.078,
          hy + 0.106,
          hz - 0.116,
          s * (0.103 + i * 0.021),
          hy + 0.025 - i * 0.085,
          hz - 0.43 - i * 0.054,
          0.027,
          ink,
          true,
        );
      const k = body - 0.42 + air * 0.32;
      span(s * 0.082, body, 0, s * 0.089, k, -0.065 - 0.42 * air, 0.026, 0x665f50);
      span(
        s * 0.089,
        k,
        -0.065 - 0.42 * air,
        s * 0.094,
        -0.29 + 0.995 * air,
        0.066 - 1.11 * air,
        0.023,
        0x675f50,
      );
      oval(s * 0.089, k, -0.065 - 0.42 * air, 0.033, 0.035, 0.033, dark);
      for (let i = 0; i < 4; i++) {
        span(
          s * (0.06 + i * 0.028),
          body + 0.06,
          0.34 - i * 0.044,
          s * (0.09 + i * 0.026),
          body - 0.244 - i * 0.024,
          0.32 - i * 0.055,
          0.042,
          i === 2 ? slate : cream,
          true,
        );
      }
      oval(s * 0.184, body + 0.035, -0.067, 0.136, 0.205, 0.44, blue, -0.27 + 0.36 * dip);
      oval(s * 0.27, body + 0.096, 0.13, 0.057, 0.094, 0.132, rust, -0.32);
      for (let i = 0; i < 5; i++)
        span(
          s * 0.293,
          body + 0.118 - i * 0.05,
          0.055 - i * 0.03,
          s * 0.182,
          body - 0.077 - i * 0.039,
          -0.55 + i * 0.057,
          0.057,
          i < 2 ? blue : slate,
        );
      if (air > 0.05) wing(s, air, 0.18 + 0.79 * Math.sin(clock * 10.8 + phase), 1, body + 0.09, 0.16, gray);
    }
    if (air < 0.01) {
      if (cycle > 4.1 && cycle < 5.18) {
        oval(0, tipY + 0.01, tipZ - 0.074, 0.045, 0.047, 0.157, 0xb3d9d7, 0.72);
        for (const s of [-1, 1])
          span(
            0,
            tipY + 0.083,
            tipZ - 0.163,
            0,
            tipY + 0.14 + s * 0.046,
            tipZ - 0.219 + s * 0.041,
            0.032,
            slate,
            true,
          );
        for (const s of [-1, 1]) oval(s * 0.034, tipY - 0.044, tipZ + 0.008, 0.013, 0.013, 0.013, ink);
      }
      if (cycle > 4.05 && cycle < 5.48) {
        const r = 0.05 + (cycle - 4.05) * 0.54;
        ring(at.x + Math.sin(angle) * 1.26, at.z + Math.cos(angle) * 1.26, r);
      }
    }
  }
  function duck(clock: number, air: number, phase: number, wood: boolean, female: boolean) {
    const bob = 0.026 * Math.sin(clock * 2.67 + phase);
    const y = 0.147 + bob;
    const h = y + 0.336 + air * 0.025;
    const z = 0.23 + air * 0.125;
    const chest = female ? 0xab7044 : wood ? 0x914732 : 0x913a1f;
    const head = female ? 0xc68d54 : wood ? 0x13594b : 0x08704d;
    const blink = Math.sin(clock * 1.47 + phase) > 0.993 ? 0.18 : 1;
    oval(0, y, -0.055, 0.238, 0.211, 0.447, female ? 0xd5a466 : wood ? 0xeec480 : 0xcaccca);
    oval(0, y + 0.039, 0.156, 0.218, 0.215, 0.235, chest);
    oval(0, h - 0.116, z - 0.014, 0.164, 0.06, 0.166, female ? chest : cream);
    oval(0, h, z, 0.161, 0.172, 0.176, head);
    oval(0, h - 0.03, z + 0.194, 0.095, 0.038, 0.157, female || wood ? 0xe88138 : amber, 0.084);
    oval(0, h - 0.035, z + 0.333, 0.037, 0.019, 0.021, dark);
    span(0, y, -0.32, 0, y + 0.185, -0.599, 0.13, ink, true);
    for (const s of [-1, 1]) {
      const side = s * 0.185;
      oval(
        side,
        y + 0.026,
        -0.087,
        0.089,
        0.148,
        0.309,
        female ? 0xae7850 : wood ? 0x33384b : 0x9fa6aa,
        -0.14,
      );
      oval(s * 0.247, y + 0.036, -0.158, 0.032, 0.069, 0.176, white, -0.15);
      oval(s * 0.26, y + 0.042, -0.158, 0.027, 0.044, 0.161, 0x3947b6, -0.15);
      eye(s, h + 0.033, z + 0.059, 0.97, wood && !female ? 0xff532a : white, blink);
      if (wood || female) {
        if (wood && !female) span(s * 0.098, h + 0.1, z, s * 0.091, h - 0.007, z - 0.28, 0.092, head, true);
        span(s * 0.135, h + 0.086, z + 0.057, s * 0.137, h + 0.032, z - 0.172, 0.016, female ? chest : cream);
        span(s * 0.134, h - 0.045, z + 0.055, s * 0.134, h - 0.094, z - 0.128, 0.022, cream);
        for (let i = 0; i < 4; i++)
          oval(s * (0.135 + i * 0.02), y + 0.16 - i * 0.037, 0.303 - i * 0.023, 0.015, 0.023, 0.017, cream);
      }
      if (air > 0.045)
        wing(s, air, 0.26 + 0.8 * Math.sin(clock * 20 + phase), 0.68, y + 0.08, 0.055, wood ? ink : slate);
    }
  }
  function update(
    clock: number,
    player: T.Vector3,
    camera: T.Vector3,
    patches: Iterable<{ sites: MarshSite[] }>,
    flood: Flood,
  ) {
    for (const b of batches) b.count = 0;
    count = 0;
    for (const { sites } of patches)
      for (const site of sites) {
        const { x, z, side, phase, bird } = site;
        const distance = Math.hypot(x - player.x, z - player.z);
        if (distance > 44 || round.count > 790 || points.count > 365 || ripples.count > 32) continue;
        const tall = bird === 'heron';
        if (tall && count >= limit) continue;
        const danger =
          flood(x, z) > water - site.depth - 0.16 ||
          (!tall && (flood(x, z - 1.23) >= water - 0.18 || flood(x, z + 1.23) >= water - 0.18));
        const disturbed = danger || (distance < (tall ? 5.45 : 3.5) && player.y < water + 5.5);
        if (disturbed && site.takeoff < 0) {
          site.takeoff = clock;
          site.landing = -1;
          site.urgent = danger;
        }
        if (site.takeoff >= 0 && clock - site.takeoff > 5.4) {
          if (disturbed || distance < 8.5) continue;
          site.landing = clock;
          site.takeoff = -1;
        }
        const departing = site.takeoff >= 0;
        const age = departing
          ? clock - site.takeoff + (site.urgent ? 0.53 : 0)
          : site.landing < 0
            ? 0
            : Math.max(0, 3.1 - clock + site.landing);
        const air = smooth(age, 0, 0.52);
        const size =
          (1 - smooth(distance, 33, 44)) *
          (departing ? 1 - smooth(age, 4.25, 5.4) : 1 - smooth(age, 2.6, 3.1));
        const travel = (departing ? 1 : -1) * age * air * (tall ? 4.52 : 5.04);
        for (let i = 0; i < (tall ? 1 : 2); i++) {
          const drift = (departing ? site.takeoff : clock) * 0.66 + phase + i * 3.14;
          const x0 = x + (tall ? 0 : 0.407 * Math.sin(drift)),
            z0 = z + (tall ? 0 : 1.23 * Math.cos(drift));
          const heading = tall ? side * 1.17 : Math.atan2(0.407 * Math.cos(drift), -1.23 * Math.sin(drift));
          const yaw =
            heading + Math.atan2(Math.sin(0.22 * side - heading), Math.cos(0.22 * side - heading)) * air;
          const px = x0 + Math.sin(0.22 * side) * travel,
            pz = z0 + Math.cos(0.22 * side) * travel;
          const stage = flood(px, pz);
          const level = Number.isFinite(stage) ? stage : water;
          const flight = air > 0 || danger || stage > water - 0.04;
          const y = flight
            ? Math.max(water + age * 2.81, level + 0.36, elevation(seed, px, pz) + 0.18)
            : water;
          const alpha = size * smooth(Math.hypot(px - camera.x, y - camera.y, pz - camera.z), 0.55, 1.59);
          pose(px, y, pz, yaw, alpha, tall ? -0.08 * air : -0.16 * air);
          if (tall) heron(clock, air, phase, site, yaw);
          else {
            duck(clock, air, phase + i, bird === 'wood', i === 1);
            if (!flight)
              ring(
                px - 0.11 * Math.sin(yaw),
                pz - 0.11 * Math.cos(yaw),
                0.305 + 0.018 * Math.sin(clock * 3),
                1.61,
                yaw,
              );
          }
        }
      }
    necks.visible = count > 0;
    positions.needsUpdate = normals.needsUpdate = true;
    skin.setDrawRange(0, count * rings * sides * 6);
    for (const batch of batches) {
      batch.visible = batch.count > 0;
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  }
  return {
    group,
    update,
    dispose() {
      group.removeFromParent();
      for (const batch of batches) {
        batch.geometry.dispose();
        batch.dispose();
      }
      skin.dispose();
      necks.material.dispose();
      material.dispose();
      foam.dispose();
    },
  };
}
