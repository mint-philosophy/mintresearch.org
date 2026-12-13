import * as T from 'three';
import {
  biome,
  CHUNK_SIZE,
  elevation,
  ridgesNear,
  STARTER_SITES,
  TERRAIN_STEPS,
  WATER_LEVEL,
} from './terrain';
import type { HighGround, Vec3 } from './terrain';
import { populateBotany } from './botany';
import type { Weather } from './weather';

const colors = {
  station: new T.Color('#83ae50'),
  delta: new T.Color('#46977a'),
  exchange: new T.Color('#c29e56'),
  compute: new T.Color('#73a689'),
  canopy: new T.Color('#50924e'),
  uplands: new T.Color('#98ad63'),
};

function groundMaterial(weather: Weather, footprints: T.Vector4[]) {
  const earth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  earth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, weather);
    shader.uniforms.footprints = { value: footprints };
    shader.vertexShader =
      'attribute vec2 track; varying vec2 trail; varying vec3 site;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        trail = track;
        site = position;
      `
      );
    // All sample coordinates are in world metres so the painted layers, wind
    // shadows and rock strata join up when a neighbouring chunk arrives.
    shader.fragmentShader =
      `
      varying vec3 site;
      varying vec2 trail;
      uniform sampler2D field;
      uniform float epoch;
      uniform vec4 footprints[12];
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 q = site.xz;
      vec4 heath = texture2D(field,q*.015);
      vec4 soil = texture2D(field,q*.087);
      vec4 grit = texture2D(field,q*.64);
      vec4 pebble = texture2D(field,q*.29+soil.ga*.012);
      float scree = smoothstep(.67,.78,pebble.a)*smoothstep(.34,.54,soil.g);
      float strata = texture2D(field,vec2(q.x+q.y,site.y*5.+soil.g)*.06).g;
      float tilt = trail.y + .21*(soil.a-.5) + .26*(heath.g-.5);
      float stone = smoothstep(.35,.74,tilt);
      float margin = trail.x + .29*(soil.a-.5) + .16*(grit.a-.5) + .5*(heath.g-.5);
      float path = 1.-smoothstep(.52,1.09,margin);
      float bank = 1.-smoothstep(-1.57,-.68,site.y+.27*(soil.g-.5));
      vec3 pasture = mix(diffuseColor.rgb*.56, diffuseColor.rgb*vec3(1.54,1.22,.83),smoothstep(.22,.71,heath.g));
      pasture *= .82 + soil.g*.36;
      pasture = mix(pasture,vec3(.42,.43,.085),smoothstep(.68,.8,soil.g)*.55);
      vec3 cliff = mix(vec3(.125,.128,.146),vec3(.57,.455,.325),smoothstep(.2,.74,strata));
      vec3 sand = mix(vec3(.41,.214,.095),vec3(.84,.574,.269),soil.g);
      vec3 pigment = mix(pasture,cliff,stone);
      pigment = mix(pigment,sand, max(path*.95,bank));
      pigment *= 1. - .17*smoothstep(.65,.93,margin)*(1.-smoothstep(.93,1.42,margin));
      pigment *= .79 + .22*grit.a + .19*grit.r;
      pigment = mix(pigment,cliff*1.34,scree*.7);
      float shadows = texture2D(field,q*.004+vec2(-epoch*.0017,.2)).g;
      float contact = 0.;
      for(int i=0;i<12;i++){
        vec2 delta = q - footprints[i].xy;
        float fade = max(0.,1.-dot(delta,delta)*footprints[i].z);
        contact = max(contact,fade*fade*footprints[i].w);
      }
      diffuseColor.rgb = pigment*(.70+.30*smoothstep(.25,.53,shadows))*(1.-contact);
    `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec3 relief = vec3(grit.a-.5,0.,soil.a-.5);
      normal=normalize(normal+mat3(viewMatrix)*relief*(.095+.26*stone+.18*scree));
    `
        );
  };
  return earth;
}

function riverMaterial(weather: Weather) {
  return new T.ShaderMaterial({
    uniforms: weather,
    vertexShader: `
      varying vec3 bed;
      void main() {
        bed=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position.x,${WATER_LEVEL + 0.015},position.z,1.);
      }`,
    fragmentShader: `
      varying vec3 bed;
      uniform sampler2D field;
      uniform float epoch;
      void main(){
        float depth=${WATER_LEVEL + 0.015}-bed.y;
        if(depth<0.) discard;
        vec2 p=bed.xz;
        vec3 view=normalize(cameraPosition-vec3(p.x,${WATER_LEVEL},p.y));
        float t=epoch;
        vec4 pool=texture2D(field,p*.068+vec2(.0,-.007*t));
        vec4 flow=texture2D(field,p*vec2(.145,.29)+pool.ga*.035+vec2(-.008*t,-.03*t));
        vec3 norm=normalize(vec3(.25*(pool.a-.5),1.,.34*(flow.a-.5)));
        vec3 reflected=reflect(-view,norm);
        float sky=smoothstep(.055,.22,reflected.y);
        vec3 lake=mix(vec3(.26,.79,.695),vec3(.038,.37,.49),smoothstep(0.,1.4,depth));
        lake=mix(lake,mix(vec3(.15,.405,.41),vec3(.78,.92,.96),sky),.75*pow(1.-max(0.,dot(norm,view)),2.));
        float ripples=sin(27.*depth+9.*flow.g-t*2.);
        float white=smoothstep(.74,1.,ripples)*(1.-smoothstep(.0,.56,depth));
        float glitter=pow(max(.0,dot(reflected,normalize(vec3(.19,.48,-.98)))),88.);
        lake+=vec3(.95,.845,.61)*(glitter+.24*smoothstep(.68,.84,flow.a));
        lake=mix(lake,vec3(.98,1.,.92),clamp(white*.8+1.-smoothstep(.02,.135,depth),0.,1.));
        lake=mix(lake,vec3(.72,.86,.87),smoothstep(23.,92.,distance(cameraPosition,bed))*.75);
        gl_FragColor=vec4(lake,1.);
      }`,
  });
}

