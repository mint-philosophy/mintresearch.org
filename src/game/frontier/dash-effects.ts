import * as T from 'three';
import { Clay, lamps, enamel } from './models';
import type { FrontierWorld } from './world';

const circle = 2 * Math.PI;

function printToken() {
  const root = new T.Group();
  const page = new Clay(lamps);
  const edge = 0xf49314,
    gold = 0xffd637,
    paper = 0xffffcb;
  page.rounded([0, 0, 0], [0.39, 0.49, 0.074], 0.033, edge);
  for (const s of [-1, 1]) {
    page.rounded([0, 0, s * 0.036], [0.368, 0.466, 0.017], 0.008, paper);
    page.box([0, 0.002, s * 0.05], [0.33, 0.42, 0.012], gold);
    page.box([0, -0.163, s * 0.064], [0.203, 0.019, 0.012], edge);
    page.box([0, -0.123, s * 0.064], [0.249, 0.019, 0.012], edge);
    const star = new T.Shape();
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5,
        r = j % 2 ? 0.062 : 0.139;
      const x = r * Math.sin(a),
        y = r * Math.cos(a);
      if (!j) star.moveTo(x, y);
      else star.lineTo(x, y);
    }
    star.closePath();
    page.put(
      new T.ShapeGeometry(star),
      0xc66813,
      [0, 0.036, s * 0.062],
      [1, 1, 1],
      [0, s < 0 ? Math.PI : 0, 0]
    );
    page.put(
      new T.ShapeGeometry(star),
      0xffffe5,
      [0, 0.039, s * 0.064],
      [0.75, 0.75, 1],
      [0, s < 0 ? Math.PI : 0, 0]
    );
  }
  page.finish(root);
  const prototype = root.children[0] as T.Mesh;
  const mesh = new T.InstancedMesh(prototype.geometry, prototype.material, 32);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

function spring() {
  const root = new T.Group(),
    base = new Clay(enamel),
    stripes = new Clay(lamps);
  base.drum([0, -0.146, 0], 1.27, 1.05, 0.44, 0x183e51, undefined, 40);
  base.drum([0, 0.073, 0], 1.1, 1.2, 0.095, 0x0a6769, undefined, 40);
  for (const [r, y] of [
    [1.17, 0.106],
    [1.29, -0.018],
  ])
    stripes.rim([0, y, 0], r, 0.037, 0x64fff2, [Math.PI / 2, 0, 0]);
  for (let j = 0; j < 12; j++) {
    const a = (circle * j) / 12;
    base.box([1.21 * Math.sin(a), 0.057, 1.21 * Math.cos(a)], [0.28, 0.12, 0.19], 0xffb02f, [0, a, 0]);
  }
  for (let j = 0; j < 3; j++)
    for (const s of [-1, 1]) {
      stripes.beam([0, 0.14, 0.69 - 0.45 * j], [s * 0.56, 0.14, 0.36 - 0.45 * j], 0.087, 0xb1fff0);
    }
  base.finish(root);
  stripes.finish(root);
  const ripple = new T.Mesh(
    new T.TorusGeometry(1.16, 0.034, 6, 48),
    new T.MeshBasicMaterial({
      transparent: true,
      color: '#9dfff0',
      depthWrite: false,
      toneMapped: false,
    })
  );
  ripple.rotation.x = Math.PI / 2;
  root.add(ripple);
  return { root, ripple };
}

