// Everything with a number or a name in it: suits, tools, the Hermits, what the depot sells.

export const HUNT = { time: 300, lastCall: 45, afterSave: 50, liftWait: 13, board: 3.5, half: 150 };

/** The Signals. Each suit is a road sign and an animal: the sign is on the chest and is the weapon that comes to it, the animal is the helmet. */
export const SUITS = {
  caution: { name: 'Caution Lynx', price: 0, color: '#ffc21a', dark: '#2a2622', hp: 110, speed: 6.6,
    gift: 'Sees it coming: the moment for a perfect parry lasts half as long again.', finisher: 'Final Warning', move: 'The lance goes in, and a sign the size of a house comes down on it.' },
  go: { name: 'Go Falcon', price: 900, color: '#12b76a', dark: '#12302a', hp: 95, speed: 7.4, quick: 1.12,
    gift: 'Everything is a little quicker, and a dodge goes further.', finisher: 'Right of Way', move: 'Through them and out on the other side before they notice.' },
  stop: { name: 'Stop Bull', price: 1100, color: '#e5282f', dark: '#33181b', hp: 150, speed: 6.1,
    gift: 'Blocking costs half the balance.', finisher: 'Full Stop', move: 'Time stops. The hammer does not.' },
  detour: { name: 'Detour Shark', price: 1300, color: '#2b7bff', dark: '#15233f', hp: 110, speed: 6.8,
    gift: 'Slip past a blow at the last moment and they stumble on without you.', finisher: 'Roundabout', move: 'The ring drags them round and round, then lets go all at once.' },
};

/** What comes down when you have beaten enough of them in one night. It stays until the lift leaves. */
export const SIGNAL_AT = 4;
export const SIGNALS = {
  caution: { name: 'Warning Lance', dmg: 27, speed: 1.02, reach: 3.5, sway: 17, note: 'The longest reach there is.' },
  go: { name: 'Fast Lanes', dmg: 18.5, speed: 1.5, reach: 2.6, sway: 11, note: 'Two blades, twice the pace.' },
  stop: { name: 'Stop Hammer', dmg: 42, speed: 0.78, reach: 3, sway: 34, note: 'Breaks any stance in two or three blows.' },
  detour: { name: 'Ring Road', dmg: 25, speed: 1.08, reach: 3, sway: 15, throws: 11, note: 'The heavy strike throws it, and it comes back.' },
};

/** What you carry: one thing for your hands and one gun. Hands win fights; the gun breaks up a blow from further off. */
export const TOOLS = {
  gloves: { name: 'Work gloves', kind: 'hand', price: 0, dmg: 10, speed: 1.12, reach: 1.9, sway: 8.5, note: 'Fists and boots. Always in the truck.' },
  crowbar: { name: 'Crowbar', kind: 'hand', price: 260, dmg: 14, speed: 1, reach: 2.3, sway: 10.5, note: 'Good at everything.' },
  shovel: { name: 'Road shovel', kind: 'hand', price: 430, dmg: 16, speed: 0.92, reach: 2.9, sway: 12, note: 'Keeps them a step further away.' },
  saw: { name: 'Disc cutter', kind: 'hand', price: 640, dmg: 18, speed: 1.05, reach: 2.2, sway: 10, cuts: true, note: 'Goes through a block as if it were not there.' },
  maul: { name: 'Sledgehammer', kind: 'hand', price: 820, dmg: 27, speed: 0.72, reach: 2.6, sway: 26, note: 'Slow. Nothing stays on its feet for long.' },
  driver: { name: 'Pile driver', kind: 'hand', price: 1100, dmg: 23, speed: 0.88, reach: 2.2, sway: 18, heavy: 1.45, note: 'The heavy strike is the point of it.' },
  rivet: { name: 'Rivet gun', kind: 'gun', price: 0, dmg: 14, sway: 14, mag: 4, range: 26, note: 'Always in the truck.' },
  stapler: { name: 'Stapler', kind: 'gun', price: 380, dmg: 8, times: 4, sway: 6, mag: 4, range: 20, note: 'Four staples at a time.' },
  salter: { name: 'Salt spreader', kind: 'gun', price: 560, dmg: 44, sway: 48, mag: 2, range: 8, note: 'Hermits hate salt. Best up close.' },
  transit: { name: 'Survey laser', kind: 'gun', price: 1250, dmg: 105, sway: 30, mag: 1, range: 60, through: true, note: 'One shot, through everything on the line.' },
};
export const LOAD_AFTER = 4; // strikes that land put one shot back into the gun
export const markPrice = (id, mk) => Math.round((TOOLS[id].price || 300) * (mk === 1 ? 0.6 : 0.95) / 10) * 10;
export const markDamage = (mk) => 1 + (mk - 1) * 0.22;