function pathDistance(x: number, z: number) {
  return Math.min(
    ...STARTER_SITES.map((site) => {
      const f = Math.max(0, Math.min(1, (x * site.x + z * site.z) / (site.x * site.x + site.z * site.z)));
      return Math.hypot(x - site.x * f - Math.sin(f * 6) * 1.3, z - site.z * f);
    })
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

// Cache one extra row on each edge so the normals are identical on either
// side of a chunk seam. Flood and river share the same alternating diagonals.
export function createLandscape(seed: number, weather: Weather) {
  const contacts = Array.from({ length: 12 }, () => new T.Vector4());
  function shadows(p: Vec3, cast: T.Object3D[]) {
    // A short contact shadow beneath the cast follows the exact triangulated
    // surface, including the break in slope along the waterline.
    let count = 0;
    const shade = (where: Vec3, radius: number) => {
      if (count === contacts.length || Math.abs(where.x - p.x) > 12 || Math.abs(where.z - p.z) > 12) return;
      const gap = Math.max(0, where.y - elevation(seed, where.x, where.z));
      contacts[count++].set(where.x, where.z, 1 / (radius + 0.21 * gap) ** 2, 0.52 / (1 + gap));
    };
    shade(p, 0.7);
    for (const group of cast) if (group.visible) shade(group.position, 0.57);
    for (; count < contacts.length; count++) contacts[count].w = 0;
  }
  const earth = groundMaterial(weather, contacts),
    water = riverMaterial(weather);
  const grid = TERRAIN_STEPS,
    spacing = CHUNK_SIZE / grid;
  const pitch = grid + 3,
    heights = new Float32Array(pitch * pitch);
  const index: number[] = [];
  for (let j = 0; j < grid; j++)
    for (let i = 0; i < grid; i++) {
      const a = j * (grid + 1) + i,
        b = a + 1,
        c = a + grid + 1,
        d = c + 1;
      if ((i + j) % 2) index.push(a, c, b, b, c, d);
      else index.push(a, c, d, a, d, b);
    }
  const normal = new T.Vector3();
  function chunk(cx: number, cz: number) {
    const group = new T.Group(),
      x0 = cx * CHUNK_SIZE,
      z0 = cz * CHUNK_SIZE;
    const ridges = ridgesNear(seed, x0 + CHUNK_SIZE * 0.5, z0 + CHUNK_SIZE * 0.5, CHUNK_SIZE * 1.12);
    const distance = (x: number, z: number) => Math.min(pathDistance(x, z), ridgePathDistance(x, z, ridges));
    const positions: number[] = [],
      shades: number[] = [],
      normals: number[] = [],
      trail: number[] = [];
    let wet = false;
    for (let j = 0; j < pitch; j++)
      for (let i = 0; i < pitch; i++)
        heights[j * pitch + i] = elevation(seed, x0 + (i - 1) * spacing, z0 + (j - 1) * spacing);
    for (let j = 0; j <= grid; j++)
      for (let i = 0; i <= grid; i++) {
        const k = (j + 1) * pitch + i + 1,
          x = x0 + i * spacing,
          z = z0 + j * spacing,
          y = heights[k];
        if (y < WATER_LEVEL + 0.015) wet = true;
        positions.push(x, y, z);
        normal
          .set(heights[k - 1] - heights[k + 1], 2 * spacing, heights[k - pitch] - heights[k + pitch])
          .normalize();
        normals.push(normal.x, normal.y, normal.z);
        const tone = colors[biome(seed, x, z)];
        shades.push(tone.r, tone.g, tone.b);
        trail.push(Math.min(3, distance(x, z)), Math.sqrt(1 - normal.y ** 2));
      }
    const geo = new T.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute('track', new T.Float32BufferAttribute(trail, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
    const tile = new T.Mesh(geo, earth);
    tile.receiveShadow = true;
    group.add(tile);
    if (wet) group.add(new T.Mesh(geo, water));
    populateBotany(group, seed, cx, cz, distance, geo);
    group.userData.dispose = () => {
      group.userData.disposeBotany();
      geo.dispose();
    };
    return group;
  }
  return {
    chunk,
    shadows,
    dispose() {
      earth.dispose();
      water.dispose();
    },
  };
}
