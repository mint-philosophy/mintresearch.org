import * as T from 'three';
import { CHUNK_SIZE, hash } from './terrain';
import type { FrontierWorld } from './world';
import type { FrontierEntity, Vec3 } from './types';
import { createMinty, poseMinty, createEntityModel, poseEntity } from './models';
import { terrainChunk, makeWater, clearViewAt } from './landscape';
import { makeEffluent } from './effluent';
import { makePaperDrift } from './paper-flow';
import { createMobView } from './mob-models';
import { createReviewStation } from './review-station';
import { makeRidgeMarkers } from './ridge-markers';

const sky = 0xb5cfc1;
const TAU = Math.PI * 2;
export class FrontierView {
  private gl: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(40, 1, 0.13, 230);
  private sun = new T.DirectionalLight('#ffe2ac', 2.35);
  private target = new T.Vector3();
  private hero = createMinty();
  private chunks = new Map<string, T.Group>();
  private actors = new Map<string, T.Group>();
  private ridges = new Map<string, ReturnType<typeof makeRidgeMarkers>>();
  private water = makeWater();
  private horizon = new T.Group();
  private ropeGeometry = new T.BufferGeometry();
  private rope = new T.Line(this.ropeGeometry, new T.LineBasicMaterial({ color: '#f9cf72' }));
  private selection = new T.Mesh(
    new T.TorusGeometry(0.43, 0.035, 6, 32),
    new T.MeshBasicMaterial({ color: '#fff3b6', transparent: true, opacity: 0.94 })
  );
  private ray = new T.Raycaster();
  private lastChunk = '';
  yaw = 0.33;
  private pitch = 0.31;
  private distance = 15.7;
  private cameraRise = 0;
  private liquid: ReturnType<typeof makeEffluent>;
  private papers: ReturnType<typeof makePaperDrift>;
  private mobView: ReturnType<typeof createMobView>;
  private reviewStation: ReturnType<typeof createReviewStation>;
  private clearSky = new T.Color(sky);
  private floodSky = new T.Color('#ac9f8b');
  private aim = new T.Vector3();
  private tmp = new T.Vector3();
  private buffer = new Float32Array(17 * 3);
  private disposed = false;
  constructor(
    private canvas: HTMLCanvasElement,
    private world: FrontierWorld
  ) {
    this.gl = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    this.gl.outputColorSpace = T.SRGBColorSpace;
    this.gl.toneMapping = T.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.06;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = T.PCFShadowMap;
    this.scene.background = new T.Color(sky);
    this.scene.fog = new T.FogExp2(sky, 0.014);
    this.scene.add(new T.HemisphereLight('#e8eff1', '#9a8a70', 1.65), this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 100 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.035;
    this.camera.fov = 49;
    this.buildHorizon();
    this.scene.add(this.hero, this.water.mesh, this.horizon, this.rope, this.selection);
    this.liquid = makeEffluent(world);
    this.papers = makePaperDrift(world, this.liquid);
    this.scene.add(this.liquid.mesh, this.papers.group);
    this.mobView = createMobView(this.scene);
    this.reviewStation = createReviewStation(this.scene);
    this.ropeGeometry.setAttribute(
      'position',
      new T.BufferAttribute(this.buffer, 3).setUsage(T.DynamicDrawUsage)
    );
    this.rope.frustumCulled = false;
    const p = world.player;
    if (
      world.surge.wave === 1 &&
      world.surge.phase === 'warning' &&
      Math.hypot(p.x - world.surge.origin.x, p.z - world.surge.origin.z) < 12
    ) {
      const summit = world.surge.highGround.summit;
      this.yaw = Math.atan2(p.x - summit.x, p.z - summit.z) + 0.22;
    }
    this.target.set(p.x, p.y + 0.8, p.z);
    this.resize();
    this.update(0, 0);
  }
  private buildHorizon() {
    const dome = new T.Mesh(
      new T.SphereGeometry(171, 36, 18),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        vertexShader:
          'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 dir;void main(){vec3 n=normalize(dir);float h=clamp(n.y,0.,1.);
      vec3 col=mix(vec3(.79,.86,.75),vec3(.38,.67,.74),smoothstep(.00,.49,h));col=mix(col,vec3(.18,.43,.61),smoothstep(.42,1.,h));
      float d=distance(n,normalize(vec3(-.56,.22,-.72)));col+=vec3(.16,.11,.055)*exp(-d*4.);col=mix(col,vec3(1.,.91,.68),1.-smoothstep(.044,.052,d));gl_FragColor=vec4(col,1.);}`,
      })
    );
    dome.renderOrder = -10;
    this.horizon.add(dome);
    new T.TextureLoader().load('/assets/data-dash-sky.webp', (texture) => {
      if (this.disposed) {
        texture.dispose();
        return;
      }
      texture.colorSpace = T.SRGBColorSpace;
      texture.wrapS = T.MirroredRepeatWrapping;
      texture.repeat.set(2, 1);
      const paperSky = new T.Mesh(
        new T.CylinderGeometry(135, 135, 81, 96, 1, true),
        new T.MeshBasicMaterial({
          map: texture,
          side: T.BackSide,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        })
      );
      paperSky.position.y = 29;
      paperSky.rotation.y = -0.64;
      paperSky.renderOrder = -9;
      this.horizon.add(paperSky);
    });
    const hillGeo = new T.ConeGeometry(1, 1, 9, 1),
      hillPaint = new T.MeshStandardMaterial({ color: '#638f85', flatShading: true, roughness: 1 });
    const hills = new T.InstancedMesh(hillGeo, hillPaint, 44),
      o = new T.Object3D();
    for (let i = 0; i < 44; i++) {
      const a = (TAU * i) / 44,
        h = 5 + hash(this.world.seed, i, 113) * 11,
        r = 75 + hash(this.world.seed, i, 105) * 35;
      o.position.set(Math.sin(a) * r, h * 0.5 - 4, Math.cos(a) * r);
      o.scale.set(19 + hash(9, i, 8) * 12, h, 17 + hash(9, i, 5) * 18);
      o.rotation.y = a;
      o.updateMatrix();
      hills.setMatrixAt(i, o.matrix);
    }
    this.horizon.add(hills);
    const clouds = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({ color: '#f7edde', fog: true }),
      55
    );
    for (let i = 0; i < 55; i++) {
      const cluster = Math.floor(i / 5),
        a = (cluster / 11) * TAU + 0.13,
        r = 73 + hash(187, cluster, 7) * 32,
        j = i % 5;
      o.position.set(
        Math.sin(a) * r + (j - 2) * 3.15,
        17 + hash(3, cluster, 3) * 10 + Math.sin(j * 0.74) * 2,
        Math.cos(a) * r
      );
      o.scale.set(5.2, 2 + hash(11, i, 2) * 2.2, 3.4);
      o.rotation.y = a;
      o.updateMatrix();
      clouds.setMatrixAt(i, o.matrix);
    }
    this.horizon.add(clouds);
  }
  resize() {
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight);
    this.gl.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  orbit(dx: number, dy = 0) {
    this.yaw = T.MathUtils.euclideanModulo(this.yaw - dx * 0.006, TAU);
    this.pitch = T.MathUtils.clamp(this.pitch + dy * 0.003, 0.29, 0.92);
  }
  zoom(delta: number) {
    this.distance = T.MathUtils.clamp(this.distance + delta * 0.012, 11, 27);
  }
  movement(x: number, z: number) {
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    return { x: x * c + z * s, z: -x * s + z * c };
  }
  pick(x: number, y: number) {
    const b = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(
      new T.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2),
      this.camera
    );
    const hits = this.ray.intersectObjects(
      [
        ...this.actors.values(),
        ...Array.from(this.ridges.values(), (ridge) => ridge.tackle),
        this.mobView.root,
        this.papers.group,
        ...this.reviewStation.targets,
      ],
      true
    );
    for (const hit of hits) {
      if (hit.object.userData.paperIndex !== undefined) return 'paper:' + hit.object.userData.paperIndex;
      let n: T.Object3D | null = hit.object;
      while (n) {
        if (n.userData.entityId) return n.userData.entityId as string;
        n = n.parent;
      }
    }
    return undefined;
  }
  get nearestPaper() {
    return this.papers.nearest;
  }
  project(pos: Vec3, offset = 0.6) {
    this.tmp.set(pos.x, pos.y + offset, pos.z).project(this.camera);
    return {
      x: (this.tmp.x * 0.5 + 0.5) * 100,
      y: (-this.tmp.y * 0.5 + 0.5) * 100,
      visible: this.tmp.z > 0 && this.tmp.z < 1 && Math.abs(this.tmp.x) < 0.97 && Math.abs(this.tmp.y) < 0.96,
    };
  }
  private setChunks(x: number, z: number) {
    const cx = Math.floor(x / CHUNK_SIZE),
      cz = Math.floor(z / CHUNK_SIZE),
      key = cx + ',' + cz;
    if (key === this.lastChunk) return;
    this.lastChunk = key;
    const keep = new Set<string>();
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const a = cx + i,
          b = cz + j,
          id = a + ',' + b;
        keep.add(id);
        if (!this.chunks.has(id)) {
          const group = terrainChunk(this.world.seed, a, b);
          this.scene.add(group);
          this.chunks.set(id, group);
        }
      }
    for (const [id, g] of this.chunks)
      if (!keep.has(id)) {
        this.scene.remove(g);
        g.userData.dispose();
        this.chunks.delete(id);
      }
  }
  private setActors(entities: readonly FrontierEntity[], time: number) {
    const keep = new Set<string>();
    for (const e of entities) {
      if (e.state === 'hidden' || e.variant === 'ridge-ring') continue;
      keep.add(e.id);
      let g = this.actors.get(e.id);
      if (!g) {
        g = createEntityModel(e);
        g.userData.entityId = e.id;
        this.actors.set(e.id, g);
        this.scene.add(g);
      }
      g.position.set(e.pos.x, e.pos.y, e.pos.z);
      g.rotation.y = e.heading;
      poseEntity(g, e, time);
    }
    // Actor instances share prototype geometry, including with actors in the next chunk.
    for (const [id, obj] of this.actors)
      if (!keep.has(id)) {
        this.actors.delete(id);
        this.scene.remove(obj);
      }
  }
  private setRidges(time: number) {
    for (const [id, crossing] of this.world.ridges) {
      let props = this.ridges.get(id);
      if (!props) {
        props = makeRidgeMarkers(crossing);
        this.scene.add(props.root);
        this.ridges.set(id, props);
      }
      props.update(time, this.world.surge.floodHeightAt(crossing.staff.x, crossing.staff.z));
    }
    for (const [id, props] of this.ridges)
      if (!this.world.ridges.has(id)) {
        this.scene.remove(props.root);
        props.dispose();
        this.ridges.delete(id);
      }
  }
  update(dt: number, time: number) {
    if (this.disposed) return;
    const w = this.world,
      p = w.player;
    this.setChunks(p.x, p.z);
    this.setActors(w.entities, time);
    this.setRidges(time);
    this.hero.position.set(p.x, p.y, p.z);
    this.hero.rotation.y = p.heading;
    poseMinty(this.hero, time, Math.hypot(p.vx, p.vz), !p.grounded, !!w.rope);
    this.aim.set(p.x - Math.sin(this.yaw) * 1.25, p.y + 1.25, p.z - Math.cos(this.yaw) * 1.25);
    this.target.lerp(this.aim, dt ? 1 - Math.exp(-dt * 8) : 1);
    this.target.y = Math.max(this.target.y, w.heightAt(this.target.x, this.target.z) + 0.68);
    const radius = this.distance * Math.cos(this.pitch),
      height = this.distance * Math.sin(this.pitch);
    const boomX = Math.sin(this.yaw) * radius,
      boomZ = Math.cos(this.yaw) * radius;
    // Orbiting from the saddle can otherwise put half the camera inside the taller shoulder.
    let rise = 0;
    for (let i = 1; i <= 9; i++) {
      const f = i / 9;
      const terrain = w.heightAt(this.target.x + f * boomX, this.target.z + f * boomZ);
      rise = Math.max(rise, (terrain + 0.45 - this.target.y) / f - height);
    }
    this.cameraRise = Math.max(rise, this.cameraRise * Math.exp(-dt * 4.8));
    this.camera.position.set(
      this.target.x + boomX,
      this.target.y + height + this.cameraRise,
      this.target.z + boomZ
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    clearViewAt(p.x, p.y + 0.67, p.z);
    const cameraPos = this.camera.position;
    for (const e of w.entities) {
      const model = this.actors.get(e.id);
      if (!model || !(e.kind === 'landmark' || e.kind === 'anchor')) continue;
      const dx = cameraPos.x - p.x,
        dz = cameraPos.z - p.z,
        s = ((e.pos.x - p.x) * dx + (e.pos.z - p.z) * dz) / (dx * dx + dz * dz);
      const lateral = Math.hypot(e.pos.x - p.x - s * dx, e.pos.z - p.z - s * dz);
      model.visible = !(s > 0.11 && s < 1.03 && lateral < (e.kind === 'anchor' ? 0.8 : 1.45));
    }
    this.liquid.update(time);
    this.papers.update(time);
    this.mobView.update(w.mobs.actors, time);
    this.reviewStation.update(w, dt, time);
    const pressure = w.surge.phase === 'warning' ? w.surge.strength * 0.45 : w.surge.strength;
    const fog = this.scene.fog as T.FogExp2;
    fog.color.copy(this.clearSky).lerp(this.floodSky, pressure * 0.77);
    fog.density = 0.0135 + pressure * 0.003;
    this.sun.intensity = 2.35 - pressure * 0.42;
    this.sun.position.set(p.x - 17, p.y + 30, p.z + 14);
    this.sun.target.position.set(p.x, p.y, p.z);
    this.horizon.position.set(p.x, 0, p.z);
    this.water.mesh.position.x = p.x;
    this.water.mesh.position.z = p.z;
    this.water.material.uniforms.clock.value = time;
    const dest = w.rope && w.entities.find((e) => e.id === w.rope!.targetId);
    this.rope.visible = !!dest;
    if (dest) {
      const a = { x: p.x, y: p.y + 0.78, z: p.z },
        b = dest.pos,
        dy = b.y + (dest.kind === 'cargo' ? 0.35 : 0) - a.y;
      const slack = Math.max(0, w.rope!.length - Math.hypot(b.x - a.x, dy, b.z - a.z));
      for (let j = 0; j <= 16; j++) {
        const k = j / 16;
        this.buffer.set(
          [
            a.x + (b.x - a.x) * k,
            a.y + dy * k - Math.sin(k * Math.PI) * Math.min(1.4, slack * 0.43 + 0.06),
            a.z + (b.z - a.z) * k,
          ],
          j * 3
        );
      }
      this.ropeGeometry.attributes.position.needsUpdate = true;
    }
    const target = w.target;
    this.selection.visible = !!target && !w.rope;
    if (target) {
      this.selection.position.set(
        target.pos.x,
        target.pos.y + (target.kind === 'cargo' ? 0.42 : 0),
        target.pos.z
      );
      this.selection.quaternion.copy(this.camera.quaternion);
      this.selection.scale.setScalar(0.92 + 0.07 * Math.sin(time * 3));
    }
    this.gl.render(this.scene, this.camera);
  }
  dispose() {
    this.disposed = true;
    this.scene.remove(this.liquid.mesh, this.papers.group);
    this.liquid.dispose();
    this.papers.dispose();
    this.mobView.dispose();
    this.reviewStation.dispose();
    for (const props of this.ridges.values()) {
      this.scene.remove(props.root);
      props.dispose();
    }
    this.ridges.clear();
    for (const chunk of this.chunks.values()) chunk.userData.dispose();
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>();
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line) {
        geometries.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
      }
    });
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) {
      if (mat instanceof T.MeshBasicMaterial) mat.map?.dispose();
      mat.dispose();
    }
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
