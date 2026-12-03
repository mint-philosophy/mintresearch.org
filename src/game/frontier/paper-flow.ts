import * as T from 'three';
import type { FrontierWorld } from './world';
import type { makeEffluent } from './effluent';
import { hash } from './terrain';
import { manuscripts, printManuscript } from './manuscripts';

const TAU = Math.PI * 2;

function inkSpout() {
  const root = new T.Group();
  const palette = ['#534548', '#746154', '#9b9771', '#675c56'];
  palette.forEach((color, ribbon) => {
    const count = 37,
      pos: number[] = [],
      faces: number[] = [];
    for (let j = 0; j <= count; j++) {
      const u = j / count,
        angle = u * TAU * 1.58 + (ribbon * TAU) / 4;
      const radius = 0.3 + 2.65 * u * u + 0.18 * Math.sin(u * 9 + ribbon);
      const width = (0.11 + 0.45 * Math.sin(Math.PI * u)) * (ribbon === 2 ? 0.7 : 1);
      for (const side of [-1, 1]) {
        const a = angle + side * width;
        pos.push(Math.cos(a) * radius + 0.88 * u * u, u * 8.5 + side * 0.09, Math.sin(a) * radius + 0.45 * u);
      }
      if (j < count) {
        const i = j * 2;
        faces.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    const ribbonMesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        color,
        roughness: 0.75,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      })
    );
    ribbonMesh.renderOrder = 3;
    root.add(ribbonMesh);
  });
  return root;
}