export function dashEffects() {
  const group = new T.Group(),
    pages = printToken(),
    pad = spring();
  const star = new T.OctahedronGeometry(1);
  const sparks = new T.InstancedMesh(
    star,
    new T.MeshBasicMaterial({ color: 0xfff7a0, toneMapped: false }),
    96
  );
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sparks.frustumCulled = false;
  const dummy = new T.Object3D();
  const shield = new T.Mesh(
    new T.SphereGeometry(1, 32, 22),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { epoch: { value: 0 } },
      vertexShader: `
      varying float edge; varying vec3 p;
      void main(){
        p=position;vec4 view=modelViewMatrix*vec4(position,1.);
        edge=1.-max(0.,dot(normalMatrix*normal,normalize(-view.xyz)));
        gl_Position=projectionMatrix*view;
      }`,
      fragmentShader: `
      uniform float epoch; varying float edge; varying vec3 p;
      void main(){
        float rim=pow(edge,2.);
        float bands=smoothstep(.94,1.,sin(14.*p.y+p.x*5.-epoch*6.));
        gl_FragColor=vec4(mix(vec3(.05,.87,.88),vec3(.82,1.,.89),rim),.028+.76*rim+.06*bands);
      }`,
    })
  );
  group.add(pages, pad.root, shield, sparks);
  const bursts = Array.from({ length: 4 }, () => ({ at: new T.Vector3(), time: -5 }));
  let burstId = 0,
    lastScore = -1;
  function update(world: FrontierWorld, time: number, yaw: number) {
    const dash = world.dash,
      p = world.player;
    let count = 0,
      motes = 0;
    for (const page of dash.pages) {
      if (dash.saved.awards[page.id]) continue;
      const a = time * 3.5 + page.id * 0.93;
      dummy.position.set(page.x, page.y + 0.075 * Math.sin(a), page.z);
      dummy.rotation.set(0.06 * Math.sin(a), yaw + 0.73 * Math.sin(a * 0.92), 0.14 * Math.cos(a));
      dummy.scale.setScalar(page.airborne ? 1.12 : 1.04);
      dummy.updateMatrix();
      pages.setMatrixAt(count++, dummy.matrix);
      dummy.position.y += 0.28 * Math.cos(a);
      dummy.position.x += 0.31 * Math.sin(a);
      dummy.scale.setScalar(0.032 + 0.027 * Math.sin(a * 2));
      dummy.scale.y *= 1.8;
      dummy.updateMatrix();
      sparks.setMatrixAt(motes++, dummy.matrix);
    }
    pages.count = count;
    pages.instanceMatrix.needsUpdate = true;
    pad.root.visible = !!dash.pad;
    if (dash.pad) {
      const k = dash.pad,
        end = world.surge.highGround.summit;
      pad.root.position.set(k.x, k.y, k.z);
      pad.root.rotation.y = Math.atan2(end.x - k.x, end.z - k.z);
      const u = (time * 1.4) % 1;
      pad.ripple.position.y = 0.15 + 0.85 * u;
      pad.ripple.scale.setScalar(1 - u * 0.27);
      pad.ripple.material.opacity = (1 - u) * 0.76;
    }
    if (dash.score > lastScore && lastScore >= 0 && dash.flash > 0) {
      const b = bursts[burstId++ % bursts.length];
      b.time = time;
      b.at.set(p.x, p.y + 0.86, p.z);
    }
    lastScore = dash.score;
    for (const b of bursts) {
      const f = (time - b.time) / 0.48;
      if (f < 0 || f >= 1) continue;
      for (let i = 0; i < 15; i++) {
        const a = 2.4 * i,
          dist = (0.62 + 0.3 * Math.sin(i)) * Math.sqrt(f);
        dummy.position.copy(b.at);
        dummy.position.x += Math.cos(a) * dist;
        dummy.position.y += (1.95 + Math.cos(i * 5.7)) * f - 1.69 * f * f;
        dummy.position.z += Math.sin(a) * dist;
        dummy.scale.setScalar(0.064 * (1 - f));
        dummy.scale.y *= 2.7;
        dummy.rotation.set(a, f * 4, f * 7);
        dummy.updateMatrix();
        sparks.setMatrixAt(motes++, dummy.matrix);
      }
    }
    sparks.count = motes;
    sparks.instanceMatrix.needsUpdate = true;
    shield.visible = dash.shield > 0;
    shield.position.set(p.x, p.y + 0.85, p.z);
    shield.scale.setScalar(1.05 * Math.min(1, dash.shield * 5) + 0.03 * Math.sin(time * 7));
    shield.material.uniforms.epoch.value = time;
  }
  return { group, update };
}
