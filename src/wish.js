// What an idea request may contain. Shared by the form and the server, so both agree. No three.js here.
import { ROOMS } from './apartment.js';
export const STYLES = ['Scandinavian', 'Japandi', 'Cosy', 'Mid-century', 'Classic', 'Industrial', 'Colourful'], WOODS = ['Light', 'Medium', 'Dark', 'White or painted'];
export const LIMIT = { text: 2000, note: 200, marks: 100, colours: 8, budget: 1e6, open: 5 };
export const EMPTY = { marks: [], text: '', budget: null, palette: [], rooms: [], style: '', wood: '', again: '' };
const isId = s => typeof s === 'string' && /^[\w-]{1,60}$/.test(s), num = n => Number.isFinite(n) && Math.abs(n) < 100, list = (v, max, ok) => Array.isArray(v) && v.length <= max && v.every(ok);
export const tidy = (s, max) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, max); // no control or direction characters: this text is printed in a terminal
export const hasWish = w => !!(w.marks.length || w.text.trim() || w.rooms.length || w.style || w.wood);
export const validState = s => !!s && list(s.items, 600, i => i && isId(i.id) && isId(i.t) && num(i.x) && num(i.z) && num(i.y ?? 0) && Number.isFinite(i.r ?? 0)) && new Set(s.items.map(i => i.id)).size === s.items.length && !!s.surf && typeof s.surf === 'object';
// the first thing that is wrong with a request, or null
export function wishError(b) {
  if (!b || typeof b !== 'object' || !b.from || !validState(b.from.state)) return 'the design it is based on is missing or broken';
  if (!isId(b.from.id) || typeof b.from.name !== 'string') return 'the design it is based on has no name';
  const ids = new Set(b.from.state.items.map(i => i.id));
  if (!list(b.marks, LIMIT.marks, m => m && ids.has(m.id) && ['replace', 'remove'].includes(m.do) && (m.note === undefined || typeof m.note === 'string' && m.note.length <= LIMIT.note)) || new Set(b.marks.map(m => m.id)).size !== b.marks.length) return 'the marked pieces are not valid';
  if (typeof b.text !== 'string' || b.text.length > LIMIT.text) return 'the text is too long';
  if (b.budget !== null && !(Number.isInteger(b.budget) && b.budget > 0 && b.budget <= LIMIT.budget)) return 'the budget is not a whole number of kronor';
  if (!list(b.palette, LIMIT.colours, c => /^#[0-9a-f]{6}$/i.test(c))) return 'the colours are not valid';
  if (!list(b.rooms, 5, r => Object.hasOwn(ROOMS, r))) return 'unknown room';
  if (b.style && !STYLES.includes(b.style) || b.wood && !WOODS.includes(b.wood)) return 'unknown style or wood tone';
  if (b.again && !isId(b.again)) return 'unknown earlier idea';
  return hasWish(b) ? null : 'mark a piece, choose a filter or write something first';
}
// only the known fields, cleaned
export const cleanWish = b => ({ marks: b.marks.map(m => ({ id: m.id, do: m.do, note: tidy(m.note, LIMIT.note) })), text: tidy(b.text, LIMIT.text), budget: b.budget, palette: b.palette.map(c => c.toLowerCase()), rooms: [...new Set(b.rooms)], style: b.style || '', wood: b.wood || '', again: b.again || '', from: { id: b.from.id, name: tidy(b.from.name, 120), state: b.from.state } });
