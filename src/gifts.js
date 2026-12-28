// What each district does for you as long as it is yours. No two are alike, and all of it stops the night it falls.
import { AREAS } from './areas.js';

/** By district: what it is called, what it says, and what it adds. The keys are read in campaign.js and hunt.js. */
export const GIFTS = {
  sanfrancisco: ['The cable car crew', 'The lift comes 3 seconds sooner.', { winch: 1 }],
  chicago: ['The steelworkers', 'Heavy strikes hit 15% harder.', { heavy: 0.15 }],
  newyork: ['The big screens', 'The bar for your finishing move fills 25% faster.', { meter: 0.25 }],
  mexico: ['The clinic behind the cathedral', '12 more health in every suit.', { hp: 12 }],
  bogota: ['The cycle lanes', 'Everyone runs 6% faster.', { speed: 0.06 }],
  saopaulo: ['The motorbike couriers', 'One first aid kit every night, free.', { medkit: 1 }],
  buenosaires: ['The dance halls', 'Twice as long for a flying strike after a dodge.', { late: 0.3 }],
  reykjavik: ['The power station', 'One floodlight every night, free.', { flood: 1 }],
  london: ['The lost property office', 'One more tool comes back when you do not.', { cover: 1 }],
  paris: ['The lamplighters', 'A fifth more time for a perfect parry.', { parry: 0.2 }],
  venice: ['The boatmen', 'Full pay for a saved district, even if you miss the lift.', { ferry: 1 }],
  rome: ['The stonemasons', 'Strikes hit 7% harder.', { hand: 0.07 }],
  berlin: ['The machine shops', 'Improving a tool costs a quarter less.', { mark: 0.25 }],
  istanbul: ['The bazaar', 'Tools cost a fifth less.', { tools: 0.2 }],
  cairo: ['The coppersmiths', 'Cores sell for a quarter more.', { cores: 0.25 }],
  lagos: ['The island market', '60 more pay every night.', { wage: 60 }],
  nairobi: ['Traffic control', '30 more seconds in every district.', { clock: 30 }],
  capetown: ['The harbour radio', 'Your signal weapon comes one kill sooner.', { line: 1 }],
  mumbai: ['The lunchbox carriers', 'Room for 3 more cores.', { bag: 3 }],
  bangkok: ['The boxing gyms', 'Blocking costs a fifth less balance.', { brace: 0.2 }],
  shanghai: ['The river docks', 'One more shot in every gun.', { mag: 1 }],
  seoul: ['The all-night schools', 'Your crew fights better.', { crew: 0.1 }],
  tokyo: ['The costume makers', 'Suits cost a quarter less.', { suits: 0.25 }],
  sydney: ['The surf lifesavers', 'Hiring costs a third less.', { hire: 0.33 }],
};
export const giftOf = (i) => { const [name, note, adds] = GIFTS[AREAS[i].id]; return { name, note, adds }; };

/** Yours: saved, also while the Hermits are trying to get it back. */
export const isHeld = (a) => a.state === 'saved' || (a.state === 'claimed' && !!a.again);

/** Everything that the districts you hold add up to. */
export function gifts(w) {
  const sum = {};
  w.areas.forEach((a, i) => { if (isHeld(a)) for (const [k, v] of Object.entries(giftOf(i).adds)) sum[k] = (sum[k] || 0) + v; });
  return sum;
}
