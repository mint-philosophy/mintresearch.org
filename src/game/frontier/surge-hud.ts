import type { FrontierWorld } from './world';
import { manuscripts, printManuscript } from './manuscripts';
import { MOB_SOURCES } from './mobs';
import { drawRelief } from './relief-map';

const TAU = Math.PI * 2;
export const phaseName = {
  warning: 'Flood warning',
  closing: 'Slop advancing',
  crest: 'High water',
  ebb: 'Low tide',
};

export function notebookObjective(w: FrontierWorld) {
  const s = w.surge;
  if (s.awaitingDispatch) return { ...s.origin, label: s.origin.name };
  const { pad, flight } = w.dash;
  if (pad && !flight && !w.rope && s.notebook.verified && !s.notebook.written && !s.near) {
    const { summit } = s.highGround;
    const ax = summit.x - pad.x,
      az = summit.z - pad.z;
    const beyond = ((w.player.x - pad.x) * ax + (w.player.z - pad.z) * az) / Math.hypot(ax, az);
    if (beyond < 1.7) return { ...pad, label: 'Spring pad', id: 'surge-pad' };
  }
  const point = s.notebook.verified ? s.target : s.source;
  return { ...point, label: point.name };
}

/** One next move. Avoid pointing back at collected pages after a reload or retry. */
export function fieldGuide(w: FrontierWorld, following: boolean, target: { id: string; label: string }) {
  const s = w.surge,
    dash = w.dash;
  if (dash.onPad && !w.rope) return 'Jump now! Fly through the gold arch.';
  if (dash.flight > 0) return 'Land and run to the owl’s desk.';
  if (w.rope)
    return w.rope.kind === 'swing' ? 'Reel in to climb. Release to swing free.' : 'Reel in to haul the load.';
  if (!following) return 'Follow the diamond to ' + target.label + '.';
  if (s.near === 'dispatch')
    return s.state.outcome === 'filed' ? 'Take a fresh notebook.' : 'Pick up your notebook and try again.';
  if (s.near === 'source') return 'Take a reading before the flood hits!';
  if (s.near === 'desk') {
    if (!s.notebook.verified) return 'Get a reading at the measuring stand.';
    if (s.notebook.written) return 'File the signed paper!';
    return s.notebook.writing > 0 ? 'Stay here while the owl writes.' : 'Give the owl your notebook.';
  }
  if (s.awaitingDispatch) {
    return s.state.outcome === 'filed'
      ? 'Filed! Pick up the next notebook.'
      : 'Return to ' + s.origin.name + ' for a new notebook.';
  }
  if (!s.notebook.verified) {
    const { knoll, saddle, summit } = s.highGround;
    if (s.phase === 'crest' && Math.hypot(w.player.x - summit.x, w.player.z - summit.z) < 3.5) {
      return 'Stay up here until the crest passes.';
    }
    if (
      Math.hypot(w.player.x - knoll.x, w.player.z - knoll.z) < 3.5 &&
      s.floodHeightAt(saddle.x, saddle.z) > saddle.y
    ) {
      return 'The pass is under! Hook the brass ring.';
    }
    return dash.pages.some((page) => !dash.saved.awards[page.id])
      ? 'Follow the gold papers to the measuring stand.'
      : 'Run to the measuring stand under the diamond.';
  }
  if (target.id === 'surge-pad') return 'Run onto the turquoise spring pad.';
  if (s.notebook.written) return 'File the signed paper at the owl’s desk.';
  if (s.risk > 0.52) return 'Get above the slop! Grab a brass ring.';
  return 'Take your notebook to the owl uphill.';
}

