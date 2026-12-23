# Catwalk

A match-3 roguelike: 150 levels on a branching map, six guardians, charms that last one run, and skills that last forever.

Plain JavaScript, HTML, and CSS. There is no build step and nothing to install.

## Run it

Open `index.html` in a browser, or serve the folder:

```
npm start        # then open http://localhost:8080
```

`npm start` downloads `http-server` through npx the first time. Any static server works.

## Files

Scripts load in this order and share globals on `window`.

| File | Global | What it does |
| --- | --- | --- |
| `js/i18n.js` | `tr` | English and Finnish. English text is the key; `tr('…')` looks it up. |
| `js/engine.js` | `Board` | Match-3 rules with no drawing. Every action returns a list of phases. Also runs in Node. |
| `js/levels.js` | `World` | Lands, map nodes and roads, board shapes, and the level generator (`levelDef(n)`). |
| `js/data.js` | `Data` | Skills, tricks, charms, prices, and level rewards. |
| `js/art.js` | `Art` | Gems, landscapes, characters, and icons, all drawn in code. |
| `js/audio.js` | `Snd` | Synthesised sound effects and music. |
| `js/play.js` | `Play` | The board on screen: animation, input, and the level header. |
| `js/main.js` | `Game` | Saves, the map, runs, stops, and every menu. |
| `css/style.css` | | All styling. |

### How a move travels

`Board.swap(i, j)` works out the whole turn at once and returns phases such as `swap`, `wave`, `fall`, and `boss`. `View.play()` in `play.js` animates each with the method named after it (`_wave`, `_fall`, and so on). To add a mechanic, push a new phase from the engine and add a matching `_name` method to `View`.

Phases made with `snap()` carry `moves`, `goals`, and `boss`. The `bad` phase (an invalid swap) does not.

## Where to change things

- **Skills, charms, tricks:** the lists at the top of `data.js`. `mods()` turns them into numbers for the board.
- **Rewards:** `reward()` in `data.js`. The lucky finish payout is in `cascade()` in `engine.js`.
- **Merchant prices:** `shop()` in `main.js`.
- **Which goals each land uses:** `TYPES` in `levels.js`.
- **Move limits:** the generated `TUNED` line in `levels.js`. Use the tuner instead of editing it by hand.

## Install and offline play

The game is a web app that can be installed and played with no connection. Host the folder on any HTTPS server, open it once, then use *Add to Home Screen* or the browser's install button. `sw.js` stores every file on that first visit.

**Run `npm run sw` before you deploy a change.** It updates the version in `sw.js`; without that, players keep the old files. `npm run check` fails if you forget. Players get the update the next time they open the game after fully closing it.

The service worker is off on `localhost` so edits show up at once. To test offline play, open `http://127.0.0.1:8080`.

## Translations

The game follows the browser's language until the player picks one in Settings. To add text, wrap the English in `tr('…')` and add the Finnish to `FI` in `js/i18n.js`. If you reword English text, update its key there too; `npm run check` reports missing and leftover keys. To add a language, add an entry to `LANGS`.

## Balance tools

These need Node. A bot plays the real engine.

```
npm run check      # looks for missing translations and broken boards; bad, groups, and stuck should be 0
npm run winrates   # win rate per land for each charm and trick
npm run runs       # simulates whole playthroughs, buying skills between runs
npm run tune       # recalculates move limits, level sizes, and guardian health
```

`npm run tune` **overwrites the TUNED line in `js/levels.js`** and takes a minute or two. Run it after changing rules or level layouts. The target win rates per land are `target` and `Q` in `tools/tune.js`. The bot isn't a person, so check the feel by playing.

## Saves

Progress is in `localStorage` under `foxfire-road-1` (the old name, kept so existing saves survive). The hosted version on claude.ai also syncs through `window.claude`; that code in `main.js` does nothing elsewhere and can be removed, along with the `<claude-share>` tag in `index.html`. Your hosted progress does not carry over by itself.

To jump ahead while testing, use the browser console:

```js
Game.S.embers = 5000; Game.save();
Game.playLevel(Game.NODES.find(n => n.level === 75)); // needs an active journey
```

Fonts (Grandstander and Nunito, both under the Open Font License) are in `fonts/`.
