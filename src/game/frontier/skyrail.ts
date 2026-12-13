import * as T from 'three';
import { hash } from './terrain';

// The survey line repeats on a much larger grid than the walkable terrain.
// Warp the guideway, arches and carriages with the same continuous curve so
// the train stays on its rails as the visible sections follow the camera.
export function createSkyrail(seed: number) {
  const group = new T.Group();
  const clock = { value: 0 };
  const brass = '#eb9943',
    shell = '#fff8dc',
    steel = '#395764',
    glass = '#143247',
    strip = '#94fff1';
  const up = new T.Vector3(0, 1, 0);
  const vertices: number[] = [],
    colors: number[] = [];
  function add(shape: T.BufferGeometry, paint: string, x: number, y: number, z: number) {
    const c = new T.Color(paint);
    const geo = shape.index ? shape.toNonIndexed() : shape;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      vertices.push(pos.getX(i) + x, pos.getY(i) + y, pos.getZ(i) + z);
      colors.push(c.r, c.g, c.b);
    }
    if (geo !== shape) geo.dispose();
    shape.dispose();
  }
  function span(x: number, y: number, w: number, h: number, col: string, len = 32) {
    add(new T.BoxGeometry(w, h, len, 1, 1, Math.ceil(len / 2)), col, x, y, 0);
  }
  function strut(
    x: number,
    y: number,
    z: number,
    top: number,
    height: number,
    depth: number,
    width: number,
    col: string
  ) {
    const axis = new T.Vector3(top - x, height - y, depth - z);
    const geo = new T.CylinderGeometry(width, width * 1.15, axis.length(), 7);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()));
    add(geo, col, (x + top) / 2, (y + height) / 2, (z + depth) / 2);
  }
  function finish(moving: boolean, count: number) {
    const geo = new T.InstancedBufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    vertices.length = colors.length = 0;
    geo.instanceCount = count * 2;
    const material = new T.ShaderMaterial({
      vertexColors: true,
      uniforms: { clock, phase: { value: hash(seed, 43, 71) * Math.PI * 2 } },
      defines: { COUNT: count, ...(moving ? { TRAIN: 1 } : {}) },
      vertexShader: `
        uniform float phase;
        uniform float clock;
        varying vec3 paint;
        varying vec3 point;
        void main(){
          float r=floor((cameraPosition.x-50.)/168.)+float(gl_InstanceID / COUNT);
          float dir=mod(r,2.)*2.-1.;
          float lane=50.+r*168.;
          float section=float(gl_InstanceID%COUNT);
          vec3 p=position;
          #ifdef TRAIN
            float arrival=clock*dir*11.-27.;
            float repeat=round((cameraPosition.z-arrival)/288.)*288.;
            p.z=arrival+repeat+dir*(p.z-section*5.2);
          #else
            p.z+=32.*(round(cameraPosition.z/32.)+section-5.);
          #endif
          float theta=p.z*.032+phase+r;
          p.x+=lane+9.*sin(theta);
          p.y+=15.2+1.3*cos(theta);
          point=p;
          float sun=max(0.,dot(normal,normalize(vec3(.13,.58,-.9))));
          paint=color*(.63+.47*sun+.28*normal.y);
          if(color.g>.95 && color.r<.5)paint=color*1.45;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec3 paint;
        varying vec3 point;
        void main(){
          float d=distance(point,cameraPosition);
          float edge=smoothstep(80.,122.,d);
          if(edge>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
          vec3 tone=mix(paint,vec3(.52,.76,.83),.86*smoothstep(6.,114.,d));
          gl_FragColor=vec4(tone,1.);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(geo, material);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  span(0, -0.38, 1.26, 0.6, steel);
  span(0, -0.095, 2.24, 0.22, shell);
  span(0, -0.62, 1.52, 0.09, strip);
  span(0, 0.064, 1.94, 0.11, brass);
  for (const sign of [-1, 1]) {
    strut(0.42 * sign, -1.7, 0, 1.5 * sign, -0.16, 0, 0.16, shell);
    strut(0, -6, 0, 0, -0.53, sign * 5, 0.17, shell);
    strut(0, -4.9, 0, 0, -0.59, sign * 7.5, 0.075, brass);
  }
  add(new T.CylinderGeometry(0.42, 0.79, 21, 10), steel, 0, -11, 0);
  add(new T.CylinderGeometry(0.78, 0.49, 3, 10), shell, 0, -3.4, 0);
  for (const [y, w] of [
    [-4.8, 0.61],
    [-2, 0.86],
    [-1.6, 0.77],
  ])
    add(new T.CylinderGeometry(w, w, 0.18, 12), brass, 0, y, 0);
  add(new T.TorusGeometry(2.49, 0.139, 6, 44), shell, 0, 1.18, 0);
  add(new T.TorusGeometry(2.27, 0.06, 5, 44), strip, 0, 1.18, 0);
  add(new T.BoxGeometry(0.35, 0.22, 0.36), brass, 0, 3.7, 0);
  finish(false, 11);

  // Streamlined pearl shells and tinted panoramic glazing.
  for (const [y, xScale, yScale, zScale, col] of [
    [1.04, 0.87, 0.84, 2.68, shell],
    [1.12, 0.92, 0.63, 2.57, glass],
    [1.59, 0.69, 0.37, 2.31, shell],
  ] as const) {
    add(new T.SphereGeometry(1, 14, 8).scale(xScale, yScale, zScale), col, 0, y, 0);
  }
  span(0, 0.53, 1.38, 0.29, shell, 4.1);
  span(0, 0.25, 1.24, 0.14, steel, 4.2);
  for (const sign of [-1, 1]) {
    span(sign * 0.839, 0.81, 0.09, 0.1, strip, 2.62);
    for (let j = -1; j <= 1; j++)
      add(new T.BoxGeometry(0.065, 0.74, 0.059), brass, sign * (0.911 - Math.abs(j) * 0.09), 1.1, 1.06 * j);
  }
  finish(true, 5);
  return {
    group,
    update(t: number) {
      clock.value = t;
    },
  };
}
