import * as T from 'three';
import { CHUNK_SIZE, TERRAIN_STEPS, WATER_LEVEL } from './terrain';
import { FLOOD_STAGE_GLSL } from './surge';
import type { FrontierWorld } from './world';
import type { FrontierEntity } from './types';

// Exact terrain triangles let the waterline trace the actual islands and passes.
const cells = TERRAIN_STEPS * 5.5;
const pitch = CHUNK_SIZE / TERRAIN_STEPS;
const common = `
uniform float clock;
uniform float tide;
uniform float stage;
uniform vec3 eye;
uniform vec3 basin;
uniform vec4 channel;
uniform float press;
varying vec2 field;
varying float depth;
varying float column;
float wave(vec2 p) {
  return .46*sin(p.x*.61+p.y*.34-clock*1.05)+.33*sin(p.y*.91-clock*.78)+.21*sin(p.x*1.62+p.y*.73+clock*.62);
}
float streamAt(vec2 p) {
  vec2 axis=channel.zw-channel.xy;
  float t=clamp(dot(p-channel.xy,axis)/max(.001,dot(axis,axis)),0.,1.);
  float d=length(p-mix(channel.xy,channel.zw,t));
  return (1.-smoothstep(.32,.45+t*1.35,d))*press;
}
`;
const vertex =
  common +
  FLOOD_STAGE_GLSL +
  `
void main() {
  vec3 p=position;
  field=p.xz;
  float level=surgeFloodStage(field,stage,eye,basin);
  column=level-p.y;
  float w=wave(field);
  #ifdef BANK
    p.y=max(p.y,${WATER_LEVEL + 0.035})+.025+streamAt(field)*(.16+.035*w);
  #else
    p.y=max(level+.03+w*.065*clamp(column+.18,0.,1.),${WATER_LEVEL + 0.04});
  #endif
  vec4 mv=viewMatrix*vec4(p,1.);
  depth=-mv.z;
  gl_Position=projectionMatrix*mv;
}`;
const fragment =
  common +
  `
uniform vec3 mist;
uniform vec4 wake;
uniform float feetUnder;
float random2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(random2(i),random2(i+vec2(1,0)),f.x),mix(random2(i+vec2(0,1)),random2(i+1.),f.x),f.y);
}
void main() {
  float stream=0.;
  #ifdef BANK
    stream=streamAt(field);
    // A thin band of pulp catches on the ground just above the water.
    float shoreMark=(1.-smoothstep(.015,.16,abs(column+.06)))*tide;
    if(stream<.04 && shoreMark<.11) discard;
  #else
    if(tide<.01 || column<-.025) discard;
  #endif
  vec2 dir=(field-eye.xy)/max(1.,length(field-eye.xy));
  vec2 p=field+dir*clock*.41;
  float curl=noise2(p*.17+vec2(clock*.035,-clock*.026));
  vec2 swirl=vec2(curl,noise2(p*.26+curl*2.3));
  float band=noise2(p*vec2(.48,.72)+swirl*3.);
  float scum=noise2(p*.99+swirl*2.6+vec2(0.,clock*.11));
  float grit=noise2(field*3.4+clock*.21);
  float vein=abs(fract(3.3*band+1.9*curl+grit*.18)-.5)*2.;
  vec3 ink=mix(vec3(.13,.105,.115),vec3(.31,.255,.118),smoothstep(.21,.66,band));
  ink=mix(ink,vec3(.40,.39,.20),smoothstep(.48,.76,curl)*.73);
  ink=mix(ink,vec3(.38,.26,.38),smoothstep(.65,.98,vein)*.54);
  ink=mix(ink,vec3(.65,.61,.36),smoothstep(.58,.76,scum)*smoothstep(.58,.87,vein)*.86);
  // The two broken lines of foam run around the hillside at the surface elevation.
  float fringe=column+.055*sin(dot(field,vec2(1.65,-1.2))-clock*1.7)+.04*(curl-.5);
  float lace=1.-smoothstep(.038,.14,abs(fringe-.06));
  float raft=1.-smoothstep(.04,.19,abs(fringe-.39-.12*scum));
  ink=mix(ink,vec3(.83,.79,.55),clamp(lace*(.56+.4*grit)+raft*smoothstep(.32,.75,scum)*.65,0.,.93));
  float ridge=pow(max(0.,sin(band*34.+scum*4.+clock*.55+grit*.7)),13.);
  ink+=vec3(.15,.14,.085)*ridge*(.35+grit*.65);
  float islands=smoothstep(.54,.68,scum+.22*grit-.17)+.12*grit;
  ink=mix(ink,vec3(.54,.50,.30),clamp(islands,0.,1.)*.4);
  vec2 delta=field-wake.xy, travel=wake.zw;
  float speed=length(travel);
  vec2 dirWake=travel/max(.01,speed);
  float behind=-dot(delta,dirWake), across=abs(delta.x*dirWake.y-delta.y*dirWake.x);
  float vShape=exp(-abs(across-(.23+max(behind,0.)*.38))*8.)*smoothstep(-.2,.25,behind)*(1.-smoothstep(.5,3.3,behind));
  float foot=exp(-2.4*abs(length(delta)-(.46+.12*sin(clock*5.))))*.5;
  float distress=exp(-10.*abs(length(delta)-mod(clock*.92,1.65)))*smoothstep(.65,1.8,feetUnder);
  ink=mix(ink,vec3(.78,.73,.50),clamp((vShape*min(1.,speed*.23)+foot*.24+distress*.71)
    *smoothstep(-.22,.14,feetUnder),0.,.93));
  #ifdef BANK
    if(stream<.04) ink=mix(vec3(.20,.18,.12),vec3(.56,.49,.30),smoothstep(.50,.84,grit+scum*.20));
  #endif
  ink=mix(ink,mist,smoothstep(28.,97.,depth)*.78);
  gl_FragColor=vec4(ink,.99);
}`;

