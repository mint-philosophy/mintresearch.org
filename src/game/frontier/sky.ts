import * as T from 'three';
import { hash } from './terrain';
import type { Weather } from './weather';

// Keep the same light vector for the atmospheric halo, ridge relief and shadows.
export const sunlight = new T.Vector3(0.19, 0.48, -0.98).normalize();
const domeShader = `
  varying vec3 ray;
  uniform sampler2D field;
  uniform vec3 sun;
  uniform float epoch;
  uniform float storm;

  // Intersect an inclined ring plane and the sphere separately so the near
  // arcs cross the lit surface and the far arcs disappear behind its limb.
  vec3 satellite(vec3 d, vec3 sky) {
    vec3 axis = normalize(vec3(.642, .258, -.766));
    vec3 east = normalize(cross(axis, vec3(0.,1.,0.)));
    vec2 p = vec2(dot(d,east),dot(d, cross(east,axis))) / .111;
    if (dot(axis,d)<.91 || dot(p,p)>9.) return sky;
    p = mat2(.932,-.362,.362,.932)*p;
    float r = length(p);
    float ring = length(p*vec2(1.,4.85));
    float limb = sqrt(max(0.,1.-r*r));
    float face = smoothstep(.0, .035, 1.-r);
    float light = dot(vec3(p,limb),vec3(-.82,.46,.26));
    vec2 uv = vec2(atan(p.x,max(.01,limb))*.12-epoch*.00025,p.y*.42+limb*.065);
    float storms = texture2D(field,uv*vec2(1.5,3.)).g;
    float bands = texture2D(field,uv*vec2(.32,2.2)+storms*.04).g;
    bands += .08*sin(uv.y*210.+storms*2.)+.03*cos(uv.y*560.);
    vec3 gas = mix(vec3(.46,.67,.8),vec3(1.,.9,.73),smoothstep(.22,.75,bands));
    gas = mix(gas,vec3(1.,.985,.94),.41+.22*light);
    sky = mix(sky,gas,face*(.36+.62*smoothstep(-.24,.75,light)));
    sky += vec3(.42,.64,.84)*exp(-abs(r-1.)*52.)*(.4+.38*light);
    float front = 1.-face*step(0.,p.y);
    float radial = smoothstep(1.17,1.24,ring)*(1.-smoothstep(2.3,2.55,ring));
    float dust = .37 + .21*sin(ring*47.)+.12*sin(ring*193.)+.16*sin(ring*15.);
    dust *= 1.-.98*smoothstep(1.64,1.67,ring)*(1.-smoothstep(1.72,1.76,ring));
    dust += .45*exp(-abs(ring-2.23)*120.);
    return mix(sky,vec3(1.,.935,.8),front*radial*dust);
  }

  float cloud(vec2 p) {
    vec2 curl = texture2D(field,p*2.2).ga-.5;
    return texture2D(field,p+curl*.037).g*.76+texture2D(field,3.84*p+curl*.04).g*.24;
  }
  void main() {
    vec3 d=normalize(ray);
    float y=max(0.,d.y);
    float glare=distance(d,sun);
    float warm=exp(-glare*2.);
    vec3 col=mix(vec3(.99,.9,.735),vec3(.20,.67,.87),smoothstep(-.025,.28,y));
    col=mix(col,vec3(.035,.234,.55),smoothstep(.105,.71,y));
    col += warm * vec3(.88,.37,.115);
    col = satellite(d,col);
    vec2 uv = d.xz/(y+.11);
    vec2 p = uv*vec2(.071,.11) + vec2(epoch*.00092,.43);
    float wisps=texture2D(field,uv*vec2(.08,.51)+epoch*.00076).g;
    col=mix(col,vec3(.985,.95,.91),.19*smoothstep(.46,.76,wisps));
    float shade=cloud(p);
    float sunward=cloud(p+sun.xz*.014+vec2(.002,0.));
    float density=smoothstep(.54-.04*storm,.67-.04*storm,shade);
    vec3 vapor=mix(vec3(.60,.73,.84),vec3(1.,.972,.892),clamp(.52+4.2*(shade-sunward)+warm,0.,1.));
    vapor+=vec3(.21,.15,.08)*(1.-smoothstep(.5,.61,shade));
    col=mix(col,vapor,density*smoothstep(.025,.145,y)*.91);
    col+=vec3(1.,.88,.65)*(.32*exp(-glare*9.)+.52*exp(-glare*44.)+1.-smoothstep(.021,.023,glare));
    col=mix(col,col*vec3(.7,.69,.81)+vec3(.12,.055,.035),storm*.7);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    gl_FragColor=vec4(col+(grain-.5)/255.,1.);
  }`;

// A periodic ridged height function over the full azimuth. The last vertex
// shares samples with the first even for seeds with a peak due north.
function folds(seed: number, u: number, v: number, period: number) {
  const x = u * period,
    i = Math.floor(x),
    j = Math.floor(v);
  const a = x - i,
    b = v - j;
  const left = ((i % period) + period) % period,
    right = (left + 1) % period;
  return (
    (1 - b) * ((1 - a) * hash(seed, left, j) + a * hash(seed, right, j)) +
    b * ((1 - a) * hash(seed, left, j + 1) + a * hash(seed, right, j + 1))
  );
}

