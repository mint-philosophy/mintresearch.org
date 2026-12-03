import type { FrontierWorld } from './world';
import { manuscripts, printManuscript } from './manuscripts';
import { MOB_SOURCES } from './mobs';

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
  const point = s.notebook.verified ? s.target : s.source;
  return { ...point, label: point.name };
}

export function plotSurge(c: CanvasRenderingContext2D, w: FrontierWorld, scale: number, mini: boolean) {
  const s = w.surge,
    p = w.player,
    width = c.canvas.width,
    height = c.canvas.height;
  const x = (v: number) => width / 2 + (v - p.x) * scale,
    z = (v: number) => height / 2 + (v - p.z) * scale;
  const circle = (cx: number, cz: number, r: number) => {
    c.beginPath();
    c.arc(x(cx), z(cz), Math.max(0.1, r * scale), 0, TAU);
  };
  c.save();
  if (mini) {
    c.clearRect(0, 0, width, height);
    c.fillStyle = '#1b393b';
    c.fillRect(0, 0, width, height);
    c.strokeStyle = '#34514b';
    c.lineWidth = 0.8;
    const grid = 10 * scale;
    for (let i = x(0) % grid; i < width; i += grid) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, height);
      c.stroke();
    }
    for (let j = z(0) % grid; j < height; j += grid) {
      c.beginPath();
      c.moveTo(0, j);
      c.lineTo(width, j);
      c.stroke();
    }
  }
  if (s.strength > 0.02) {
    c.save();
    circle(s.basin.x, s.basin.z, s.basin.radius + 10);
    c.clip();
    c.beginPath();
    c.rect(0, 0, width, height);
    c.arc(x(s.circle.x), z(s.circle.z), s.circle.radius * scale, 0, TAU, true);
    c.fillStyle = mini ? '#916b57aa' : '#74544783';
    c.fill('evenodd');
    circle(s.circle.x, s.circle.z, s.circle.radius);
    c.lineWidth = mini ? 2.5 : 2;
    c.strokeStyle = mini ? '#f1b283' : '#944921';
    c.stroke();
    c.restore();
  }
  const goal = notebookObjective(w);
  if (s.phase !== 'ebb') {
    c.setLineDash([3, 4]);
    c.lineWidth = 1.45;
    c.strokeStyle = mini ? '#a5eed5' : '#20675c';
    circle(s.target.x, s.target.z, s.targetRadius);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(x(s.source.x), z(s.source.z));
    c.lineTo(x(s.target.x), z(s.target.z));
    c.stroke();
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
  if (!mini) {
    c.font = 'bold 12px sans-serif';
    c.lineWidth = 2.75;
    c.strokeStyle = '#eae4c8';
    c.strokeText(goal.label, x(goal.x) + 8, z(goal.z) - 10);
    c.fillStyle = '#293e38';
    c.fillText(goal.label, x(goal.x) + 8, z(goal.z) - 10);
  }
  if (mini) {
    c.save();
    c.translate(width / 2, height / 2);
    c.rotate(-w.player.heading);
    c.beginPath();
    c.moveTo(0, 5.7);
    c.lineTo(-4, -3.5);
    c.lineTo(0, -1.8);
    c.lineTo(4, -3.5);
    c.closePath();
    c.fillStyle = '#fff5db';
    c.fill();
    c.strokeStyle = '#231d1b';
    c.lineWidth = 1.1;
    c.stroke();
    c.restore();
    c.fillStyle = '#fff0ce';
    c.font = 'bold 11px monospace';
    c.fillText('N', width / 2 - 3, 12);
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
