// One step transfers the weight to the other foot. Lift is a fraction of body height.
const stride  = { ms: 485, lift: 0.018, tilt: 2.0, moving: 0.86, split: 0.50 };
const waddle  = { ms: 335, lift: 0.012, tilt: 4.3, moving: 0.90, split: 0.50 };
const clamber = { ms: 415, lift: 0.027, tilt: 3.5, moving: 0.68, split: 0.44 };
const shuffle = { ms: 440, lift: 0.011, tilt: 2.8, moving: 0.69, split: 0.47 };
const scamper = { ms: 220, lift: 0.022, tilt: 1.8, moving: 0.83, split: 0.48 };
const hop     = { ms: 315, lift: 0.052, tilt: 2.4, moving: 0.58, split: 0.40 };

function profile(id) {
  if (/^(emu|brolga|jabiru)$|cassowary|heron|egret|crane|avocet|stilt|curlew/.test(id)) return stride;
  if (/duck|goose|merganser|swan|grebe|goldeneye|pelican|gull|tern$|penguin/.test(id)) return waddle;
  if (/parrot|lorikeet|rosella|cockatoo|cockatiel|galah|budgerigar|ganggang|woodpecker|sapsucker|flicker|creeper|nuthatch|^downy$/.test(id)) return clamber;
  if (/owl|frogmouth|falcon|hawk|eagle|osprey|vulture|condor|peregrine|hummingbird|kingfisher|kookaburra|swift/.test(id)) return shuffle;
  if (/grouse|quail|turkey|chicken|nativehen|rail$|lapwing|sandpiper|oystercatcher|phalarope|roadrunner|lark$|grackle|blackbird|ovenbird|magpie|dipper|lyrebird/.test(id)) return scamper;
  return hop;
}

export function chickGait(id) {
  const gait = profile(id);
  let seed = 2166136261;
  for (const char of id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const beat = gait.ms * (0.89 + (seed & 65535) / 65535 * 0.24);
  const height = gait.lift * (0.90 + (seed >>> 16) / 65535 * 0.20);
  const split = gait.split + (((seed >>> 8) & 255) / 255 - 0.5) * 0.035;
  const firstFoot = (seed & 256) ? 1 : -1;

  return function step(progress, duration) {
    if (progress <= 0 || progress >= 1) return { travel: progress, tilt: 0, lift: 0 };
    const pairs = Math.max(1, Math.round(duration / (2 * beat)));
    const cycle = progress * pairs;
    const half = cycle % 1;
    const second = half >= split;
    const phase = second ? (half - split) / (1 - split) : half / split;
    const swing = Math.min(1, Math.max(0, (phase - (1 - gait.moving) / 2) / gait.moving));
    const arc = Math.sin(Math.PI * swing) ** 2;
    const carried = swing * swing * (3 - 2 * swing);
    const travel = (2 * Math.floor(cycle) + Number(second) + carried) / (2 * pairs);
    return { travel, tilt: arc * gait.tilt * firstFoot * (second ? -1 : 1), lift: arc * height };
  };
}
