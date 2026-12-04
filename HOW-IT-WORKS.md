# Anthonian Navigation: how the code is organised

Type a room (e.g. `D112`) and the app shows directions with **BFS** and **DFS** on our own map.

## Files (in the order they load)

| File | What it does |
|---|---|
| `index.html` | The page and the panel (search, floors, algorithm choice, buttons) |
| `style.css` | All the looks. Sections are marked with `=====` headers (Low / Mid quality are at the bottom) |
| `data.js` | Settings you may want to change |
| `my-layout.js`, `my-navigator.js` | **Our map data** exported from the 3D page (only these two change when the map changes) |
| `layout.js` | Turns the two map files into places and walking paths |
| `plan.js` | Puts the map on the real Earth (for GPS) |
| `graph.js` | **The algorithms: `bfs()` and `dfs()`** plus the graph and distance helpers |
| `artmap.js`, `campus-view.html` | The 2D / 3D map and the link to the panel |
| `ar.js` | The AR guide (camera and arrow) |
| `zone.js` | The "Where am I?" card |
| `share.js` | "Share my location" |
| `effects.js` | Low / Mid / High quality (the gear button) |
| `app.js` | Connects everything: buttons, search, GPS, showing the route |
| `sw.js`, `manifest.webmanifest` | Works offline and can be installed as an app |

## Circle colors and types (from the layout editor)

- **Orange** = outside. **Any other color** = inside a building (one color per building, so two hallways never join by accident).
- Type **Entrance** with no building = the Main Gate. The circle named **Main Exit** = the Campus Exit.
- Type **Entrance / Exit** with a building = that building's door. It joins the closest hallway circle inside.
- Type **Stairs** joins the hallway next to it.

## Where the rooms come from

- Rooms in `my-navigator.js` (the 3D page) are searchable.
- Every **named room in `my-layout.js`** is searchable too (for example `O-101`, `Dw109`). `layout.js` section 5 adds them, so you do not need to type them twice.
- Building names come from the layout names (`n` in `my-layout.js`), for example Omen Building and Chapel.

## How a search works

1. `app.js` reads the room you typed and finds its place (`graph.js`).
2. `graph.js` builds the graph: each place is a node, each walkable link is an edge.
3. `bfs(start, goal)` visits places level by level, so it gives the **fewest steps**.
4. `dfs(...)` goes as deep as it can first (nearest-to-goal neighbour first), so its path can be longer.
5. `app.js` sends the path to the map (`artmap.js`) and writes the directions.

## When you change something

- Change `CACHE_NAME` in `sw.js` (`v74` to `v75`) so phones get the new files.
- If you add a new file, add its name to `NEEDED_FILES` in `sw.js`.
