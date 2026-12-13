import { trailBirds } from './trail-birds';
import { SPRING_TIME } from './dash-trail';
import { dashEffects } from './dash-effects';
import * as T from 'three';
import { CHUNK_SIZE } from './terrain';
import type { FrontierWorld } from './world';
import type { FrontierEntity, Vec3 } from './types';
import { createMinty, poseMinty, createEntityModel, poseEntity } from './models';
import { createLandscape } from './landscape';
import { updateBotany } from './botany';
import { weatherField } from './weather';
import { createSky, sunlight } from './sky';
import { createSkyrail } from './skyrail';
import { makeEffluent } from './effluent';
import { makePaperDrift } from './paper-flow';
import { createMobView } from './mob-models';
import { createReviewStation } from './review-station';
import { makeRidgeMarkers } from './ridge-markers';

const sky = 0xaed6dc;
const TAU = Math.PI * 2;
export class FrontierView {
  private gl: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(55, 1, 0.075, 520);
  private sun = new T.DirectionalLight('#ffdfac', 3.05);
  private target = new T.Vector3();
  private hero = createMinty();
  private effects = dashEffects();
  private birds = trailBirds();
  private landed = 1;
  private grounded = true;
  private chunks = new Map<string, T.Group>();
  private actors = new Map<string, T.Group>();
  private ridges = new Map<string, ReturnType<typeof makeRidgeMarkers>>();
  private weather: ReturnType<typeof weatherField>;
  private landscape: ReturnType<typeof createLandscape>;
  private sky: ReturnType<typeof createSky>;
  private skyrail: ReturnType<typeof createSkyrail>;
  private photo = false;
  private quality: 'auto' | 'high' | 'performance' = 'auto';
  private scale = 1;
  private samples = 0;
  private elapsed = 0;
  private ropeGeometry = new T.BufferGeometry();
  private rope = new T.Line(this.ropeGeometry, new T.LineBasicMaterial({ color: '#f9cf72' }));
  private selection = new T.Mesh(
    new T.TorusGeometry(0.43, 0.035, 6, 32),
    new T.MeshBasicMaterial({ color: '#fff3b6', transparent: true, opacity: 0.94 })
  );
  private ray = new T.Raycaster();
  private lastChunk = '';
  yaw = 0.33;
  private pitch = 0.095;
  private distance = 8.5;
  private cameraRise = 0;
  private lastStop = '';
  private frameGoal?: Vec3;
  private turnLeft = 0;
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
    this.gl.outputColorSpace = T.SRGBColorSpace;
    this.gl.toneMapping = T.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.02;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = T.PCFShadowMap;
    this.scene.background = new T.Color(sky);
    this.scene.fog = new T.FogExp2(sky, 0.014);
    this.scene.add(new T.HemisphereLight('#d4efff', '#c5aa90', 1.47), this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 100 });
    this.sun.shadow.bias = -0.00024;
    this.sun.shadow.normalBias = 0.022;
    this.weather = weatherField(world.seed);
    this.landscape = createLandscape(world.seed, this.weather);
    this.sky = createSky(world.seed, this.weather);
    this.skyrail = createSkyrail(world.seed);
    this.scene.add(
      this.hero,
      this.effects.group,
      this.birds.group,
      this.sky.group,
      this.skyrail.group,
      this.rope,
      this.selection
    );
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
      const goal = world.surge.notebook.verified ? world.surge.highGround.knoll : world.surge.source;
      this.yaw = Math.atan2(p.x - goal.x, p.z - goal.z) - 0.1;
    } else {
      const goal = world.surge.awaitingDispatch
        ? world.surge.origin
        : world.surge.notebook.verified
          ? world.surge.target
          : world.surge.source;
      this.yaw =
        Math.hypot(goal.x - p.x, goal.z - p.z) > 2
          ? Math.atan2(p.x - goal.x, p.z - goal.z)
          : p.heading + Math.PI;
    }
    this.target.set(p.x, p.y + 0.8, p.z);
    this.resize();
    this.update(0, 0);
  }
  setPhotoMode(active: boolean) {
    this.photo = active;
    this.resize();
  }
  setQuality(mode: 'auto' | 'high' | 'performance') {
    this.quality = mode;
    this.scale = 1;
    this.samples = this.elapsed = 0;
    const size = mode === 'performance' ? 1024 : 2048;
    const shadow = this.sun.shadow;
    if (size !== shadow.mapSize.x) {
      shadow.mapSize.set(size, size);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.resize();
  }
  resize() {
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight);
    const economy = this.quality === 'performance',
      full = this.quality === 'high' || (this.photo && !economy);
    const pixels = full ? 9_000_000 : economy ? 1_350_000 : 4_200_000;
    const scale = full || economy ? 1 : this.scale;
    const dpr = Math.min(window.devicePixelRatio || 1, economy ? 1 : 3, Math.sqrt(pixels / (w * h)));
    const max = this.gl.capabilities.maxTextureSize / Math.max(w, h);
    this.gl.setDrawingBufferSize(w, h, Math.min(max, dpr * scale));
    this.camera.aspect = w / h;
    this.camera.fov = 57 + 12 * Math.max(0, 1 - w / h);
    this.camera.updateProjectionMatrix();
  }
  private adaptResolution(dt: number) {
    if (!dt || this.photo || this.quality !== 'auto') return;
    this.elapsed += dt;
    this.samples++;
    if (this.elapsed < 2) return;
    // Use separate thresholds to avoid chasing frame time on slower GPUs.
    const fps = this.samples / this.elapsed;
    const next = T.MathUtils.clamp(this.scale + (fps < 36 ? -0.12 : fps > 55 ? 0.06 : 0), 0.58, 1);
    this.samples = this.elapsed = 0;
    if (next !== this.scale) {
      this.scale = next;
      this.resize();
    }
  }
  // Frame the next leg at a hand-off. Steering sideways or orbiting hands
  // control straight back to the player. No tracking on an ordinary detour.
  private followHandoff(dt: number) {
    const { surge, dash, player } = this.world;
    const stop = surge.awaitingDispatch
      ? 'home'
      : !surge.notebook.verified
        ? 'stand'
        : dash.flight > 0 || dash.onPad
          ? 'jump'
          : 'measured';
    if (stop !== this.lastStop) {
      if (this.lastStop && stop !== 'home' && !(this.lastStop === 'jump' && stop === 'measured')) {
        this.frameGoal =
          stop === 'stand' ? surge.source : stop === 'measured' ? surge.highGround.knoll : surge.target;
        this.turnLeft = 0.58;
      }
      this.lastStop = stop;
    }
    if (!dt || !this.frameGoal || this.turnLeft <= 0) return;
    this.turnLeft -= dt;
    const dx = player.x - this.frameGoal.x,
      dz = player.z - this.frameGoal.z;
    if (Math.hypot(dx, dz) < 1.1) {
      this.turnLeft = 0;
      return;
    }
    const turn = Math.atan2(dx, dz) - this.yaw;
    this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 8.4));
  }
  orbit(dx: number, dy = 0) {
    if (dx || dy) this.turnLeft = 0;
    this.yaw = T.MathUtils.euclideanModulo(this.yaw - dx * 0.006, TAU);
    this.pitch = T.MathUtils.clamp(this.pitch + dy * 0.003, -0.26, 1.19);
  }
  zoom(delta: number) {
    this.distance = T.MathUtils.clamp(this.distance + delta * 0.009, 3.65, 27);
  }
  movement(x: number, z: number) {
    if (Math.abs(x) > 0.27 || z > 0.1) this.turnLeft = 0;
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
          const group = this.landscape.chunk(a, b);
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
    this.followHandoff(dt);
    this.adaptResolution(dt);
    this.setChunks(p.x, p.z);
    this.setActors(w.entities, time);
    this.setRidges(time);
    this.hero.position.set(p.x, p.y, p.z);
    // Ease into turns and bank through the spring jump around Minty's centre.
    const turn = Math.atan2(
      Math.sin(p.heading - this.hero.rotation.y),
      Math.cos(p.heading - this.hero.rotation.y)
    );
    this.hero.rotation.y += turn * (dt ? 1 - Math.exp(-dt * 17) : 1);
    const arc = w.dash.flight / SPRING_TIME,
      hop = Math.sin(Math.PI * arc);
    this.hero.rotation.z =
      arc > 0 ? Math.PI * 2 * (arc * arc * (3 - 2 * arc)) : Math.max(-0.14, Math.min(0.14, turn * 0.13));
    this.hero.position.y += 0.8 * (1 - Math.cos(this.hero.rotation.z));
    this.hero.position.x += 0.8 * Math.sin(this.hero.rotation.z) * Math.cos(this.hero.rotation.y);
    this.hero.position.z -= 0.8 * Math.sin(this.hero.rotation.z) * Math.sin(this.hero.rotation.y);
    const squash = Math.max(0, 1 - this.landed * 6);
    if (dt && p.grounded && !this.grounded) this.landed = 0;
    this.grounded = p.grounded;
    this.landed += dt;
    this.hero.scale.set(1 + 0.12 * squash, 1 - 0.17 * squash, 1 + 0.12 * squash);
    poseMinty(this.hero, time, Math.hypot(p.vx, p.vz), !p.grounded, !!w.rope);
    const lead = Math.min(0.95, this.distance * 0.1);
    this.aim.set(
      p.x - Math.sin(this.yaw) * lead,
      p.y + 0.94 + Math.min(0.91, this.distance * 0.097),
      p.z - Math.cos(this.yaw) * lead
    );
    this.target.lerp(this.aim, dt ? 1 - Math.exp(-dt * 8) : 1);
    this.target.y = Math.max(this.target.y, w.heightAt(this.target.x, this.target.z) + 0.68);
    const pitch = this.pitch + 0.33 * hop;
    const radius = (this.distance + 1.2 * hop) * Math.cos(pitch),
      height = this.distance * Math.sin(pitch);
    const boomX = Math.sin(this.yaw) * radius,
      boomZ = Math.cos(this.yaw) * radius;
    // Orbiting from the saddle can otherwise put half the camera inside the taller shoulder.
    let rise = 0;
    for (let i = 1; i <= 9; i++) {
      const f = i / 9;
      const terrain = w.heightAt(this.target.x + f * boomX, this.target.z + f * boomZ);
      rise = Math.max(rise, (terrain + 0.45 - this.target.y) / f - height);
    }
    this.cameraRise = dt ? Math.max(rise, this.cameraRise * Math.exp(-dt * 4.8)) : rise;
    this.camera.position.set(
      this.target.x + boomX,
      this.target.y + height + this.cameraRise,
      this.target.z + boomZ
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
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
    updateBotany(time, this.tmp.set(p.x, p.y + 0.85, p.z), this.camera.position, (x, z) => {
      const pool = this.liquid.sample(x, z, time);
      return pool.wet > 0.01 ? pool.y : w.surge.floodHeightAt(x, z);
    });
    this.papers.update(time);
    this.mobView.update(w.mobs.actors, time);
    for (const mob of this.mobView.root.children) {
      if (!mob.userData.entityId) continue;
      const near = Math.hypot(cameraPos.x - mob.position.x, cameraPos.z - mob.position.z);
      mob.visible = near > 1.8 || Math.abs(cameraPos.y - mob.position.y) > 2.8;
    }
    this.reviewStation.update(w, dt, time);
    this.effects.update(w, time, this.yaw);
    this.birds.update(w, dt, time, this.yaw);
    this.landscape.shadows(p, [
      this.reviewStation.targets[0],
      ...this.birds.group.children,
      ...this.mobView.root.children,
    ]);
    const pressure = w.surge.phase === 'warning' ? w.surge.strength * 0.45 : w.surge.strength;
    const fog = this.scene.fog as T.FogExp2;
    fog.color.copy(this.clearSky).lerp(this.floodSky, pressure * 0.77);
    fog.density = 0.014 + pressure * 0.0026;
    this.sun.intensity = 3.05 - pressure * 0.47;
    this.sun.target.position.set(p.x, p.y, p.z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(sunlight, 44);
    this.weather.epoch.value = time;
    this.weather.storm.value = pressure;
    this.sky.update(cameraPos);
    this.skyrail.update(time);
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
    this.selection.visible = !this.photo && !!target && !w.rope;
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
    for (const chunk of this.chunks.values()) {
      this.scene.remove(chunk);
      chunk.userData.dispose();
    }
    this.landscape.dispose();
    this.weather.field.value.dispose();
    this.sun.shadow.dispose();
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>();
    this.scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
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