export function makeEffluent(world: FrontierWorld) {
  const verts = new Float32Array((cells + 1) ** 2 * 3);
  const indices = [];
  for (let z = 0; z < cells; z++)
    for (let x = 0; x < cells; x++) {
      const a = z * (cells + 1) + x,
        b = a + 1,
        c = a + cells + 1,
        d = c + 1;
      if ((x + z) % 2) indices.push(a, c, b, b, c, d);
      else indices.push(a, c, d, a, d, b);
    }
  const geo = new T.BufferGeometry();
  const attribute = new T.BufferAttribute(verts, 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', attribute);
  geo.setIndex(indices);
  const uniforms = {
    clock: { value: 0 },
    eye: { value: new T.Vector3() },
    basin: { value: new T.Vector3() },
    tide: { value: 0 },
    stage: { value: WATER_LEVEL },
    channel: { value: new T.Vector4() },
    wake: { value: new T.Vector4() },
    feetUnder: { value: 0 },
    press: { value: 0 },
    mist: { value: new T.Color(0.63, 0.68, 0.59) },
  };
  const shader = { uniforms, vertexShader: vertex, fragmentShader: fragment };
  const pool = new T.Mesh(geo, new T.ShaderMaterial(shader));
  const bank = new T.Mesh(geo, new T.ShaderMaterial({ ...shader, defines: { BANK: 1 } }));
  const mesh = new T.Group();
  pool.frustumCulled = bank.frustumCulled = false;
  pool.renderOrder = 1;
  bank.renderOrder = 2;
  mesh.add(pool, bank);
  const channel = uniforms.channel.value;
  let gridX = Infinity,
    gridZ = Infinity,
    lastPress: FrontierEntity | undefined;
  function updateBed() {
    const x0 = Math.floor(world.player.x / 7) * 7 - (cells * pitch) / 2;
    const z0 = Math.floor(world.player.z / 7) * 7 - (cells * pitch) / 2;
    if (x0 === gridX && z0 === gridZ) return;
    gridX = x0;
    gridZ = z0;
    for (let z = 0; z <= cells; z++)
      for (let x = 0; x <= cells; x++) {
        const px = x0 + x * pitch,
          pz = z0 + z * pitch;
        attribute.setXYZ(z * (cells + 1) + x, px, world.heightAt(px, pz), pz);
      }
    attribute.needsUpdate = true;
  }
  function updatePress() {
    let mill: FrontierEntity | undefined;
    let nearest = 36 ** 2;
    for (const e of world.entities) {
      if (e.kind !== 'landmark' || e.variant !== 'delta' || e.state === 'repaired') continue;
      const d = (e.pos.x - world.player.x) ** 2 + (e.pos.z - world.player.z) ** 2;
      if (d < nearest) {
        nearest = d;
        mill = e;
      }
    }
    uniforms.press.value = mill ? 1 : 0;
    if (mill && mill !== lastPress) {
      const { x, z } = mill.pos;
      let ex = x + 6,
        ez = z - 3,
        lowest = world.heightAt(ex, ez);
      for (let i = 0; i < 28; i++) {
        const a = (Math.PI * 2 * i) / 28;
        const px = x + Math.cos(a) * 9,
          pz = z + Math.sin(a) * 9,
          h = world.heightAt(px, pz);
        if (h < lowest) {
          lowest = h;
          ex = px;
          ez = pz;
        }
      }
      channel.set(x, z, ex, ez);
    }
    lastPress = mill;
  }
  // Floating paper uses the simulation's absolute water level. Only the press film follows the bed.
  function sample(x: number, z: number, time: number) {
    const w =
      0.46 * Math.sin(x * 0.61 + z * 0.34 - time * 1.05) +
      0.33 * Math.sin(z * 0.91 - time * 0.78) +
      0.21 * Math.sin(x * 1.62 + z * 0.73 + time * 0.62);
    const dx = channel.z - channel.x,
      dz = channel.w - channel.y;
    const u = T.MathUtils.clamp(
      ((x - channel.x) * dx + (z - channel.y) * dz) / Math.max(0.001, dx * dx + dz * dz),
      0,
      1
    );
    const distance = Math.hypot(x - channel.x - u * dx, z - channel.y - u * dz);
    const outfall = (1 - T.MathUtils.smoothstep(distance, 0.32, 0.45 + u * 1.35)) * uniforms.press.value;
    const bed = world.heightAt(x, z);
    const level = world.surge.floodHeightAt(x, z);
    const column = level - bed;
    const wet = uniforms.tide.value > 0.01 ? T.MathUtils.smoothstep(column, -0.025, 0.35) : 0;
    const film = Math.max(bed, WATER_LEVEL + 0.035) + 0.025 + outfall * (0.16 + 0.035 * w);
    const poolY = Math.max(
      level + 0.03 + 0.065 * w * T.MathUtils.clamp(column + 0.18, 0, 1),
      WATER_LEVEL + 0.04
    );
    return { wet: Math.max(wet, outfall), y: Math.max(film, poolY) };
  }
  return {
    mesh,
    channel,
    sample,
    get hasPress() {
      return !!lastPress;
    },
    update(time: number) {
      updateBed();
      updatePress();
      const s = world.surge,
        eye = s.circle;
      uniforms.eye.value.set(eye.x, eye.z, eye.radius);
      uniforms.basin.value.set(s.basin.x, s.basin.z, s.basin.radius);
      uniforms.clock.value = time;
      uniforms.stage.value = s.waterLevel;
      const p = world.player;
      uniforms.wake.value.set(p.x, p.z, p.vx, p.vz);
      uniforms.feetUnder.value = s.floodHeightAt(p.x, p.z) - p.y;
      uniforms.tide.value = s.strength;
      pool.visible = s.strength > 0.01;
      mesh.visible = s.strength > 0.01 || !!lastPress;
    },
    dispose() {
      geo.dispose();
      pool.material.dispose();
      bank.material.dispose();
    },
  };
}