// Seven small instance batches keep every printed title legible when picked up or viewed up close.
export function makePaperDrift(world: FrontierWorld, liquid: ReturnType<typeof makeEffluent>) {
  const group = new T.Group();
  const spout = inkSpout();
  group.add(spout);
  const paper = new T.PlaneGeometry(0.85, 1.12, 4, 6);
  paper.rotateX(-Math.PI / 2);
  const vertices = paper.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i);
    vertices.setY(i, 0.073 * Math.cos(z * 5.1) + 0.11 * (x + 0.2) ** 2 + Math.max(0, x - z - 0.66) * 0.59);
  }
  paper.computeVertexNormals();
  const slipsPerTitle = 31;
  const batches = manuscripts.map((_, i) => {
    const tex = new T.CanvasTexture(printManuscript(i));
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const material = new T.MeshStandardMaterial({
      map: tex,
      side: T.DoubleSide,
      roughness: 0.76,
      metalness: 0.02,
    });
    const mesh = new T.InstancedMesh(paper, material, slipsPerTitle);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.userData.paperIndex = i;
    group.add(mesh);
    return mesh;
  });
  const colors = ['#aaa273', '#6e7553', '#a18a68', '#7b6e67'];
  const bubbles = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ roughness: 0.33, metalness: 0.12, flatShading: false }),
    64
  );
  bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  bubbles.frustumCulled = false;
  for (let i = 0; i < bubbles.count; i++) bubbles.setColorAt(i, new T.Color(colors[i % colors.length]));
  group.add(bubbles);
  const o = new T.Object3D();
  const specs = Array.from({ length: slipsPerTitle * manuscripts.length }, (_, i) => ({
    a: hash(world.seed, i, 120),
    b: hash(world.seed, i, 141),
    c: hash(world.seed, i, 169),
    d: hash(world.seed, i, 191),
    size: 0.72 + 1.1 * hash(world.seed, i, 97),
  }));
  let nearest = 0,
    lastDraw = -1;
  let ground: typeof world.surge.highGround | undefined;
  let vent = { x: 0, z: 0 };
  // A pulp column rises out of a low gully beside the pass. Its foot stays on the same
  // patch of ground while the water climbs, and while this catchment drains after filing.
  function locateVent(route: typeof world.surge.highGround) {
    const { knoll, summit, saddle } = route;
    const dx = summit.x - knoll.x,
      dz = summit.z - knoll.z;
    const span = Math.hypot(dx, dz) || 1;
    let best = Infinity;
    for (const across of [-13, -9, -6, 6, 9, 13]) {
      const x = saddle.x + (dz / span) * across,
        z = saddle.z - (dx / span) * across;
      const cost = world.heightAt(x, z) + Math.abs(Math.abs(across) - 9) * 0.08;
      if (cost < best) {
        best = cost;
        vent = { x, z };
      }
    }
  }
  return {
    group,
    get nearest() {
      return nearest;
    },
    update(time: number) {
      // Paper and foam need less frequent matrix uploads than Minty's movement and camera.
      if (time >= lastDraw && time - lastDraw < 1 / 30) return;
      lastDraw = time;
      const surge = world.surge,
        ring = surge.circle,
        here = world.player,
        pipe = liquid.channel;
      if (!ground || (surge.phase !== 'ebb' && ground !== surge.highGround)) {
        ground = surge.highGround;
        locateVent(ground);
      }
      const columnX = vent.x,
        columnZ = vent.z;
      const foot = liquid.sample(columnX, columnZ, time);
      const columnY = foot.y;
      const spoutSize = surge.strength * foot.wet;
      spout.visible = spoutSize > 0.025;
      spout.position.set(columnX, columnY, columnZ);
      spout.scale.setScalar((0.7 + spoutSize * 0.58) * Math.min(1, spoutSize * 2.5));
      spout.rotation.y = -time * 0.92;
      const writes = batches.map(() => 0);
      let foamCount = 0,
        closest = Infinity;
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i],
          title = i % manuscripts.length;
        let x: number,
          z: number,
          loft = 0,
          heading = s.a * TAU;
        if (i < 35) {
          if (!liquid.hasPress) continue;
          const u = (s.b + time * (0.072 + s.c * 0.03)) % 1;
          const dx = pipe.z - pipe.x,
            dz = pipe.w - pipe.y,
            length = Math.hypot(dx, dz) || 1;
          const side = (s.a - 0.5) * (0.65 + 1.65 * u);
          x = pipe.x + dx * u - (dz / length) * side;
          z = pipe.y + dz * u + (dx / length) * side;
          loft = 0.74 * Math.max(0, 1 - u * 4) ** 2;
          heading = Math.atan2(dx, dz) + s.a * 2 + u * 0.55;
        } else if (i < 63 && spout.visible) {
          const u = (s.b + time * (0.12 + s.d * 0.056)) % 1;
          const a = u * TAU * 1.8 + s.a * TAU + time * 0.92;
          const k = spout.scale.x,
            r = (0.72 + u * u * 2.85) * k;
          x = columnX + Math.cos(a) * r;
          z = columnZ + Math.sin(a) * r;
          loft = Math.max(0, columnY + u * 9.2 * k - liquid.sample(x, z, time).y);
          heading = a + Math.PI / 2;
        } else if (i < 63) {
          continue;
        } else if (i < 107) {
          // Sheets circle the knoll, casting a moving outline around the island until it goes under.
          if (surge.strength < 0.035) continue;
          const a = s.a * TAU + time * (0.025 + 0.012 * s.c);
          const r = 1.1 + 9.5 * s.b;
          x = ground.knoll.x + Math.sin(a) * r;
          z = ground.knoll.z + Math.cos(a) * r;
          heading = a + Math.PI / 2 + s.d;
        } else if (i < 148) {
          if (surge.strength < 0.035) continue;
          const angle = s.a * TAU + time * (0.005 + s.d * 0.003);
          const radius = ring.radius + 0.68 + s.b ** 1.7 * 12;
          x = ring.x + Math.sin(angle) * radius;
          z = ring.z + Math.cos(angle) * radius;
          heading = angle + s.d * 3;
          // Some leading pages tumble end over end ahead of the heavier raft.
          if (i % 13 === 0) loft = (0.5 + 0.5 * Math.sin(time * 1.65 + s.a * 18)) ** 2 * (0.65 + s.b);
        } else {
          if (surge.strength < 0.035) continue;
          const span = 40;
          x =
            here.x +
            T.MathUtils.euclideanModulo(s.a * span + time * (0.21 + s.d * 0.32) - here.x + span / 2, span) -
            span / 2;
          z =
            here.z +
            T.MathUtils.euclideanModulo(s.b * span + time * 0.27 - here.z + span / 2, span) -
            span / 2;
        }
        const hit = liquid.sample(x, z, time);
        if (hit.wet < 0.065 && (i >= 63 || loft < 0.1)) continue;
        const flutter = time * (1 + s.d) + s.a * 30;
        o.position.set(x, hit.y + 0.11 + loft + 0.035 * Math.sin(flutter), z);
        o.rotation.set(
          0.08 * Math.cos(flutter) + loft * 0.8,
          heading + 0.11 * Math.sin(flutter * 0.52),
          0.1 * Math.sin(flutter) + loft * Math.sin(flutter * 1.18)
        );
        o.scale.setScalar(s.size * Math.min(1, Math.max(0.55, hit.wet * 2)));
        o.updateMatrix();
        batches[title].setMatrixAt(writes[title]++, o.matrix);
        const d = (x - here.x) ** 2 + (z - here.z) ** 2;
        if (d < closest) {
          closest = d;
          nearest = title;
        }
        if (i % 3 === 0 && foamCount < 64 && hit.wet > 0.14) {
          const burst = (s.c + time * (0.35 + s.b * 0.29)) % 1;
          const radius = (0.045 + s.a * 0.19) * Math.sin(burst * Math.PI);
          const bx = x + 0.41,
            bz = z - 0.45;
          const water = liquid.sample(bx, bz, time);
          if (water.wet < 0.14) continue;
          o.position.set(bx, water.y + 0.028 + radius * 0.38, bz);
          o.rotation.set(0, heading, 0);
          o.scale.set(radius * 1.3, radius * 0.72, radius);
          o.updateMatrix();
          bubbles.setMatrixAt(foamCount++, o.matrix);
        }
      }
      batches.forEach((m, i) => {
        m.count = writes[i];
        m.instanceMatrix.needsUpdate = true;
        // Instance raycasting uses a sphere in shared world coordinates. Its location changes with the current.
        m.boundingSphere = null;
      });
      bubbles.count = foamCount;
      bubbles.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const child of spout.children)
        if (child instanceof T.Mesh) {
          child.geometry.dispose();
          child.material.dispose();
        }
      for (const batch of batches) {
        batch.dispose();
        batch.material.map?.dispose();
        batch.material.dispose();
      }
      bubbles.dispose();
      bubbles.geometry.dispose();
      bubbles.material.dispose();
      paper.dispose();
    },
  };
}
