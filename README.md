# Radar Bunker Defense

![Concept art: A soldier guards a glowing reactor core with mines and rifle fire as alien crawlers pour in; a radar shows them all.](docs/concept-art.svg)

Hold a military research bunker against waves of aliens, guided by a sweeping radar.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://radar-bunker-defense.vercel.app

![radar-bunker-defense Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, sim.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["begin, layer, panel, paintConsole"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["React"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features

- **5-wave alien assault** — crawler swarms, spitter ranged attacks, and
  brute heavies in escalating compositions (4 → 18 hostiles)
- **Full-tactical radar** — the beta's signature: every alien, mine, your
  position, and the core rendered live on a minimap panel
- **Contact mines** — place ahead of you (SPACE); 0.8 s arm time, proximity
  trigger, 90 damage in 2.6 cells, and chain detonation between mines
- **Hitscan rifle** — 12 damage per shot at 6 rounds/sec with slight spread
- **Dual lose conditions** — you (100 HP) or the RADAR BUNKER DEFENSE core (20
  integrity); aliens reaching the core deal class damage on impact
- **Between-wave lull** — 5 seconds to reposition and re-mine

## How to play / controls

Open `game/index.html` in a browser — fully self-contained, no build.

| Input | Action |
|---|---|
| WASD / arrows | Move |
| Mouse | Aim |
| Left click (hold) | Fire rifle |
| SPACE / ENTER | Place mine at aim point |
| P | Pause |
| F1 / ENTER | Start (title) / restart (end) |

The radar is your real weapon: hostiles funnel toward the core from the
north and south gates, so mine the lanes they must cross rather than
chasing them. Spitters stop at range 7 and lob shots — keep moving or cut
them down first. Brutes soak damage; focus fire or mine them early.

## Getting started / how to run

1. Open `game/index.html` — nothing to install.
2. Press F1 or ENTER (as in "F1 - Start game").
4. Headless check: `node game/tests/smoke.js` → 16 assertions covering
   waves, ballistics, mines, core damage, death, full-clear win, soak.

## Game content / modes

One facility (40 × 15 cells): a central corridor hall, north and south
wing rooms, the walled RADAR BUNKER DEFENSE vault, and two breach gates. Five waves
table-fixed in `data.js`. No upgrades or pickups — positioning and mines
are the entire toolkit, matching the spare beta.

## Project structure

```
README.md / TITLE.txt / DESCRIPTION.txt / TOPICS.txt / TODO.md / LICENSE
BUILD_COMMANDS.txt     lint + smoke
docs/                   BUILD_PLAN, KNOWN_ISSUES, PLAYTEST
wiki/                   markdown wiki + generated index.html
game/
  index.html            entry point
  css/style.css         styling
  js/data.js            map, player, alien types, waves (invented stats)
  js/sim.js             defense simulation core
  js/render.js          renderer + radar panel + HUD
  js/game.js            input + loop
  tests/smoke.js        Node test suite (16 assertions)
```

## Roadmap / known issues

`TODO.md` tracks recovery of the real binaries, upgrade systems, and more levels.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