/** Your strikes, for any weapon. hit and end in seconds, step in metres, dmg and sway times the weapon's own. */
export const CHAIN = [
  { hit: 0.12, end: 0.34, arc: 0.95, dmg: 1, sway: 1, step: 1.2 },
  { hit: 0.12, end: 0.36, arc: 0.95, dmg: 1, sway: 1, step: 1.2 },
  { hit: 0.16, end: 0.44, arc: 1.05, dmg: 1.25, sway: 1.3, step: 1.4 },
  { hit: 0.25, end: 0.74, arc: 1.15, dmg: 2, sway: 2, step: 1.8, knock: 7 },
];
export const HEAVY = { hit: 0.42, end: 0.86, arc: 0.85, dmg: 2.4, sway: 3.3, step: 2.2, knock: 5, heavy: true };
export const FLYING = { hit: 0.28, end: 0.66, arc: 0.9, dmg: 2.2, sway: 3, step: 6.5, knock: 9, heavy: true }; // a heavy strike right after a dodge
export const GUARD = { parry: 0.2, again: 0.32, chip: 0.15, cost: 2.1 };

export const GADGETS = {
  medkit: { name: 'First aid', price: 70, most: 3, note: 'Heals 60.' },
  flare: { name: 'Road flare', price: 60, most: 3, note: 'Blinds everything close by for a moment.' },
  flood: { name: 'Floodlight', price: 140, most: 2, note: 'In its light they lose their balance twice as fast, for 14 seconds.' },
};

export const DEPOT = {
  locker: { name: 'Bigger bag', price: [250, 500, 850], note: 'Room for 3 more cores.' },
  clinic: { name: 'Clinic', price: [300, 600, 1000], note: '12 more health in every suit.' },
  line: { name: 'Direct line', price: [650], note: 'Your signal weapon comes one kill sooner.' },
  winch: { name: 'Faster winch', price: [250, 550, 900], note: 'The lift comes 3 seconds sooner.' },
  cover: { name: 'Insurance', price: [450, 1100], note: 'One more tool comes back when you do not.' },
};

/**
 * The Hermits: soft things that live in whatever a city leaves lying about. They fight one at a time; it is a matter of manners.
 * steady: how much balance they have. moves: wind is the time you have to react, red cannot be blocked, near and far say when they use it.
 */
