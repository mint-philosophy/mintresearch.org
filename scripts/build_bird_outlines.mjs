// Run with the site's installed Astro dependencies after changing bird art or field-note poses.
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const birds = new URL('../public/assets/birds/', import.meta.url);
const [legacy, regional, notes] = await Promise.all(['manifest.json', 'regional.json', 'field-notes.json']
  .map(async file => JSON.parse(await readFile(new URL(file, birds), 'utf8'))));

const width = 120;
const height = 90;

function token(id) {
  let hash = 2166136261;
  for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

// Follow boundaries of the alpha mask, keeping the largest outer contour. Feather
// markings and gaps between feet never become clues. SVG coordinates fit one tile.
function outerContour(alpha) {
  const edges = new Map();
  const stride = width + 1;
  function edge(from, to) {
    if (!edges.has(from)) edges.set(from, []);
    edges.get(from).push(to);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (alpha[i] < 120) continue;
      const p = y * stride + x;
      if (y === 0 || alpha[i - width] < 120) edge(p, p + 1);
      if (x === width - 1 || alpha[i + 1] < 120) edge(p + 1, p + 1 + stride);
      if (y === height - 1 || alpha[i + width] < 120) edge(p + stride + 1, p + stride);
      if (x === 0 || alpha[i - 1] < 120) edge(p + stride, p);
    }
  }
  let largest = [], largestArea = 0;
  while (edges.size) {
    const start = edges.keys().next().value;
    const points = [];
    let vertex = start, twiceArea = 0;
    do {
      const x = vertex % stride, y = Math.floor(vertex / stride);
      points.push([x, y]);
      const outgoing = edges.get(vertex);
      const next = outgoing.pop();
      if (!outgoing.length) edges.delete(vertex);
      twiceArea += x * Math.floor(next / stride) - (next % stride) * y;
      vertex = next;
    } while (vertex !== start);
    if (twiceArea > largestArea) {
      largest = points;
      largestArea = twiceArea;
    }
  }
  if (largest.length < 3) throw new Error('Missing outer contour');
  return largest;
}

function simplify(points) {
  const first = points[0], last = points.at(-1);
  const dx = last[0] - first[0], dy = last[1] - first[1], length2 = dx * dx + dy * dy;
  let farthest = 0, maxDistance = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const x = points[i][0] - first[0], y = points[i][1] - first[1];
    const fraction = length2 ? Math.max(0, Math.min(1, (x * dx + y * dy) / length2)) : 0;
    const distance = Math.hypot(x - fraction * dx, y - fraction * dy);
    if (distance > maxDistance) { maxDistance = distance; farthest = i; }
  }
  if (maxDistance <= 1.15) return [first, last];
  return simplify(points.slice(0, farthest + 1)).slice(0, -1).concat(simplify(points.slice(farthest)));
}

// A small filled mask lets the picker compare the geometry of two outlines,
// even when they depict unrelated species with almost identical perched poses.
function shapeMask(points) {
  const cols = 24, rows = 18, mask = Buffer.alloc(cols * rows / 8);
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * height / rows;
    const crossings = [];
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if ((ay > y) !== (by > y)) crossings.push(ax + (y - ay) * (bx - ax) / (by - ay));
    });
    crossings.sort((a, b) => a - b);
    for (let col = 0; col < cols; col++) {
      const x = (col + 0.5) * width / cols;
      if (crossings.filter(c => c < x).length % 2) {
        const bit = row * cols + col;
        mask[bit >> 3] |= 1 << (bit % 8);
      }
    }
  }
  return mask.toString('base64');
}

const pools = [[], [], [], []]; // Australia, eastern US, western US, other regions.
const regionalById = new Map(regional.map(row => [row.id, row]));
// These field-note poses give a clean outline of the bird in action. Other scenes
// include food, a nest or a perch touching the feather outline, so use a solo pose.
const soloActions = new Set(('bluebird chickadee cockatoo condor creeper fairywren gnatcatcher goose mourningdove nuthatch ' +
  'peregrine wren americanrobin northernmockingbird easterntowhee whitethroatedsparrow commongrackle yellowbreastedchat ' +
  'americanredstart rubythroatedhummingbird turkeyvulture greenheron snowyegret woodduck hoodedmerganser ' +
  'junipertitmouse blackthroatedsparrow broadtailedhummingbird greentailedtowhee greatersagegrouse sandhillcrane ' +
  'goldeneagle sharptailedgrouse longbilledcurlew larkbunting shortearedowl prairiefalcon bohemianwaxwing ' +
  'southerncassowary tasmaniannativehen redtailedblackcockatoo australianmagpie piedbutcherbird magpielark ' +
  'roserobin redbrowedfinch bushstonecurlew maskedlapwing noisyminer tawnyfrogmouth australianowletnightjar brolga').split(' '));
const flying = new Set(('barnswallow purplemartin easternkingbird osprey baldeagle blacktern ferruginoushawk ' +
  'americanwhitepelican blackneckedstilt calliopehummingbird rainbowbeeeater azurekingfisher').split(' '));
const ids = [...new Set([...Object.keys(legacy), ...regionalById.keys()])].sort();
if (new Set(ids.map(token)).size !== ids.length) throw new Error('Two birds share an outline token');
for (const id of ids) {
  const action = notes[id].facts.find(fact => fact.kind === 'behavior')?.pose;
  const pose = soloActions.has(id) && action ? action : flying.has(id) ? 'fly-mid' : 'idle';
  const data = await readFile(new URL(id + '/big/' + pose + '.webp', birds));
  const alpha = await sharp(data).resize(width - 8, height - 8, { fit: 'contain', background: '#0000' })
    .extend({ left: 4, right: 4, top: 4, bottom: 4, background: '#0000' })
    .ensureAlpha().extractChannel('alpha').raw().toBuffer();
  const ring = outerContour(alpha);
  const points = simplify([...ring, ring[0]]).slice(0, -1);
  const row = regionalById.get(id);
  const habitat = notes[id].habitat;
  const group = row ? (row.region === 'AU' ? 0 : row.region === 'MD' ? 1 : row.region === 'World' ? 3 : 2) :
    habitat.startsWith('australian-') ? 0 : habitat.startsWith('western-') ? 2 : 1;
  pools[group].push({ key: token(id), weight: row?.weight ?? null, shape: shapeMask(points), outline: points.join(' ') });
}
await writeFile(new URL('outlines.json', birds), JSON.stringify(pools) + '\n');
