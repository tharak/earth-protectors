# Earth Extraction

A top-down 3D extraction game for the browser. The Pale are settling the world one district at a time. Each night
you pick a district they have claimed, the lift drops you on its real streets, and you have about five minutes to clear it.

## Two things are at stake

| | You get home | You do not |
|---|---|---|
| **District cleared** | saved, full pay, cores sold | saved, half pay, what you carried is lost |
| **District not cleared** | it goes pale, you keep your kit and cores | it goes pale, what you carried is lost |

The lift can be called at any time, so a night that goes wrong is a choice: the district or your kit.

## The world

24 areas, each fought over on the real street plan of one place in it: Shibuya, Leicester Square, São Bento, San Marco,
Galata and so on. Three claims are open at a time, and a fourth comes every third night. You can answer one a night; a claim
nobody answers falls after three. Saved areas stay saved, pale ones can be taken back but are harder, and they make their
neighbours worse. Twelve pale areas and the world is lost. When every area is decided and fewer than twelve are pale, you have won.

## The Signals

Masked suits in the manner of tokusatsu heroes, each designed after a road sign, whose outline is the crest on the helmet.

| Suit | Gift | Finisher |
|---|---|---|
| Caution | radar reaches further | Final Warning: a sign the size of a house comes down |
| Go | two dashes | Right of Way: cuts everything on a 24 metre line |
| Stop | tough while standing still | Full Stop: freezes everything around |
| Detour | shots bounce once | Roundabout: drags them round, then lets go |

Their weapons are road-crew tools. Between nights you buy and improve tools, gadgets and suits, build up the depot, and hire
up to two people to come along.

## Controls

| | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Run | WASD | left thumb | left stick |
| Aim and fire | mouse | right thumb, pushed out to fire | right stick, RT |
| Dash (nothing hurts you meanwhile) | Space | Dash | A or LB |
| Finisher, when the bar is full | F or right button | Finish | RB or B |
| Swap, reload | Q, R | Swap | Y, X |
| First aid, flare, floodlight | 1, 2, 3 | their buttons | D-pad left: first aid, right: floodlight |
| Call the lift | L | Lift | D-pad up |
| Pause | Esc | II | |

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
- `src/stage.js` streets, light, camera; `src/actors.js` suits, creatures, lift; `src/fx.js` effects; `src/worldmap.js`, `src/hud.js`, `src/audio.js`, `src/input.js`, `src/main.js`
- `tools/fetch_maps.py` cuts the districts out of open map data; `tools/make_world.py` cuts the world into areas

To move a district or add one, change `tools/areas.json` and `src/areas.js` (same order), then run the two Python tools.

## Credits

- Streets, buildings, water and trees: © OpenStreetMap contributors and Overture Maps Foundation, under the
  [ODbL](https://opendatacommons.org/licenses/odbl/). The files in `maps/` are derived from that data and are under the same licence.
- The outline of the land: Natural Earth, public domain.
- [three.js](https://threejs.org), MIT licence, in `vendor/`.
