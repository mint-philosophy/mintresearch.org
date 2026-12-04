const key = 'mint-wren-fieldwork';

export function eligible() {
  try {
    const game = JSON.parse(localStorage.getItem('data-dash-state') || '{}');
    return !!(game.tourWon && game.runCleared && ['crocodile','demon','hippie'].every(s => game.wardrobe?.includes(s)));
  } catch { return false; }
}

export function progress() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.tasks && saved?.visits) return saved;
  } catch {}
  return {tasks:{},visits:{}};
}

export function save(trail) {
  try { localStorage.setItem(key,JSON.stringify(trail)); } catch {}
}

export function complete(task) {
  if (!eligible()) return false;
  const trail = progress();
  if (!trail.met || trail.tasks[task]) return false;
  trail.tasks[task] = true;
  save(trail);
  return true;
}