export function plotSurge(
  c: CanvasRenderingContext2D,
  w: FrontierWorld,
  scale: number,
  mini: boolean,
  mark: { x: number; z: number; label: string } = notebookObjective(w)
) {
  const s = w.surge,
    p = w.player,
    density = c.getTransform().a,
    width = c.canvas.width / density,
    height = c.canvas.height / density;
  const x = (v: number) => width / 2 + (v - p.x) * scale,
    z = (v: number) => height / 2 + (v - p.z) * scale;
  c.save();
  if (mini) drawRelief(c, w, scale, true);
  const cx = width / 2,
    cy = height / 2;
  if (!mini) {
    c.strokeStyle = '#ecfff52a';
    c.lineWidth = 0.75;
    c.beginPath();
    for (let i = cx % 48; i < width; i += 48) {
      c.moveTo(i, 0);
      c.lineTo(i, height);
    }
    for (let j = cy % 48; j < height; j += 48) {
      c.moveTo(0, j);
      c.lineTo(width, j);
    }
    c.stroke();
    for (const site of w.waypoints) {
      c.save();
      c.translate(x(site.x), z(site.z));
      c.rotate(Math.PI / 4);
      c.fillStyle = site.repaired ? '#a9ffcb' : '#145050';
      c.strokeStyle = '#dcfff5';
      c.lineWidth = 1.5;
      c.fillRect(-3.5, -3.5, 7, 7);
      c.strokeRect(-3.5, -3.5, 7, 7);
      c.restore();
    }
  }
  const { knoll, saddle, summit } = s.highGround;
  // The broken survey line is the same transect shown in the field map's profile.
  c.setLineDash([2, 3]);
  c.lineWidth = mini ? 1.2 : 1.7;
  c.strokeStyle = mini ? '#f4e9bd' : '#f5f0d9';
  c.beginPath();
  c.moveTo(x(knoll.x), z(knoll.z));
  c.lineTo(x(saddle.x), z(saddle.z));
  c.lineTo(x(summit.x), z(summit.z));
  c.stroke();
  c.setLineDash([]);
  for (const point of [knoll, summit]) {
    const px = x(point.x),
      py = z(point.z),
      radius = mini ? 3.6 : 5;
    c.fillStyle = point === knoll ? '#ffdb98' : '#a7eed5';
    c.strokeStyle = '#253e36';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(px, py - radius * 1.5);
    c.lineTo(px + radius, py + radius * 0.6);
    c.lineTo(px - radius, py + radius * 0.6);
    c.closePath();
    c.fill();
    c.stroke();
  }
  if (s.phase !== 'ebb') {
    // A measured notebook and a roof are distinguishable without color.
    const px = x(s.source.x),
      py = z(s.source.z);
    c.fillStyle = '#f3db92';
    c.strokeStyle = '#382f24';
    c.lineWidth = 1.5;
    c.fillRect(px - 3.7, py - 5.5, 7.4, 10);
    c.strokeRect(px - 3.7, py - 5.5, 7.4, 10);
  }
  const dest = s.awaitingDispatch ? s.origin : s.target;
  const tx = x(dest.x),
    ty = z(dest.z);
  c.fillStyle = '#a7e5c4';
  c.strokeStyle = '#203d38';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(tx - 6, ty - 1);
  c.lineTo(tx, ty - 7);
  c.lineTo(tx + 6, ty - 1);
  c.lineTo(tx + 4, ty - 1);
  c.lineTo(tx + 4, ty + 5);
  c.lineTo(tx - 4, ty + 5);
  c.lineTo(tx - 4, ty - 1);
  c.closePath();
  c.fill();
  c.stroke();
  // Pin the tracked bearing to the rim if the destination lies outside the map.
  const dx = x(mark.x) - cx,
    dy = z(mark.z) - cy;
  const fraction = mini
    ? Math.min(1, (cx - 14) / Math.max(1, Math.hypot(dx, dy)))
    : Math.min(1, (cx - 12) / Math.max(1, Math.abs(dx)), (cy - 12) / Math.max(1, Math.abs(dy)));
  const px = cx + fraction * dx,
    py = cy + fraction * dy;
  c.strokeStyle = '#ffda8a';
  c.lineWidth = 1.7;
  c.beginPath();
  c.moveTo(cx, cy);
  c.lineTo(px, py);
  c.setLineDash([3, 3]);
  c.stroke();
  c.setLineDash([]);
  c.save();
  c.translate(px, py);
  c.rotate(Math.PI / 4);
  c.strokeStyle = '#533c25';
  c.fillStyle = '#ffcd84';
  const radius = mini ? 4.3 : 6;
  c.fillRect(-radius, -radius, radius * 2, radius * 2);
  c.strokeRect(-radius, -radius, radius * 2, radius * 2);
  c.restore();
  if (!mini) {
    c.font = 'bold 13px system-ui';
    c.lineWidth = 3.5;
    c.lineJoin = 'round';
    c.textBaseline = 'middle';
    const caption = Math.min(width - c.measureText(mark.label).width - 10, Math.max(10, px + 10));
    const baseline = py > 35 ? py - 15 : py + 15;
    c.strokeStyle = '#0c272bd4';
    c.strokeText(mark.label, caption, baseline);
    c.fillStyle = '#fff2d3';
    c.fillText(mark.label, caption, baseline);
    c.fillStyle = '#e0fff4';
    c.fillText('N ↑', 12, 15);
    c.beginPath();
    c.arc(cx, cy, 6, 0, TAU);
    c.fill();
    c.stroke();
  } else {
    c.translate(cx, cy);
    c.rotate(-w.player.heading);
    c.beginPath();
    c.moveTo(0, 8);
    c.lineTo(-5, -5);
    c.lineTo(0, -3);
    c.lineTo(5, -5);
    c.closePath();
    c.fillStyle = '#fff';
    c.fill();
    c.strokeStyle = '#04252b';
    c.lineWidth = 1.5;
    c.stroke();
  }
  c.restore();
}

