import * as T from 'three';
import { hash } from './terrain';

// Periodic multiscale field shared by the sky, ground and river. The channels
// are uncorrelated grain, billows, fine ridges and coarse value noise.
export function weatherField(seed: number) {
  const size = 256;
  const field = new Uint8Array(size * size * 4);
  const values = new Float32Array(size * size);
  for (let i = 0; i < values.length; i++) values[i] = hash(seed + 2701, i, 0);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const at = (x: number, y: number, period: number) => {
    const mask = period - 1;
    const u = (x * period) / size,
      v = (y * period) / size;
    const i = Math.floor(u),
      j = Math.floor(v);
    const a = smooth(u - i),
      b = smooth(v - j);
    const left = i & mask,
      right = (i + 1) & mask;
    const top = (j & mask) * size,
      bottom = ((j + 1) & mask) * size;
    return (
      (values[top + left] * (1 - a) + values[top + right] * a) * (1 - b) +
      (values[bottom + left] * (1 - a) + values[bottom + right] * a) * b
    );
  };
  for (let j = 0, i = 0; j < size; j++)
    for (let x = 0; x < size; x++, i++) {
      const a = at(x, j, 8),
        b = at(x + 47, j + 63, 16);
      const c = at(x, j, 32),
        d = at(x + 71, j, 64),
        e = at(x, j, 128);
      field[i * 4] = values[i] * 255;
      field[i * 4 + 1] = 255 * (0.45 * a + 0.26 * b + 0.16 * c + 0.09 * d + 0.04 * e);
      field[i * 4 + 2] = 255 * (1 - Math.abs(c + 0.55 * d + 0.25 * e - 0.9));
      field[i * 4 + 3] = b * 255;
    }
  const texture = new T.DataTexture(field, size, size, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return { field: { value: texture }, epoch: { value: 0 }, storm: { value: 0 } };
}
export type Weather = ReturnType<typeof weatherField>;
