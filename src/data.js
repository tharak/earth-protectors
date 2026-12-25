// Everything with a number or a name in it: suits, tools, the Pale, what the depot sells.

export const HUNT = { time: 300, lastCall: 45, afterSave: 50, liftWait: 13, board: 3.5, half: 150 };

/** The Signals. Each suit is a road sign: the helmet has the sign's outline, so you can tell them apart from above. */
export const SUITS = {
  caution: { name: 'Caution', price: 0, color: '#ffc21a', dark: '#2a2622', hp: 100, speed: 6.8, dashes: 1,
    gift: 'Hears trouble early: the radar reaches twice as far.', finisher: 'Final Warning', move: 'A sign the size of a house comes down where you aim.' },
  go: { name: 'Go', price: 900, color: '#12b76a', dark: '#12302a', hp: 85, speed: 7.7, dashes: 2,
    gift: 'Two dashes in a row.', finisher: 'Right of Way', move: 'You cross 24 metres in a blink and cut everything on the line.' },
  stop: { name: 'Stop', price: 1100, color: '#e5282f', dark: '#33181b', hp: 145, speed: 6.2, dashes: 1,
    gift: 'Takes a third less damage while standing still.', finisher: 'Full Stop', move: 'Everything within 17 metres of you freezes for four seconds.' },
  detour: { name: 'Detour', price: 1300, color: '#2b7bff', dark: '#15233f', hp: 100, speed: 7, dashes: 1,
    gift: 'Your shots bounce off a wall once.', finisher: 'Roundabout', move: 'A whirl drags them round and round, then lets go all at once.' },
};

/** Road-crew tools, put to other uses. dmg is per hit (per second for the welder). */
export const TOOLS = {
  rivet: { name: 'Rivet gun', kind: 'bolt', price: 0, dmg: 24, rate: 5.2, mag: 14, reserve: Infinity, reload: 1, spread: 0.02, speed: 72, range: 42, knock: 1.2, noise: 24, note: 'Always in the truck. Never runs dry.' },
  stapler: { name: 'Stapler', kind: 'bolt', price: 420, dmg: 12.5, rate: 13, mag: 42, reserve: 336, reload: 1.5, spread: 0.075, speed: 66, range: 32, knock: 0.6, noise: 26, auto: true, note: 'Thirteen staples a second.' },
  salter: { name: 'Salt spreader', kind: 'pellet', price: 560, dmg: 13, pellets: 9, rate: 1.5, mag: 6, reserve: 48, reload: 1.8, spread: 0.24, speed: 58, range: 17, knock: 5, noise: 30, note: 'The Pale hate salt. Best up close.' },
  driver: { name: 'Pile driver', kind: 'ram', price: 640, dmg: 125, rate: 1.5, mag: Infinity, reserve: Infinity, reload: 0, range: 4.8, arc: 0.95, knock: 13, noise: 16, note: 'Hits everything in front of you and sends it flying.' },
  welder: { name: 'Arc welder', kind: 'beam', price: 880, dmg: 105, rate: 0, mag: 100, drain: 17, reserve: 500, reload: 1.7, range: 13, chain: 3, noise: 18, auto: true, note: 'The arc jumps on to two more.' },
  mortar: { name: 'Flare mortar', kind: 'lob', price: 1050, dmg: 105, rate: 1.4, mag: 4, reserve: 28, reload: 2.2, range: 34, blast: 4.6, knock: 6, noise: 34, note: 'Goes over buildings. Leaves the street burning.' },
  transit: { name: 'Survey laser', kind: 'laser', price: 1250, dmg: 185, rate: 1.1, charge: 0.45, mag: 5, reserve: 40, reload: 1.9, range: 85, knock: 3, noise: 34, note: 'One line through everything on it.' },
};
export const markPrice = (id, mk) => Math.round((TOOLS[id].price || 420) * (mk === 1 ? 0.6 : 0.95) / 10) * 10;
export const markDamage = (mk) => 1 + (mk - 1) * 0.28;

export const GADGETS = {
  medkit: { name: 'First aid', price: 70, most: 3, note: 'Heals 60.' },
  flare: { name: 'Road flare', price: 60, most: 3, note: 'They run to the light for six seconds.' },
  flood: { name: 'Floodlight', price: 140, most: 2, note: 'Stands guard and shoots for 20 seconds.' },
};

export const DEPOT = {
  locker: { name: 'Bigger bag', price: [250, 500, 850], note: 'Room for 6 more cores.' },
  clinic: { name: 'Clinic', price: [300, 600, 1000], note: '12 more health in every suit.' },
  winch: { name: 'Faster winch', price: [250, 550, 900], note: 'The lift comes 3 seconds sooner.' },
  cover: { name: 'Insurance', price: [450, 1100], note: 'One more tool comes back when you do not.' },
  survey: { name: 'Survey', price: [350, 700], note: 'See roots on the radar from the start, then everything.' },
};

/** The Pale. weight is how much of the district one of them holds. */
export const PALE = {
  skitter: { name: 'Skitter', hp: 42, speed: 6.3, r: 0.55, weight: 1, worth: 7, dmg: 9, from: 1 },
  loiterer: { name: 'Loiterer', hp: 95, speed: 4.7, r: 0.6, weight: 2, worth: 15, dmg: 20, from: 1 },
  gargler: { name: 'Gargler', hp: 85, speed: 3.4, r: 0.85, weight: 2, worth: 17, dmg: 19, from: 2 },
  bulwark: { name: 'Bulwark', hp: 230, speed: 2.9, r: 1.05, weight: 3, worth: 32, dmg: 26, from: 3 },
  choir: { name: 'Choir', hp: 120, speed: 3.6, r: 0.8, weight: 3, worth: 36, dmg: 11, from: 4 },
  root: { name: 'Root', hp: 330, speed: 0, r: 1.5, weight: 6, worth: 60, dmg: 0, from: 1 },
  bellwether: { name: 'Bellwether', hp: 1150, speed: 4.2, r: 1.9, weight: 12, worth: 220, dmg: 28, boss: ['charge', 'slam', 'charge', 'leap'] },
  chandelier: { name: 'Chandelier', hp: 1000, speed: 3.4, r: 1.8, weight: 12, worth: 220, dmg: 14, boss: ['spiral', 'fan', 'summon', 'leap'] },
  stiltwalker: { name: 'Stiltwalker', hp: 1050, speed: 4.6, r: 1.7, weight: 12, worth: 220, dmg: 22, boss: ['stab', 'fan', 'leap', 'stab'] },
};

export const BAG = 14;
export const CREW_NAMES = ['Inês', 'Bram', 'Noor', 'Tomo', 'Zuri', 'Pavel', 'Lupe', 'Sefa', 'Anouk', 'Dede', 'Rui', 'Mirela', 'Kofi', 'Yuna', 'Olek', 'Tala'];
