import * as T from 'three';
import { CHUNK_SIZE, WATER_LEVEL } from './terrain';
import type { FrontierWorld } from './world';
import type { FrontierEntity } from './types';

// The terrain mesh and the effluent share their triangle spacing. The crest can climb the banks
// without sheets intersecting the bank or a sheet of water showing through an uphill refuge.
const cells = 88;
const pitch = CHUNK_SIZE / 16;
const common = `
uniform float clock;
uniform vec3 eye;
uniform vec3 basin;
uniform float tide;
uniform vec4 channel;
uniform float press;
float wave(vec2 p) {
  return .46*sin(p.x*.61+p.y*.34-clock*1.05)+.33*sin(p.y*.91-clock*.78)+.21*sin(p.x*1.62+p.y*.73+clock*.62);
}
float boundary(vec2 p) {
  return length(p-eye.xy)-eye.z + wave(p)*.57;
}
float outfall(vec2 p) {
  vec2 axis=channel.zw-channel.xy;
  float t=clamp(dot(p-channel.xy,axis)/max(.001,dot(axis,axis)),0.,1.);
  float d=length(p-mix(channel.xy,channel.zw,t));
  return (1.-smoothstep(.32,.45+t*1.35,d))*press;
}
float wetness(vec2 p) {
  float catchment=1.-smoothstep(basin.z,basin.z+15.,length(p-basin.xy));
  return max(tide*catchment*smoothstep(-.28,1.7,boundary(p)),outfall(p));
}
float surfaceLift(vec2 p) {
  float w=wetness(p), lip=exp(-abs(boundary(p)-.92)*.72)*tide;
  return .035+w*(.32+.12*wave(p))+lip*.53;
}
`;
const vertex =
  `
varying vec2 field;
varying float depth;
` +
  common +
  `
void main() {
  vec3 p=position;
  field=p.xz;
  p.y+=surfaceLift(field);
  vec4 mv=viewMatrix*vec4(p,1.);
  depth=-mv.z;
  gl_Position=projectionMatrix*mv;
}`;
const fragment =
  `
varying vec2 field;
varying float depth;
uniform vec3 mist;
uniform vec4 wake;
` +
  common +
  `
float random2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(random2(i),random2(i+vec2(1,0)),f.x),mix(random2(i+vec2(0,1)),random2(i+1.),f.x),f.y);
}
void main() {
  float wet=wetness(field);
  if(wet<.045) discard;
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
  float cap=1.-smoothstep(.12,1.4,abs(boundary(field)-(.65+curl*.5)));
  float edge=max(cap*tide, (1.-smoothstep(.19,.60,wet)));
  ink=mix(ink,vec3(.82,.77,.53),edge*(.49+.36*grit));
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
  ink=mix(ink,vec3(.78,.73,.50),clamp(vShape*min(1.,speed*.23)+foot*.24,0.,.93));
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
    channel: { value: new T.Vector4() },
    wake: { value: new T.Vector4() },
    press: { value: 0 },
    mist: { value: new T.Color(0.63, 0.68, 0.59) },
  };
  const material = new T.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment });
  const mesh = new T.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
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
        attribute.setXYZ(z * (cells + 1) + x, px, Math.max(world.heightAt(px, pz), WATER_LEVEL + 0.024), pz);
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
  // The same crest profile used by the shader supports papers, bubbles and foam on the CPU.
  function sample(x: number, z: number, time: number) {
    const eye = world.surge.circle;
    const w =
      0.46 * Math.sin(x * 0.61 + z * 0.34 - time * 1.05) +
      0.33 * Math.sin(z * 0.91 - time * 0.78) +
      0.21 * Math.sin(x * 1.62 + z * 0.73 + time * 0.62);
    const front = Math.hypot(x - eye.x, z - eye.z) - eye.radius + w * 0.57;
    const dx = channel.z - channel.x,
      dz = channel.w - channel.y;
    const u = T.MathUtils.clamp(
      ((x - channel.x) * dx + (z - channel.y) * dz) / Math.max(0.001, dx * dx + dz * dz),
      0,
      1
    );
    const distance = Math.hypot(x - channel.x - u * dx, z - channel.y - u * dz);
    const outfall = (1 - T.MathUtils.smoothstep(distance, 0.32, 0.45 + u * 1.35)) * uniforms.press.value;
    const basin = world.surge.basin;
    const catchment =
      1 - T.MathUtils.smoothstep(Math.hypot(x - basin.x, z - basin.z), basin.radius, basin.radius + 15);
    const wet = Math.max(
      uniforms.tide.value * catchment * T.MathUtils.smoothstep(front, -0.28, 1.7),
      outfall
    );
    const lip = Math.exp(-Math.abs(front - 0.92) * 0.72) * uniforms.tide.value;
    return {
      wet,
      y: Math.max(world.heightAt(x, z), WATER_LEVEL + 0.024) + 0.035 + wet * (0.32 + 0.12 * w) + lip * 0.53,
    };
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
      const p = world.player;
      uniforms.wake.value.set(p.x, p.z, p.vx, p.vz);
      uniforms.tide.value = s.strength;
      mesh.visible = s.strength > 0.01 || !!lastPress;
    },
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
}
