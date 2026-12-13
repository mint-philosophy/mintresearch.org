import * as T from 'three';
import { Swatch, columns, rows } from './botany-atlas';

const up = new T.Vector3(0, 1, 0);
const axis = new T.Vector3(),
  side = new T.Vector3(),
  edge = new T.Vector3();
const normal = new T.Vector3(),
  pos = new T.Vector3();
const tan = new T.Color('#99745a');
const barkShade = new T.Color('#89654d');

// All branches and leaves in one patch share a single indexed mesh and atlas.
// A per-vertex flexibility pins the roots while the tips can follow gusts.
export class GroveMesh {
  private positions: number[] = [];
  private normals: number[] = [];
  private colours: number[] = [];
  private uv: number[] = [];
  private bend: number[] = [];
  private indices: number[] = [];

  private point(
    x: number,
    y: number,
    z: number,
    n: T.Vector3,
    tint: T.Color,
    light: number,
    tile: Swatch,
    u: number,
    v: number,
    sway = 0,
  ) {
    this.positions.push(x, y, z);
    this.colours.push(tint.r * light, tint.g * light, tint.b * light);
    this.normals.push(n.x, n.y, n.z);
    this.uv.push(((tile % columns) + u) / columns, 1 - (Math.floor(tile / columns) + 1 - v) / rows);
    this.bend.push(sway);
  }

  // A single twig, grass tuft or fan of leaves, inclined along the stem.
  spray(
    tile: Swatch,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    angle: number,
    reach: number,
    tint: T.Color,
    base: number,
    tip: number,
    sway: number,
    slopeX = 0,
    slopeZ = 0,
  ) {
    const start = this.bend.length;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const wx = -dz * width * 0.5,
      wz = dx * width * 0.5;
    const tiltY = slopeX * wx + slopeZ * wz;
    // Rounded normals let light flow over a whole branch, including the undersides.
    const tilt = tile <= Swatch.Fir ? 0.63 : 0.24;
    normal.set(dx * tilt - dz * 0.35, 1, dz * tilt + dx * 0.35).normalize();
    this.point(x + wx, y + tiltY, z + wz, normal, tint, base, tile, 0, 0);
    this.point(
      x + wx + dx * reach,
      y + height + tiltY,
      z + wz + dz * reach,
      normal,
      tint,
      tip,
      tile,
      0,
      1,
      sway,
    );
    normal.set(dx * tilt + dz * 0.35, 1, dz * tilt - dx * 0.35).normalize();
    this.point(x - wx, y - tiltY, z - wz, normal, tint, base, tile, 1, 0);
    this.point(
      x - wx + dx * reach,
      y + height - tiltY,
      z - wz + dz * reach,
      normal,
      tint,
      tip,
      tile,
      1,
      1,
      sway,
    );
    this.indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
  }

  wood(from: T.Vector3, to: T.Vector3, r1: number, r2: number, facets = 5) {
    const start = this.bend.length;
    axis.subVectors(to, from).normalize();
    side.crossVectors(axis, up);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    edge.crossVectors(side, axis);
    for (let j = 0; j <= facets; j++) {
      const a = (j * Math.PI * 2) / facets;
      normal.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(edge, Math.sin(a));
      const u = 0.05 + (0.55 * j) / facets;
      pos.copy(from).addScaledVector(normal, r1);
      this.point(pos.x, pos.y, pos.z, normal, barkShade, 1, Swatch.Bark, u, 0.05);
      pos.copy(to).addScaledVector(normal, r2);
      this.point(pos.x, pos.y, pos.z, normal, tan, 0.93, Swatch.Bark, u, 0.95);
      if (j) {
        const k = start + 2 * j;
        this.indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
      }
    }
  }

