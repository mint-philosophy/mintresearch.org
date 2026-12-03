import * as T from 'three';
import type { FrontierWorld } from './world';
import type { FrontierEntity } from './types';
import { hash, WATER_LEVEL } from './terrain';

// From a distance the docket looks like whitewater. Up close every sheet repeats the same comment.
export function makeDocket(site: FrontierEntity, world: FrontierWorld) {
  const page = document.createElement('canvas');
  page.width = 128;
  page.height = 176;
  const c = page.getContext('2d')!;
  c.fillStyle = '#f7e4bb';
  c.fillRect(0, 0, 128, 176);
  c.fillStyle = '#b56851';
  c.fillRect(10, 13, 33, 7);
  c.fillStyle = '#475b57';
  c.font = 'bold 12px monospace';
  c.fillText('PUBLIC', 10, 42);
  c.fillText('COMMENT', 10, 56);
  c.fillStyle = '#7a8270';
  for (let i = 0; i < 7; i++) c.fillRect(11, 72 + i * 10, i === 6 ? 46 : 103 - (i % 3) * 10, 3);
  c.strokeStyle = '#ad6850';
  c.lineWidth = 3;
  c.strokeRect(70, 142, 43, 16);
  c.fillStyle = '#a25743';
  c.font = '10px monospace';
  c.fillText('COPY', 78, 154);
  const tex = new T.CanvasTexture(page);
  tex.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshStandardMaterial({ map: tex, side: T.DoubleSide, roughness: 0.86 });
  const geo = new T.PlaneGeometry(0.45, 0.58, 2, 3);
  geo.rotateX(-Math.PI / 2);
  const pts = geo.attributes.position;
  for (let i = 0; i < pts.count; i++) pts.setY(i, 0.09 * Math.cos(pts.getZ(i) * 8) + 0.045 * pts.getX(i));
  geo.computeVertexNormals();
  const count = 34,
    mesh = new T.InstancedMesh(geo, mat, count),
    o = new T.Object3D();
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const { x, z } = site.pos;
  let end = { x: x + 6, z: z - 2 },
    best = world.heightAt(end.x, end.z);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16,
      tx = x + Math.cos(a) * 8,
      tz = z + Math.sin(a) * 8,
      h = world.heightAt(tx, tz);
    if (h < best) {
      best = h;
      end = { x: tx, z: tz };
    }
  }
  const slips = Array.from({ length: count }, (_, i) => ({
    u: hash(world.seed, i, 81),
    side: hash(world.seed, i, 3) - 0.5,
    turn: hash(world.seed, i, 31) * Math.PI * 2,
  }));
  let draining = 0;
  return {
    mesh,
    draw(time: number, dt: number, repaired: boolean) {
      draining = repaired ? Math.min(1, draining + dt * 0.36) : 0;
      mesh.visible = draining < 1;
      if (!mesh.visible) return;
      const dx = end.x - x,
        dz = end.z - z,
        len = Math.hypot(dx, dz) || 1;
      slips.forEach((s, i) => {
        const k = 0.2 + ((s.u + time * 0.014 + draining * 0.54) % 1) * 0.82;
        const spread = (0.65 + k * 0.95) * s.side + Math.sin(time * 0.55 + i) * 0.035;
        const px = x + k * dx - (dz / len) * spread,
          pz = z + k * dz + (dx / len) * spread,
          py = Math.max(world.heightAt(px, pz), WATER_LEVEL + 0.04);
        o.position.set(px, py + 0.08 + 0.025 * Math.sin(time * 1.1 + i), pz);
        o.rotation.set(
          0.08 * Math.sin(time + i),
          s.turn + 0.12 * Math.sin(time * 0.4 + i),
          0.07 * Math.cos(time + i)
        );
        o.scale.setScalar((1 - draining) * (0.72 + 0.25 * s.u));
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh.dispose();
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