function addLink(parent: HTMLElement, title: string, url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = title;
  parent.append(a);
}

export function printCredits(parent: HTMLElement) {
  const details = document.createElement('details');
  const title = document.createElement('summary');
  title.textContent = 'The films, the argument and the papers';
  details.append(title);
  parent.append(details);
  const list = document.createElement('ul');
  details.append(list);
  const links = [
    ['Seth Lazar · The Slopocalypse (both endings)', 'https://x.com/sethlazar/status/2101329034701349336'],
    ['Seth Lazar · So I Can Find You', 'https://x.com/sethlazar/status/2103849400628117959'],
    [
      'Seth Lazar on the cost of checking every submission',
      'https://x.com/sethlazar/status/2090851980277059678',
    ],
    [
      'The AI Scientist · explicitly generated example papers',
      'https://github.com/SakanaAI/AI-Scientist#readme',
    ],
  ];
  for (const [label, url] of links) {
    const li = document.createElement('li');
    addLink(li, label, url);
    list.append(li);
  }
  for (const source of MOB_SOURCES) {
    const li = document.createElement('li');
    addLink(li, source.title, source.url);
    list.append(li);
  }
  const credit = document.createElement('p');
  credit.textContent =
    'Detector Fox wears the scanning monocle from the later cut of So I Can Find You. The character models and game sounds were made for Data Dash.';
  details.append(credit);
}

export function showManuscript(parent: HTMLElement, index: number) {
  const item = manuscripts[index];
  const container = document.createElement('div');
  container.className = 'fr-manuscript';
  parent.append(container);
  const page = printManuscript(index);
  page.setAttribute('aria-hidden', 'true');
  container.append(page);
  const text = document.createElement('div');
  container.append(text);
  const title = document.createElement('h3');
  title.textContent = item.title;
  text.append(title);
  const note = document.createElement('p');
  note.textContent =
    'Sakana AI identifies this title and manuscript as output of its AI Scientist experiment.';
  text.append(note);
  addLink(text, 'See the original', item.url);
  const turn = document.createElement('button');
  turn.textContent = 'Another sheet';
  turn.dataset.sample = String((index + 1) % manuscripts.length);
  text.append(turn);
}
