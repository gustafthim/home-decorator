// When the catalogue has grown since the page was opened, the page starts again by itself and comes back to the same place.
import { CAT } from './catalog/index.js';
const PLACE = 'apt-place', TRIED = 'apt-new-pieces', get = k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } }, set = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
function keepPlace({ stage, items, ui }) { const { x, z, yaw, pitch } = stage.walk; set(PLACE, { mode: stage.mode, walk: { x, z, yaw, pitch }, target: stage.orbit.target.toArray(), from: stage.ortho.position.toArray(), zoom: stage.ortho.zoom, focus: items.focus, tab: ui.tab }); }
export function backInPlace({ stage, items, ui }) {
  const p = get(PLACE); if (!p) return; sessionStorage.removeItem(PLACE); if (p.focus) ui.go(p.focus, true); if (['add', 'rooms', 'light', 'designs', 'ideas'].includes(p.tab)) ui.open(p.tab);
  stage.fly = null; stage.framed = null; stage.orbit.target.fromArray(p.target); stage.ortho.position.fromArray(p.from); stage.ortho.zoom = p.zoom; stage.ortho.updateProjectionMatrix(); stage.orbit.update(); if (p.mode === 'walk') { stage.setMode('walk'); Object.assign(stage.walk, p.walk); } stage.touch();
}
// once per set of unknown pieces, and only when everything is saved
export async function newPieces(app, state) {
  const names = [...new Set(state.items.map(i => i.t).filter(t => !CAT[t]))].sort(); if (!names.length) return; const tried = JSON.stringify(get(TRIED)) === JSON.stringify(names);
  await app.designs.flush(); if (tried || app.designs.status !== 'saved' || !set(TRIED, names)) { app.ui.say('Some pieces in this design cannot be shown yet. Reload the page later.'); return; }
  keepPlace(app); location.reload();
}