function range(seed: number, far: boolean) {
  const cols = far ? 1024 : 768,
    rows = far ? 40 : 24;
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const sunlit = new T.Color(far ? '#e5c49d' : '#9caa94');
  const shade = new T.Color(far ? '#4f7296' : '#396c7a');
  const snow = new T.Color('#fff4dc'),
    ice = new T.Color('#b6d1e1');
  const haze = new T.Color(far ? '#efdcc7' : '#b4d9d6');
  const radius = far ? 246 : 129;
  const length = far ? 13 : 17;
  const peaks = Array.from({ length }, (_, i) => ({
    u: (i + 0.15 + 0.7 * hash(seed + 471, i, 5)) / length,
    width: (0.61 + hash(seed + 67, i, 2) * 0.64) / length,
    height: (far ? 0.121 : 0.036) + (far ? 0.12 : 0.081) * hash(seed, i, 23),
  }));
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    for (let i = 0; i < cols; i++) {
      const u = i / cols,
        a = u * Math.PI * 2;
      const s = u + 0.026 * (1 - t) * (folds(seed + 11, u, 1, 17) - 0.5);
      let ridge = 0;
      for (let k = 0; k < 6; k++) {
        const scale = 1 << k;
        const v = folds(seed + 13 * k, s + 0.015 * t, (1 - t) * 1.5 * scale, 34 * scale);
        ridge += (0.61 / scale ** 0.84) * (1 - Math.abs(2 * v - 1));
      }
      let crest = 0;
      for (const peak of peaks) {
        const angle = Math.abs(s - peak.u);
        const dist = Math.min(angle, 1 - angle) / peak.width;
        crest = Math.max(crest, peak.height * Math.max(0, 1 - dist));
      }
      // Leave a pass beneath the planet, flanked by two high granite horns.
      const pass = Math.exp(-(((s - 0.388) / 0.047) ** 2));
      if (far)
        crest = Math.max(
          crest,
          0.264 * Math.max(0, 1 - Math.abs(s - 0.461) * 14),
          0.319 * Math.max(0, 1 - Math.abs(s - 0.29) * 16)
        );
      const r = radius * (0.57 + 0.43 * t + 0.135 * (ridge - 0.53) + 0.04 * Math.sin(a * 9));
      const height = (far ? 0.041 : 0.033) + crest * (1 - 0.74 * pass);
      const h =
        radius * (Math.pow(t, 1.2) * height + (0.092 * ridge - 0.049) * (far ? 1 : 0.66) - 0.09 * (1 - t));
      positions.push(Math.sin(a) * r, h, Math.cos(a) * r);
      if (j < rows) {
        const x = i + j * cols,
          y = ((i + 1) % cols) + j * cols;
        indices.push(x, x + cols, y, y, x + cols, y + cols);
      }
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  const normal = new T.Vector3(),
    paint = new T.Color();
  for (let i = 0; i < positions.length / 3; i++) {
    const h = positions[i * 3 + 1] / radius;
    normal.fromBufferAttribute(mesh.attributes.normal, i);
    const light = T.MathUtils.smoothstep(normal.dot(sunlight), -0.1, 0.65);
    const high = h + 0.081 * normal.y + hash(seed, i, 0) * 0.036;
    const frost = far ? T.MathUtils.smoothstep(high, 0.249, 0.279) : 0;
    paint.copy(shade).lerp(sunlit, light * 0.86);
    if (frost) paint.lerp(light > 0.37 ? snow : ice, frost);
    paint.lerp(haze, 1 - T.MathUtils.smoothstep(h, -0.025, far ? 0.172 : 0.115) * 0.95);
    colors.push(paint.r, paint.g, paint.b);
  }
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  mesh.deleteAttribute('normal');
  return new T.Mesh(mesh, new T.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
}

export function createSky(seed: number, weather: Weather) {
  const dome = new T.Mesh(
    new T.SphereGeometry(430, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: { ...weather, sun: { value: sunlight } },
      vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: domeShader,
    })
  );
  // Draw the sky behind opaque surfaces. Early depth rejection skips expensive
  // atmospheric shading where the land and mountains already cover the sky.
  dome.renderOrder = 4;
  const massif = range(seed + 83, true);
  const foothills = range(seed + 122, false);
  const group = new T.Group();
  group.add(dome, massif, foothills);
  return {
    group,
    update(camera: T.Vector3) {
      dome.position.copy(camera);
      // Bounded parallax keeps the distant ranges outside the streamed terrain.
      const x = Math.sin(camera.x / 81),
        z = Math.sin(camera.z / 81);
      massif.position.set(camera.x - x * 5, 0, camera.z - z * 5);
      foothills.position.set(camera.x - x * 11, 0, camera.z - z * 11);
    },
  };
}