  // Chipped strata, a dark damp foot and a shallower cap of lichen.
  outcrop(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    tint: T.Color,
    cap: T.Color,
    roll: () => number,
  ) {
    const start = this.bend.length;
    const sides = 6 + Math.floor(roll() * 3);
    const twist = roll() * Math.PI * 2;
    const lean = 0.63 - roll() * 1.26;
    const depth = 0.52 + roll() * 0.58;
    const crown = y + height;
    const pitch = 0.47 - roll() * 0.94;
    for (let j = 0; j < sides; j++) {
      const a = twist + (2 * Math.PI * j) / sides;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const width = radius * (0.74 + 0.42 * roll());
      const top = crown - height * (0.28 + roll() * 0.34 - pitch * dx * 0.66);
      const facet = 0.84 + roll() * 0.35;
      const u = 0.81 + dx * 0.112;
      normal.set(dx, 0.08, dz).normalize();
      this.point(
        x + dx * width,
        y - height - 0.25,
        z + dz * width * depth,
        normal,
        tint,
        0.48,
        Swatch.Bark,
        u,
        0.13,
      );
      normal.set(dx, 0.41, dz).normalize();
      this.point(
        x + dx * width,
        top,
        z + dz * width * depth,
        normal,
        tint,
        facet,
        Swatch.Bark,
        u,
        0.51 + pitch * dx * 0.21,
      );
      normal.set(dx, 0.85, dz).normalize();
      this.point(
        x + dx * width * 0.75 + lean * radius * 0.33,
        crown - height * (0.22 - pitch * dx * 0.46),
        z + dz * width * depth * 0.75,
        normal,
        tint,
        facet * 1.17,
        Swatch.Bark,
        u,
        0.69 + pitch * dx * 0.19,
      );
      normal.set(dx * 0.28, 1, dz * 0.28).normalize();
      this.point(
        x + dx * width * 0.52 + lean * radius * 0.52,
        crown - height * (0.12 * roll() - pitch * dx * 0.28),
        z + dz * width * depth * 0.49,
        normal,
        cap,
        facet * 1.22,
        Swatch.Bark,
        u,
        0.85 + dz * 0.09,
      );
      const here = start + j * 4,
        next = start + ((j + 1) % sides) * 4;
      for (let k = 0; k < 3; k++) {
        const i = here + k,
          l = next + k;
        this.indices.push(i, i + 1, l, i + 1, l + 1, l);
      }
      if (j > 1) this.indices.push(start + 3, here + 3, here - 1);
    }
  }

  finish(material: T.Material, castShadow: boolean) {
    const mesh = new T.BufferGeometry();
    mesh.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    mesh.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    mesh.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    mesh.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3));
    mesh.setAttribute('flex', new T.Float32BufferAttribute(this.bend, 1));
    mesh.setIndex(this.indices);
    mesh.computeBoundingSphere();
    const patch = new T.Mesh(mesh, material);
    patch.receiveShadow = true;
    patch.castShadow = castShadow;
    return patch;
  }
}

const uniforms = {
  seasonTime: { value: 0 },
  focusPoint: { value: new T.Vector3() },
  lookOrigin: { value: new T.Vector3() },
};
export function positionWind(time: number, player: T.Vector3, camera: T.Vector3) {
  uniforms.seasonTime.value = time;
  uniforms.focusPoint.value.copy(player);
  uniforms.lookOrigin.value.copy(camera);
}

export function leafMaterial(map: T.Texture, meadow: boolean) {
  const paint = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    alphaTest: 0.34,
    side: T.DoubleSide,
    alphaToCoverage: true,
  });
  paint.shadowSide = T.DoubleSide;
  paint.customProgramCacheKey = () => (meadow ? 'meadow-wind' : 'canopy-wind');
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const header = `
      uniform float seasonTime;
      uniform vec3 focusPoint;
      uniform vec3 lookOrigin;
      varying vec3 plantPosition;
    `;
    shader.vertexShader =
      header +
      'attribute float flex;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec2 p = position.xz;
        float wave = dot(p,vec2(.57,.24)) - seasonTime * 1.45;
        float bend = sin(wave) * .66 + sin(dot(p,vec2(-2.3,1.2)) - seasonTime * 2.4) * .23;
        transformed.xz += vec2(1.,.43) * flex * (.35 + bend);
        ${
          meadow
            ? `
          // Thin and shorten fine grass with distance instead of popping entire tiles.
          float distanceToCamera = distance(position.xz,lookOrigin.xz);
          transformed.y -= flex * 7.5 * smoothstep(23.,40.,distanceToCamera);
          vec2 away = p - focusPoint.xz;
          transformed.xz += away * flex * 7. * (1. - smoothstep(.08,.83,length(away)));
        `
            : ''
        }
        plantPosition = transformed;
      `,
      );
    const corridor = meadow
      ? ''
      : `
        vec3 ray = focusPoint-lookOrigin;
        float along = dot(plantPosition-lookOrigin,ray) / max(.01,dot(ray,ray));
        if (along > 0. && along < 1.015) {
          float gap = distance(plantPosition,lookOrigin+along*ray);
          float clear = mix(1.26,.48,along);
          float opacity = smoothstep(clear,clear*1.45,gap);
          if(opacity < .01) discard;
          diffuseColor.a *= opacity;
        }
    `;
    shader.fragmentShader =
      header +
      shader.fragmentShader
        .replace(
          '#include <alphatest_fragment>',
          `
        vec2 edge = abs(fract(vMapUv * vec2(4.,3.))-.5);
        diffuseColor.a *= 1.-smoothstep(.46,.49,max(edge.x,edge.y));
        #include <alphatest_fragment>
        ${corridor}
      `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal *= faceDirection;
      `,
        );
  };
  return paint;
}

