# Earth Protectors

A third-person fighting and extraction game for the browser. The Hermits, soft violet things that live inside street
furniture, are moving into the world one district at a time. Each night you pick a district they have claimed, the lift drops
you on its real streets, and you have about five minutes to beat them all, one at a time, and get out.

## Two things are at stake

| | You get home | You do not |
|---|---|---|
| **District cleared** | saved, full pay, cores sold | saved, half pay, what you carried is lost |
| **District not cleared** | it is theirs, you keep your kit and cores | it is theirs, what you carried is lost |

The lift can be called at any time, so a night that goes wrong is a choice: the district or your kit.

## A duel

Only one Hermit takes you on at a time; the others stand back and watch. (Once the lift is called they forget their manners
and come two at a time.)

- **Strike** up to four times in a row. **Heavy strike** is slow, but takes their balance. Right after a dodge it becomes a flying one.
- A ring closes on whoever is about to hit you. **White: guard**, and if you raise it just as the ring closes, you parry: no
  damage, and they reel. **Red: dodge**, because no guard holds it.
- Guarding costs your balance. When it is gone, your guard breaks. The same goes for them: off balance, they take far more.
- **The gun** breaks up a blow before it lands. It holds a few shots, and every four strikes that land load one more.

## The signal weapon

Beat four Hermits in one night and your suit's own weapon comes down to you out of the sky. It stays until the lift leaves,
and with it comes a bar that fills as you fight. When it is full, you have a finishing move.

| Suit | Gift | Signal weapon | Finishing move |
|---|---|---|---|
| Caution Lynx | more time for a perfect parry | Warning Lance: the longest reach | Final Warning: a sign the size of a house comes down |
| Go Falcon | quicker, and dodges go further | Fast Lanes: two blades, twice the pace | Right of Way: through them and out on the other side |
| Stop Bull | blocking costs half the balance | Stop Hammer: breaks any stance | Full Stop: time stops, the hammer does not |
| Detour Shark | slip past a blow and they stumble on | Ring Road: throw it, and it comes back | Roundabout: drags them round, then lets go |

The suits are masked heroes in the manner of tokusatsu. Each is a road sign and an animal: the sign is on the chest and
becomes the weapon, the animal's head is the helmet. What they carry before that is road-crew kit: one thing for the hands
and one gun. Between nights you buy and improve both, buy gadgets and suits, build up the depot, and hire up to two people
to come along and take on their own opponents.

## The world

24 areas, each fought over on the real street plan of one place in it: Shibuya, Leicester Square, São Bento, San Marco,
Galata and so on. Three claims are open at a time, and a fourth comes every third night. You can answer one a night; a claim
nobody answers falls after three. Lost areas can be taken back but are harder, and they make their
neighbours worse. Twelve lost areas and the world is theirs. When every area is
decided and fewer than twelve are lost, you have won.

**Every district helps you in its own way** for as long as it is yours: the lamplighters of Paris give you more time to
parry, the bazaar of Istanbul sells tools for less, the couriers of São Paulo bring first aid every night. No two are alike.
From the fifth night the Hermits also come back for districts you saved, if they hold one next door. The help goes on until
the district falls, and ends that night. `src/gifts.js` has all 24.

## Controls

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Run, step around | WASD | left thumb | left stick |
| Look around | mouse | right thumb | right stick |
| Strike, heavy strike | left button, E | Strike, Heavy | X, Y |
| Guard and parry | right button or Shift | Guard | LB or LT |
| Dodge | Space | Dodge | A |
| Gun | R | Gun | RT |
| Finishing move, when the bar is full | F | Finish | RB |
| Next opponent | Q, Tab or wheel | Next | B |
| First aid, flare, floodlight | 1, 2, 3 | their buttons | D-pad left, down, right |
| Call the lift | L | Lift | D-pad up |
| Pause | Esc or P | II | |

## Running it

```
npx http-server -c-1 .     # any static server; there is no build step
npm test                   # the rules
npm run measure            # a bot plays many hunts and says how they went: node tools/measure.js [seconds] [skill] [hands]
```

Every push is tested. Pushes to the default branch are also published with GitHub Pages, once Settings > Pages > Source is
set to "GitHub Actions".

## Files

- `src/hunt.js` one night, with no drawing or browser code; `src/city.js` walls, sight and finding the way; `src/bot.js` plays hired hands and the measurements
- `src/campaign.js` the war, the depot and the crew; `src/data.js` every number and name; `src/areas.js` the districts
- `src/stage.js` streets, sky, light, camera; `src/actors.js` suits, `src/helmets.js` their animal heads, weapons, creatures, lift, and how they all move; `src/fx.js` effects; `src/worldmap.js`, `src/hud.js`, `src/audio.js`, `src/input.js`, `src/main.js`
- `tools/fetch_maps.py` cuts the districts out of open map data; `tools/make_world.py` cuts the world into areas

To move a district or add one, change `tools/areas.json` and `src/areas.js` (same order), then run the two Python tools.

## Credits

- Streets, buildings, water and trees: © OpenStreetMap contributors and Overture Maps Foundation, under the
  [ODbL](https://opendatacommons.org/licenses/odbl/). The files in `maps/` are derived from that data and are under the same licence.
- The outline of the land: Natural Earth, public domain.
- [three.js](https://threejs.org), MIT licence, in `vendor/`.