export const HERMITS = {
  cone: { name: 'Cone', hp: 160, steady: 58, speed: 5.6, r: 0.5, weight: 2, worth: 24, dmg: 12, from: 1, keep: 1.8, moves: [
    { pose: 'thrust', wind: 0.44, reach: 1.6, arc: 0.8, step: 1.3, rest: 0.6 },
    { pose: 'swing', wind: 0.38, reach: 1.6, arc: 0.9, step: 1, rest: 0.7, dmg: 0.7, hits: [0, 0.3] },
    { pose: 'crouch', wind: 0.72, reach: 1.7, arc: 0.9, step: 4.6, rest: 0.95, dmg: 1.5, near: 2.2, far: 6, red: true }] },
  lamp: { name: 'Lamp post', hp: 250, steady: 82, speed: 4.4, r: 0.5, weight: 3, worth: 38, dmg: 18, from: 1, keep: 2.8, moves: [
    { pose: 'swing', wind: 0.62, reach: 2.9, arc: 1.4, step: 0.9, rest: 0.75 },
    { pose: 'swing', wind: 0.58, reach: 2.9, arc: 1.4, step: 0.9, rest: 0.85, dmg: 0.8, hits: [0, 0.46] },
    { pose: 'slam', wind: 0.92, reach: 3.2, arc: 0.5, step: 0.8, rest: 1.25, dmg: 1.6, red: true }] },
  hydrant: { name: 'Hydrant', hp: 280, steady: 92, speed: 3.8, r: 0.7, weight: 3, worth: 42, dmg: 17, from: 2, keep: 2.6, moves: [
    { pose: 'thrust', wind: 0.5, reach: 1.7, arc: 0.9, step: 1.6, rest: 0.7 },
    { pose: 'shoot', wind: 0.62, shoot: 1, speed: 15, rest: 0.6, near: 3.5, far: 17 },
    { pose: 'slam', wind: 0.85, reach: 2.6, arc: 3.2, step: 0, rest: 1.15, dmg: 1.4, red: true }] },
  shutter: { name: 'Shutter', hp: 345, steady: 131, speed: 3.4, r: 0.85, weight: 4, worth: 58, dmg: 20, from: 3, keep: 2, wall: true, moves: [
    { pose: 'thrust', wind: 0.62, reach: 1.9, arc: 1, step: 1.5, rest: 0.95 },
    { pose: 'swing', wind: 0.66, reach: 2, arc: 1.1, step: 1.2, rest: 1.05, dmg: 0.8, hits: [0, 0.5] },
    { pose: 'crouch', wind: 0.85, reach: 1.9, arc: 0.9, step: 8.5, rest: 1.4, dmg: 1.4, near: 3.5, far: 11, red: true }] },
  tannoy: { name: 'Tannoy', hp: 280, steady: 88, speed: 4.8, r: 0.6, weight: 4, worth: 60, dmg: 18, from: 4, keep: 3.4, moves: [
    { pose: 'thrust', wind: 0.36, reach: 2, arc: 0.8, step: 2, rest: 0.6, dmg: 0.8 },
    { pose: 'shoot', wind: 0.66, shoot: 3, speed: 13, rest: 0.6, near: 3.5, far: 18 },
    { pose: 'swing', wind: 0.4, reach: 2, arc: 1, step: 1.4, rest: 0.8, dmg: 0.65, hits: [0, 0.26, 0.62] },
    { pose: 'slam', wind: 0.9, ring: 11, rest: 1.1, red: true }] },
  skip: { name: 'Skip', hp: 495, steady: 169, speed: 3, r: 1.05, weight: 5, worth: 85, dmg: 24, from: 1, keep: 2.2, moves: [
    { pose: 'swing', wind: 0.8, reach: 2.5, arc: 1.2, step: 1.4, rest: 0.95 },
    { pose: 'thrust', wind: 0.66, reach: 2.3, arc: 0.9, step: 1.1, rest: 1.05, dmg: 0.7, hits: [0, 0.48, 1.1] },
    { pose: 'slam', wind: 1.02, reach: 3.1, arc: 3.2, step: 0.6, rest: 1.4, dmg: 1.5, red: true }] },
  tram: { name: 'Last Tram', hp: 1805, steady: 276, speed: 4.6, r: 1.5, weight: 8, worth: 270, dmg: 22, boss: true, keep: 3, moves: [
    { pose: 'swing', wind: 0.66, reach: 2.9, arc: 1.2, step: 1.4, rest: 0.8, hits: [0, 0.5] },
    { pose: 'crouch', wind: 0.95, reach: 2.3, arc: 1, step: 13, rest: 1.35, dmg: 1.4, near: 4.5, far: 18, red: true },
    { pose: 'thrust', wind: 0.55, reach: 2.8, arc: 0.8, step: 2.4, rest: 0.75 },
    { pose: 'slam', wind: 0.95, ring: 15, reach: 3.2, arc: 3.2, rest: 1.2, red: true, late: true }] },
  carousel: { name: 'Carousel', hp: 1680, steady: 254, speed: 4, r: 1.5, weight: 8, worth: 270, dmg: 18, boss: true, keep: 3.4, moves: [
    { pose: 'spin', wind: 0.72, reach: 3.1, arc: 3.2, step: 2.4, rest: 1.05, dmg: 0.7, hits: [0, 0.42, 0.84, 1.26] },
    { pose: 'shoot', wind: 0.66, shoot: 5, speed: 12, rest: 0.6, near: 4, far: 22 },
    { pose: 'thrust', wind: 0.6, reach: 2.8, arc: 0.9, step: 3, rest: 0.75 },
    { pose: 'slam', wind: 0.92, ring: 15, rest: 1.05, red: true },
    { pose: 'spin', wind: 0.6, reach: 3.1, arc: 3.2, step: 6, rest: 1.2, dmg: 0.7, hits: [0, 0.34, 0.68, 1.02, 1.36], late: true }] },
  crane: { name: 'Tower Crane', hp: 1680, steady: 246, speed: 4.6, r: 1.35, weight: 8, worth: 270, dmg: 21, boss: true, keep: 3.8, moves: [
    { pose: 'thrust', wind: 0.56, reach: 4.2, arc: 0.5, step: 1.4, rest: 0.75 },
    { pose: 'swing', wind: 0.8, reach: 4.4, arc: 1.5, step: 0.8, rest: 1, hits: [0, 0.62] },
    { pose: 'slam', wind: 1, reach: 4.4, arc: 0.5, step: 1, rest: 1.35, dmg: 1.5, red: true },
    { pose: 'shoot', wind: 0.7, drop: 3, rest: 0.7, near: 5, far: 24, red: true },
    { pose: 'thrust', wind: 0.5, reach: 4.2, arc: 0.6, step: 1.4, rest: 0.95, dmg: 0.75, hits: [0, 0.36, 0.72], late: true }] },
};

export const BAG = 7;
export const CREW_NAMES = ['Inês', 'Bram', 'Noor', 'Tomo', 'Zuri', 'Pavel', 'Lupe', 'Sefa', 'Anouk', 'Dede', 'Rui', 'Mirela', 'Kofi', 'Yuna', 'Olek', 'Tala'];
