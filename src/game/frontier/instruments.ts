// Original 24-unit line symbols. The rest of the instruments are drawn at double density.
const paths = {
  crest: 'M1 19 8 8l4 6 3-4 8 9H1Zm7 0 4-5 M12 3v3 M18 5l-2 2 M6 5l2 2 M3 11h1 M20 11h1',
  map: 'M2.5 5 9 2.5l6 2.5 6.5-2.5V19L15 21.5 9 19l-6.5 2.5zM9 2.5V19M15 5v16.5',
  journal: 'M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 18a2 2 0 0 1 2-2h13M8 3v13M11 7h5M11 10h3',
  pause: 'M8 5v14M16 5v14',
  wave: 'M2 7q2.5 2.6 5 0t5 0 5 0 5 0M2 12q2.5 2.6 5 0t5 0 5 0 5 0M2 17q2.5 2.6 5 0t5 0 5 0 5 0',
  camera:
    'M8 6.5 10 4h4l2 2.5h4A2 2 0 0 1 22 8.5V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM19 9.5h.1',
  return: 'M3.5 12h17M10 5.5 3.5 12l6.5 6.5',
  shield: 'M12 2 21 6l-1 7q-1 5.5-8 9-7-3.5-8-9L3 6ZM8 12l3 3 5-6',
  pin: 'M12 2 20 12 12 22 4 12ZM12 10v4M10 12h4',
  jump: 'M4 12l8-8 8 8M12 4v13M5 21h14',
  line: 'M8 13v2a6 6 0 0 0 12 0V8M17 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M8 12l-4 4M8 12l4 4',
  reel: 'M4 7h16M4 12h16M4 17h16M7 4v16M17 4v16',
  hand: 'M9 11V4a1.6 1.6 0 0 1 3.2 0v7M12 11V6a1.6 1.6 0 0 1 3.2 0v5M15 11V8a1.6 1.6 0 0 1 3.2 0v4M18 11a1.6 1.6 0 0 1 3.2 0v3a8 8 0 0 1-8 8H12a7 7 0 0 1-5-2l-5-7q-.5-2.8 2.5-2l3 3V7a1.6 1.6 0 0 1 1.5-1.6',
};
export function icon(kind: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="${kind === 'pause' ? 3 : 1.7}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[kind]}"/></svg>`;
}

// Detector Fox's dark ear caps, cheek tufts and scanning monocle match her field model.
export const foxPortrait = `
 <svg class="fr-fox" viewBox="0 0 100 96" aria-hidden="true">
   <g class="fr-fox-left">
    <path fill="#ee612d" d="M10 49Q4 19 10 3q5-6 37 33Z"/>
    <path fill="#28324f" d="M7 21Q7 4 11 2t14 11Z"/>
    <path fill="#fff0ce" d="m15 43-2-25q9 5 21 21Z"/>
   </g>
   <path fill="#fb7831" d="M54 31Q86-4 90 3q6 15 0 44Z"/>
   <path fill="#28324f" d="M74 14Q85 1 89 2t4 19Z"/>
   <path fill="#fff0ce" d="m65 40 21-22-3 23Z"/>
   <path fill="#ce4f26" d="M3 65l11-12C15 20 73 10 87 45l2 10 9 9-9 2 8 9C60 95 33 94 3 74l8-7Z"/>
   <path fill="#ff8333" d="m3 63 10-11C16 18 74 11 87 45l2 8 9 8-15 7q-34 26-69 0Z"/>
   <path fill="#ffaf53" d="M18 39Q47 7 77 34 50 22 18 39Z"/>
   <path fill="#fff0d5" d="M4 73q24-21 42-5l8 1q20-18 42 3l-11 2 7 5-21 4q-19 18-42 0L8 80l7-5Z"/>
   <path fill="#fff0d5" d="M38 74q12-25 24 0Z"/>
   <g class="fr-fox-eyes" fill="#182a47">
    <ellipse cx="31" cy="54" rx="7" ry="9"/>
    <ellipse cx="69" cy="54" rx="7" ry="9"/>
    <circle fill="white" cx="29" cy="50.5" r="2.7"/>
    <circle fill="white" cx="67" cy="50.5" r="2.7"/>
   </g>
   <path fill="#1f2842" d="M42 68c1-5 15-6 16 0 1 4-6 9-8 9s-9-6-8-9Z"/>
   <path d="M50 75q0 8-8 5m8-5q0 8 8 5" stroke="#1f2842" fill="none" stroke-width="2.4" stroke-linecap="round"/>
   <path d="m20 43-7-9" stroke="#23344c" stroke-width="3"/>
   <circle cx="13" cy="34" r="3.6" fill="#ff3b31"/>
   <circle cx="31" cy="54" r="15" fill="#50dec935" stroke="#23344c" stroke-width="7"/>
   <circle cx="31" cy="54" r="15" fill="none" stroke="#ffce55" stroke-width="3"/>
   <path class="fr-scan" d="M21 54h20" stroke="#a4fffc" stroke-linecap="round" stroke-width="3"/>
   <path d="M21 49q1-4 6-5" fill="none" stroke="white" stroke-width="3" stroke-linecap="round"/>
 </svg>`;

export const starPaper = `
  <svg class="fr-paper" aria-hidden="true" viewBox="0 0 32 36">
   <g transform="rotate(10 16 18)" stroke-linejoin="round">
    <path d="M5 3h15l7 7v22H5Z" fill="#ffc056" stroke="#ffe2a3" stroke-width="2"/>
    <path d="M19 3v8h8" fill="#fff4d5"/>
    <path d="m16 12 2.2 4.8 5.3.6-3.8 3.7.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.7 5.3-.6Z" fill="#93511d"/>
   </g>
  </svg>`;

// Art for Carol's field journal, drawn independently of the discoverable sprites.
export const carolPortrait = `
<svg class="fr-carol" viewBox="0 0 176 144" role="img" aria-label="Carol the Carolina Wren singing from a branch">
 <defs>
   <linearGradient id="fr-carol-sky" x2="0" y2="1">
    <stop stop-color="#32777b"/><stop offset="1" stop-color="#b4e5bc"/>
   </linearGradient>
   <linearGradient id="fr-carol-fur" x2="0.15" y2="1">
    <stop stop-color="#d97839"/><stop offset="0.55" stop-color="#ac4e29"/><stop offset="1" stop-color="#76321e"/>
   </linearGradient>
   <linearGradient id="fr-carol-chest" x2="0.2" y2="1">
    <stop stop-color="#fff3c9"/><stop offset="1" stop-color="#f5aa5c"/>
   </linearGradient>
 </defs>
 <circle cx="84" cy="71" r="63" fill="url(#fr-carol-sky)" stroke="#9fd8bd" stroke-width="1"/>
 <circle cx="84" cy="71" r="59" fill="none" stroke="#edf2c7" opacity=".4" stroke-dasharray="1 6"/>
 <circle cx="104" cy="46" r="29" fill="#ffe09a" opacity=".86"/>
 <path d="M25 92 47 57 74 82 115 50 147 67Q145 123 84 134 38 127 25 92" fill="#30675b" opacity=".5"/>
 <path d="M7 119Q108 135 170 110" fill="none" stroke="#112c30" stroke-linecap="round" stroke-width="8"/>
 <path d="M7 117Q108 133 170 108" fill="none" stroke="#b07743" stroke-linecap="round" stroke-width="4"/>
 <path fill="#7fd6a8" d="M27 120q-15 2-22-17 17 3 22 17m6 2q-8 2-13 16 15-2 13-16m109-6q-8 14-23 15 8-14 23-15m13-4q-3-15 11-25 1 18-11 25"/>
 <g fill="none" stroke="#693325" stroke-linecap="round" stroke-width="3.3">
   <path d="m64 111 4 11-9 1m9-1 7 3m20-16 2 12-6 1m6-1 9 2"/>
 </g>
 <g class="fr-carol-tail" stroke="#613222" stroke-width="2.4">
   <path d="M55 78Q41 28 25 15C17 9 12 18 15 29L30 82Z" fill="url(#fr-carol-fur)"/>
   <path d="M18 29 33 24M20 40l17-6M23 51l18-6M26 62l18-6" fill="none" stroke-width="5"/>
   <path d="M18 25 31 21M20 36l15-6M23 47l17-6M26 58l16-6" fill="none" stroke="#f9b766"/>
 </g>
 <path d="M36 72C41 55 62 56 71 42Q88 18 110 30 120 36 118 51C118 65 138 76 124 96Q112 119 75 117 36 116 32 91L26 93Z" fill="url(#fr-carol-fur)" stroke="#54291d" stroke-width="2.5"/>
 <path d="M116 48Q107 48 92 56L96 58 86 63 92 64C89 85 81 104 46 105Q63 121 100 112C139 100 125 75 121 66Q116 59 116 48" fill="url(#fr-carol-chest)"/>
 <path d="M67 55Q92 23 115 36L111 39C94 34 86 50 67 55Z" fill="#fff6d6"/>
 <path d="m116 40 29-11q-6 6-26 15l19-3q-7 6-21 8" fill="#4d2b23" stroke="#4d2b23" stroke-linejoin="round" stroke-width="2"/>
 <path d="m120 42 15-7-16 4Z" fill="#e6ba89"/>
 <g class="fr-carol-eye">
   <ellipse cx="103" cy="44" rx="6.5" ry="7" fill="#2e1717" stroke="#f8bd70" stroke-width="1.5"/>
   <circle cx="105" cy="41.5" r="2.1" fill="#fff"/>
   <circle cx="101.4" cy="46.8" r=".95" fill="#d88445"/>
 </g>
 <path d="M83 68Q71 45 40 68L20 88 34 87 25 95Q63 105 83 68Z" fill="#843c26" stroke="#673222" stroke-width="2.3" stroke-linejoin="round"/>
 <path d="M75 65Q64 53 42 70 51 79 75 65ZM67 75Q52 81 36 79 47 92 67 75ZM56 88Q43 91 32 90 36 98 56 88Z" fill="#d5793a"/>
 <path d="M66 67 52 70M60 79l-12 3M49 91h-9" fill="none" stroke="#ffc875" stroke-linecap="round" stroke-width="2.4"/>
 <path d="M113 79q-2 6-7 6m9 2q-2 5-7 6m-5-1q-2 5-8 6" fill="none" stroke="#df8745" stroke-linecap="round" stroke-width="2"/>
 <path fill="#fff1bd" d="M146 20V8l11-4v12c0 4-8 5-8 1 0-2 3-4 6-3V9l-7 2v10c0 5-8 5-8 2 0-2 3-4 6-3Z"/>
</svg>`;

export const mysteryBird = `<svg aria-hidden="true" viewBox="0 0 40 32" fill="currentColor"><path d="M13 16 3 5l-1 7 9 10q0 6 11 6 9-1 10-11v-4l6-3-6-2q-2-6-8-4t-6 9Z"/></svg>`;

const cardinal = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// Bearings are clockwise from north. Camera yaw is counter-clockwise.
export function compass(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  const width = canvas.width / 2,
    mid = width / 2;
  c.scale(2, 2);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  let lastYaw = NaN,
    lastBearing = NaN;
  return (yaw: number, relative: number) => {
    const north = Math.round((yaw * 1800) / Math.PI) / 10;
    const bearing = Math.round((Math.atan2(Math.sin(relative), Math.cos(relative)) * 1800) / Math.PI) / 10;
    if (north === lastYaw && bearing === lastBearing) return;
    lastYaw = north;
    lastBearing = bearing;
    c.clearRect(0, 0, width, 44);
    const heading = -north;
    const start = Math.ceil((heading - 65) / 5) * 5;
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#edfff5';
    c.lineWidth = 1;
    for (let deg = start; deg <= heading + 65; deg += 5) {
      const x = mid + (deg - heading) * 3;
      const major = deg % 45 === 0;
      const height = major ? 10 : deg % 15 === 0 ? 7 : 4;
      c.globalAlpha = Math.max(0, Math.min(1, (mid - Math.abs(x - mid)) / 64));
      if (major) {
        c.font = deg % 90 === 0 ? 'bold 14px system-ui' : '600 11px system-ui';
        c.fillText(cardinal[(((deg / 45) % 8) + 8) % 8], x, 13);
      }
      c.globalAlpha *= major ? 1 : 0.72;
      c.fillRect(x - 0.5, 28 - height, 1, height);
    }
    c.globalAlpha = 1;
    c.beginPath();
    c.moveTo(mid - 4, 35);
    c.lineTo(mid, 30);
    c.lineTo(mid + 4, 35);
    c.fill();
    // A pinned chevron at the edge means the tracked site is outside this arc.
    const edge = Math.abs(bearing) > 60;
    const x = mid + Math.max(-180, Math.min(180, bearing * 3));
    c.save();
    c.translate(x, 23);
    c.rotate(edge ? (Math.sign(bearing) * Math.PI) / 2 : 0);
    c.fillStyle = '#ffcc88';
    c.strokeStyle = '#123736';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(6.5, 0);
    c.lineTo(0, edge ? -2 : 8);
    c.lineTo(-6.5, 0);
    c.closePath();
    c.fill();
    c.stroke();
    if (!edge) c.fillRect(-1.6, -1.6, 3.2, 3.2);
    c.restore();
  };
}
