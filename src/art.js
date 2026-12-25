// Small drawings for the depot, in SVG.
import { SUITS } from './data.js';
import { TAU } from './util.js';

const poly = (n, turn, r) => Array.from({ length: n }, (_, i) => { const a = turn + i / n * TAU; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`; }).join(' ');
export const sign = (kind, r, fill) => kind === 'caution' ? `<polygon points="${poly(3, -Math.PI / 2, r * 1.12)}" fill="${fill}"/>` : kind === 'stop' ? `<polygon points="${poly(8, Math.PI / 8, r)}" fill="${fill}"/>` : kind === 'go' ? `<path transform="scale(${r / 10})" d="M0-12 10-1H4.300V8.500H-4.300V-1H-10z" fill="${fill}"/>` : `<circle r="${(r * 0.74).toFixed(1)}" fill="none" stroke="${fill}" stroke-width="${(r * 0.5).toFixed(1)}"/>`;
export function suitArt(kind) {
  const s = SUITS[kind], scarf = kind === 'stop' ? '#fff6e0' : kind === 'caution' ? '#d8322c' : '#fff0c9';
  return `<svg viewBox="-60 -52 120 100" aria-hidden="true"><g transform="translate(0 -24)">${sign(kind, 25, '#f7f4ea')}${sign(kind, 19, s.color)}</g><path d="M-14 22C-30 24-42 18-56 30-44 34-30 36-12 31z" fill="${scarf}"/><path d="M-38 48C-37 28-24 22 0 22S37 28 38 48z" fill="${s.dark}"/><path d="M-39 48C-39 32-33 26-20 25L-15 48zM39 48C39 32 33 26 20 25L15 48zM-14 33H14L9 48H-9z" fill="${s.color}"/><path d="M-13 38H13V42H-13z" fill="#f7f4ea"/><path d="M-20 0C-20-16-12-23 0-23S20-16 20 0C20 14 12 25 0 25S-20 14-20 0z" fill="${s.color}"/><path d="M-17-6H17L14 7H-14z" fill="#0d0e14"/><path d="M-13-1.500H13" stroke="#ffe27a" stroke-width="3"/><path d="M-8 12H8L5 21H-5z" fill="#f7f4ea"/></svg>`;
}
const TOOL_ART = {
  rivet: '<path d="M20 24H82V38H20z" fill="#d9d4c8"/><path d="M82 27H94V35H82z" fill="#8f929a"/><path d="M26 38H42L37 62H23z" fill="#8f929a"/><path d="M46 38V47H56" fill="none" stroke="#8f929a" stroke-width="4"/>',
  stapler: '<path d="M12 22H94L100 30V38H12z" fill="#e8632c"/><path d="M12 38H88V44H12z" fill="#c7c4bb"/><path d="M30 44H46L42 66H27z" fill="#8f929a"/><path d="M60 44H72V60H60z" fill="#8f929a"/>',
  salter: '<path d="M14 14H52L46 40H20z" fill="#f0efe9"/><path d="M46 28H88L102 18V52L88 42H44z" fill="#8f929a"/><path d="M24 40H38V62H24z" fill="#8f929a"/><path d="M18 20H48" stroke="#0b57b8" stroke-width="5"/>',
  driver: '<path d="M10 20H62V48H10z" fill="#f2b21b"/><path d="M62 26H92V42H62z" fill="#a9acb3"/><path d="M92 18H104V50H92z" fill="#c7c4bb"/><path d="M18 48V60H44V48" fill="none" stroke="#8f929a" stroke-width="5"/><path d="M20 26 30 42M34 26 44 42M48 26 58 42" stroke="#16150f" stroke-width="5"/>',
  welder: '<path d="M16 20H60V46H16z" fill="#2f7f8c"/><path d="M60 29H88V37H60z" fill="#c7c4bb"/><path d="M88 33 96 24 94 32 106 30 95 38 98 46z" fill="#8fe9ff"/><path d="M24 46H38L35 64H22z" fill="#8f929a"/>',
  mortar: '<path d="M10 22H84V46H10z" fill="#c23b2e"/><path d="M84 18H98V50H84z" fill="#8f929a"/><path d="M34 46H50L46 66H31z" fill="#8f929a"/><path d="M18 28H76" stroke="#f7f4ea" stroke-width="4"/>',
  transit: '<path d="M14 18H48V48H14z" fill="#f0c419"/><path d="M48 28H102V37H48z" fill="#8f929a"/><circle cx="31" cy="33" r="8" fill="#16150f"/><path d="M28 48 20 68M34 48 42 68" stroke="#8f929a" stroke-width="5"/><path d="M102 32.500H116" stroke="#ff5147" stroke-width="3"/>',
};
export const toolArt = (id) => `<svg viewBox="0 0 120 74" aria-hidden="true">${TOOL_ART[id]}</svg>`;