// The nearest band has individual, tapered blades between the larger tufts.
// The GPU plants a rotated fan at each existing sample, aligned to that triangle.
export class MeadowBlades {
  private stems: number[] = [];
  private slope: number[] = [];
  private shades: number[] = [];

  add(x: number, y: number, z: number, h: number, a: number, sx: number, sz: number, tint: T.Color) {
    this.stems.push(x, y - 0.05, z, h);
    this.slope.push(Math.cos(a), Math.sin(a), sx, sz);
    this.shades.push(tint.r, tint.g, tint.b);
  }

  finish(material: T.Material, bounds: T.Sphere) {
    const g = new T.InstancedBufferGeometry();
    const pos: number[] = [],
      col: number[] = [],
      normals: number[] = [];
    for (let j = 0; j < 16; j++) {
      const a = j * 2.4,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const r = 0.14 + 0.34 * Math.sqrt(j / 16);
      const w = 0.019 + 0.008 * Math.sin(j * 17);
      const x = dx * r,
        z = dz * r;
      const h = 0.52 + 0.24 * Math.cos(j * 7.8);
      pos.push(x + dz * w, 0, z - dx * w, x - dz * w, 0, z + dx * w, x + dx * 0.087, h, z + dz * 0.087);
      const shine = 0.83 + 0.32 * Math.cos(j * 29);
      col.push(0.34, 0.51, 0.48, 0.34, 0.51, 0.48, shine, shine, shine);
      for (let k = 0; k < 3; k++) normals.push(dx * 0.21, 1, dz * 0.21);
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('stem', new T.InstancedBufferAttribute(new Float32Array(this.stems), 4));
    g.setAttribute('slope', new T.InstancedBufferAttribute(new Float32Array(this.slope), 4));
    g.setAttribute('grassTint', new T.InstancedBufferAttribute(new Float32Array(this.shades), 3));
    g.boundingSphere = bounds;
    g.instanceCount = this.stems.length / 4;
    const blades = new T.Mesh(g, material);
    blades.receiveShadow = true;
    return blades;
  }
}

export function bladeMaterial() {
  const paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      `
      uniform float seasonTime;
      uniform vec3 focusPoint;
      uniform vec3 lookOrigin;
      attribute vec4 stem;
      attribute vec4 slope;
      attribute vec3 grassTint;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec2 spread = mat2(slope.x,slope.y,-slope.y,slope.x)*position.xz;
      vec2 p = stem.xz+spread;
      vec2 away = p-focusPoint.xz;
      float gain = (1.-smoothstep(8.,14.,distance(p,lookOrigin.xz)));
      float h = stem.w*position.y*gain;
      float wave = dot(p,vec2(.57,.24)) - seasonTime*1.45;
      transformed = stem.xyz;
      transformed.y += h+dot(spread,slope.zw);
      transformed.xz += spread+vec2(1.,.43)*(.056+.103*sin(wave))*h;
      transformed.xz += away*h*(1.-smoothstep(.08,.83,length(away)));
      if (gain<=0.) transformed = stem.xyz;
      vColor.rgb *= grassTint;
    `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
      #include <normal_fragment_begin>
      normal *= faceDirection;
    `,
    );
  };
  return paint;
}
