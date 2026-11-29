# What I replaced (do it by hand)

Do **all** the steps before testing. Doing only some of them will break the app. Make a copy of your folder first.

**Already using my first ZIP?** Since then, only `campus-view.html` and `sw.js` changed (plus one number in `README.md`). Replace those two and stop.

## Step 1: Add these 4 NEW files

| File | What it does |
|---|---|
| `campus-view.html` | your 3D page, made to work inside the app |
| `artmap.js` | connects the app to your map |
| `my-layout.js` | your layout JSON |
| `my-navigator.js` | your navigator data JSON |

## Step 2: Replace these 2 files COMPLETELY

Delete everything inside, then paste the new file.

- `layout.js`: now builds rooms and paths from your two JSON files.
- `data.js`: now holds settings only. If you changed GPS numbers (`PLAN`, `REAL_GATE`), note them first and compare.

## Step 3: Edit these 9 files

**Easiest and safest: replace each whole file.** To edit by hand, use the changes below. In each file, do them in order: search for the FIND code, then put the new code in its place.

If a FIND code is not in your file, your version is different: replace the whole file.

---

### index.html

Loads your files and the new map. Removed the old map library and buttons.

**Change 1 of 5. FIND**
```html
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css">
```
**DELETE it** (put nothing in its place).

**Change 2 of 5. FIND**
```html
      <!-- Layers button (like Google Maps): a small picture of the other look. Tap = switch. -->
      <button id="lookToggle" class="look-btn" type="button" data-next="plan" aria-label="Switch to the plan map">
        <span class="look-thumb" aria-hidden="true"></span>
        <span id="lookLabel" class="look-label">Plan</span>
      </button>
      <!-- 3D / 2D button, right of it. Maroon while 3D is on. -->
```
**REPLACE WITH**
```html
      <!-- 3D / 2D button. Maroon while 3D is on. -->
```

**Change 3 of 5. FIND**
```html
        <label class="check"><input type="checkbox" id="coordMode"> Coordinate helper (click map = show plan x, y)</label>

        <fieldset class="plan-tools">
          <legend>Line up the plan</legend>
          <p class="hint">Tick Show street map, then turn and resize the plan until the National Road on the plan covers the real road. Untick it when you are done, and copy the numbers below into <code>PLAN</code> in data.js.</p>

          <!-- Fix "the plan is far from me": use your phone's GPS to put the plan where you really are -->
          <p class="hint"><strong>Plan far from you?</strong> Stand on campus, tap the round location button, then press the button below. Then tick the box and tap the spot on the plan where you are standing.</p>
          <button id="planToMe" class="btn-outline" type="button">Bring the plan to my location</button>
          <label class="check"><input type="checkbox" id="planPin"> I'm standing here: tap my spot on the plan</label>
          <button id="planReset" class="btn-outline" type="button">Undo: use the numbers from data.js</button>

          <label class="check"><input type="checkbox" id="streetMap"> Show street map</label>
```
**REPLACE WITH**
```html
        <label class="check"><input type="checkbox" id="coordMode"> Coordinate helper (click map = show map x, y)</label>
        <label class="check"><input type="checkbox" id="showNetwork"> Show walking points (circle numbers and paths)</label>

        <fieldset class="plan-tools">
          <legend>Line up the map</legend>
          <p class="hint">These settings only change where GPS puts your blue dot. When the dot is right, copy the numbers below into <code>PLAN</code> in data.js.</p>

          <!-- Fix "the plan is far from me": use your phone's GPS to put the plan where you really are -->
          <p class="hint"><strong>Map far from you?</strong> Stand on campus, tap the round location button, then press the button below. Then tick the box and tap the spot on the map where you are standing.</p>
          <button id="planToMe" class="btn-outline" type="button">Bring the map to my location</button>
          <label class="check"><input type="checkbox" id="planPin"> I'm standing here: tap my spot on the map</label>
          <button id="planReset" class="btn-outline" type="button">Undo: use the numbers from data.js</button>
```

**Change 4 of 5. FIND**
```html
          <label class="slider">Size (meters per pixel) <output id="planSizeOut"></output>
            <input id="planSize" type="range" min="0.15" max="1" step="0.01">
          </label>
          <label class="slider">Plan opacity <output id="planOpacityOut"></output>
            <input id="planOpacity" type="range" min="0.2" max="1" step="0.05">
          </label>

          <label class="check"><input type="checkbox" id="planMove"> Move plan (click map = new plan center)</label>
          <div class="nudge" role="group" aria-label="Move the plan 2 meters">
```
**REPLACE WITH**
```html
          <label class="slider">Size (meters per map unit) <output id="planSizeOut"></output>
            <input id="planSize" type="range" min="0.15" max="1" step="0.001">
          </label>

          <label class="check"><input type="checkbox" id="planMove"> Move map (click map = new map center)</label>
          <div class="nudge" role="group" aria-label="Move the map 2 meters">
```

**Change 5 of 5. FIND**
```html
  <!-- Order matters: map library, then our files from top to bottom.
       plan-image.js  the campus ground pictures (color + white)      data.js   rooms, buildings, settings
       plan.js        plan pixels <-> GPS          graph.js  BFS and DFS route finding
       layout.js     rooms, entrances, walkways (made from your saved layout file)
       campus3d.js   your 3D buildings + trees (Three.js)
       map3d.js       the 3D map                   ar.js     AR camera guide
       zone.js        "where am I" card   share.js   share my location            app.js    connects everything -->
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
  <script src="plan-image.js"></script>
  <script src="plan-image-clean.js"></script>
  <script src="plan-image-flat.js"></script>
  <script src="data.js"></script>
  <script src="layout.js"></script>
  <script src="plan.js"></script>
  <script src="graph.js"></script>
  <script src="campus3d.js"></script>
  <script src="map3d.js"></script>
```
**REPLACE WITH**
```html
  <!-- Order matters: our files from top to bottom.
       data.js          settings                      my-layout.js     YOUR layout file (draws the map)
       my-navigator.js  YOUR navigator data (rooms)   layout.js        turns them into places and paths
       plan.js          map units <-> GPS             graph.js         BFS and DFS route finding
       artmap.js        talks to your map (campus-view.html: 2D + 3D, Artwork style)
       ar.js            AR camera guide               zone.js          "where am I" card
       share.js         share my location             app.js           connects everything -->
  <script src="data.js"></script>
  <script src="my-layout.js"></script>
  <script src="my-navigator.js"></script>
  <script src="layout.js"></script>
  <script src="plan.js"></script>
  <script src="graph.js"></script>
  <script src="artmap.js"></script>
```

---

### app.js

Connects the buttons to your new map. Removed the old Color/Plan button, street map and opacity slider. Added "Show walking points". Fixed phone framing, the floor slider and some messages.

**Change 1 of 19. FIND**
```js
   Uses graph.js (algorithms) and map3d.js (the 3D map).
```
**REPLACE WITH**
```js
   Uses graph.js (algorithms) and artmap.js (your map).
```

**Change 2 of 19. FIND**
```js
const lookToggle   = $("lookToggle");
const lookLabel    = $("lookLabel");
```
**DELETE it** (put nothing in its place).

**Change 3 of 19. FIND**
```js
const planOpacity  = $("planOpacity");
```
**DELETE it** (put nothing in its place).

**Change 4 of 19. FIND**
```js
const streetMap    = $("streetMap");
```
**DELETE it** (put nothing in its place).

**Change 5 of 19. FIND**
```js
  if (mapReady) setMapTheme(dark);
```
**DELETE it** (put nothing in its place).

**Change 6 of 19. FIND**
```js
  return { top: 90, bottom: 50, left: 30, right: 30 };
```
**REPLACE WITH**
```js
  return { top: 110, bottom: 120, left: 55, right: 55 };    // room for the top buttons, AR guide and room names
```

**Change 7 of 19. FIND**
```js
/* ===== MAP LOOK (the Color / Plan button) ===== */

const LOOK_KEY = "sac-look";
let lookChoice = "color";   // "color" = the design from the PDF | "plan" = the white 2D plan

// Updates the button and the map. The button shows the look you will get when you tap it (like Google Maps).
function applyLook() {
  const next = lookChoice === "color" ? "plan" : "color";
  lookLabel.textContent = next === "plan" ? "Plan" : "Color";
  lookToggle.setAttribute("data-next", next);
  lookToggle.setAttribute("aria-label", next === "plan" ? "Switch to the plan map" : "Switch to the color map");
  if (mapReady) setMapLook(lookChoice);
}

function initLook() {
  try {
    if (localStorage.getItem(LOOK_KEY) === "plan") lookChoice = "plan";
  } catch (err) { /* storage blocked: start with the colors */ }

  lookToggle.addEventListener("click", () => {
    lookChoice = lookChoice === "color" ? "plan" : "color";
    try { localStorage.setItem(LOOK_KEY, lookChoice); } catch (err) { /* it just will not be remembered */ }
    applyLook();
  });
  applyLook();
}


```
**DELETE it** (put nothing in its place).

**Change 8 of 19. FIND**
```js
  $("planOpacityOut").textContent = Math.round(PLAN.opacity * 100) + "%";
```
**DELETE it** (put nothing in its place).

**Change 9 of 19. FIND**
```js
    "rotation: " + PLAN.rotation + ",\n" +
    "opacity: " + PLAN.opacity;
```
**REPLACE WITH**
```js
    "rotation: " + PLAN.rotation;
```

**Change 10 of 19. FIND**
```js
const PLAN_STORAGE_KEY = "sac-plan-v2";
const PLAN_SAVED_FIELDS = ["lat", "lng", "metersPerPixel", "rotation", "opacity"];
```
**REPLACE WITH**
```js
const PLAN_STORAGE_KEY = "sac-plan-v3";
const PLAN_SAVED_FIELDS = ["lat", "lng", "metersPerPixel", "rotation"];
```

**Change 11 of 19. FIND**
```js
  planOpacity.value = PLAN.opacity;
}

function bindPlanTools() {
  streetMap.checked = SHOW_STREET_MAP;
  if (OFFLINE_FIRST) {   // offline mode has no street map to show
    streetMap.disabled = true;
    streetMap.parentNode.title = "Set OFFLINE_FIRST = false in data.js to use the street map";
  }
  streetMap.addEventListener("change", () => { if (mapReady) setStreetMap(streetMap.checked); });

  syncPlanSliders();

  // "Bring the plan to my location": the middle of the plan jumps to your GPS spot.
```
**REPLACE WITH**
```js
}

function bindPlanTools() {
  const showNetwork = $("showNetwork");
  showNetwork.addEventListener("change", () => showWalkNetwork(showNetwork.checked));

```

**Change 12 of 19. FIND**
```js
  planOpacity.addEventListener("input",  () => { PLAN.opacity = Number(planOpacity.value); onPlanChanged(); });
```
**DELETE it** (put nothing in its place).

**Change 13 of 19. FIND**
```js
    setStatus("The 3D map is still loading. Try again in a moment.");
```
**REPLACE WITH**
```js
    setStatus("The map is still loading. Try again in a moment.");
```

**Change 14 of 19. FIND**
```js
  let message = `Directions to ${NODES[destinationId].name} (from ${NODES[start.id].name}).`;
```
**REPLACE WITH**
```js
  let message = `Directions to ${NODES[destinationId].name} (from ${NODES[start.id].hidden ? "your location" : NODES[start.id].name}).`;
```

**Change 15 of 19. FIND**
```js
      `x: ${Math.round(spot.x)}, y: ${Math.round(spot.y)}<br><small>plan pixels: copy into NODES</small>`);
```
**REPLACE WITH**
```js
      `x: ${Math.round(spot.x)}, y: ${Math.round(spot.y)}<br><small>map units</small>`);
```

**Change 16 of 19. FIND**
```js
  initLook();             // color or white map
```
**DELETE it** (put nothing in its place).

**Change 17 of 19. FIND**
```js
    setStatus("This phone or browser can't show the 3D map (it needs WebGL). Try a newer browser, or use the flat map version.");
    return;
  }

  setStatus("Loading the 3D map...");

  onMapReady(() => {
    mapReady = true;
    setStreetMap(streetMap.checked);   // in case the box was ticked while the map was loading
    setMapTheme(document.body.classList.contains("dark"));   // dark mode chosen before the map was ready
    setMapLook(lookChoice);                                // so was the map look
```
**REPLACE WITH**
```js
    setStatus("The map could not start. Try a newer browser.");
    return;
  }

  setStatus("Loading the map...");

  onMapReady(() => {
    mapReady = true;
    setTilt(is3D);                    // 2D or 3D, chosen before the map was ready
    setFloor(activeFloor);
    showWalkNetwork($("showNetwork").checked);
```

**Change 18 of 19. FIND**
```js
    window.clearTimeout(timer);

    if (!animate || lastTop === null) {
```
**REPLACE WITH**
```js

    if (!animate || lastTop === null) {
      window.clearTimeout(timer);
```

**Change 19 of 19. FIND**
```js
      // 1) stretch from the old spot to the new one, 2) let the tail catch up and settle
```
**REPLACE WITH**
```js
      // 1) stretch from the old spot to the new one, 2) let the tail catch up and settle
      window.clearTimeout(timer);
```

---

### graph.js

Removed the old path fixes (layout.js handles paths now). New route colors: BFS yellow, DFS light blue.

**Change 1 of 4. FIND**
```js
   ===================================================================== */


/* ===== 0. FIXES FOR layout.js ===== */

// These are kept here because layout.js is made from your saved layout file.
// When you make a NEW layout file, check this section again (the point names may change).

// Walking lines that go through buildings. They are deleted before the graph is built.
const BLOCKED_LINES = [
  "WALK_C01 WALK_C14", "WALK_38_0 WALK_C15", "WALK_C15 WALK_12_1", "WALK_19_0 WALK_C135",
  "WALK_33_0 WALK_C18", "WALK_C17 WALK_C20", "WALK_C18 WALK_C21", "WALK_C17 WALK_19_0"
];
// Hidden points that lead nowhere once those lines are gone. They are removed too,
// so the GPS never starts a route from them.
const DEAD_POINTS = ["WALK_38_0", "WALK_C20", "BLD_C04"];

for (let i = EDGES.length - 1; i >= 0; i--) {
  const [a, b] = EDGES[i];
  const blocked = BLOCKED_LINES.includes(a + " " + b) || BLOCKED_LINES.includes(b + " " + a);
  if (blocked || DEAD_POINTS.includes(a) || DEAD_POINTS.includes(b)) EDGES.splice(i, 1);
}
for (const id of DEAD_POINTS) delete NODES[id];

// West side points that gave "No route found": let them use the hallway point they are joined to.
for (const id of ["WALK_C61", "WALK_C62", "WALK_C63"]) {
  if (NODES[id] && NODES.WALK_H109) NODES[id].zone = NODES.WALK_H109.zone;
}

// Better names: spelling, and two rooms that had the same name.
const NAME_FIXES = {
  REGISTRARS_OFFFICE: "Registrar's Office",
  INTRERNAL_AUDITOR_OFFICE: "Internal Auditor Office",
  COMFORT_ROOM_B23_3_2: "Comfort room 2 (High School Building, floor 3)"
};
for (const id in NAME_FIXES) {
  if (NODES[id]) NODES[id].name = NAME_FIXES[id];
}
```
**REPLACE WITH**
```js
   ===================================================================== */
```

**Change 2 of 4. FIND**
```js
// Rules for walking through a place on the way to somewhere else:
//  - the Campus Exit is an end point (a route never goes through it);
//  - a hallway point only counts when the start or the goal is in that same hallway zone (no cutting through another building).
function canPassThrough(place, start, goal) {
  if (place === "EXIT") return goal === "EXIT";
  const node = NODES[place];
  if (node && node.hall) return [start, goal].some((id) => NODES[id] && NODES[id].zone === node.zone);
  return true;
```
**REPLACE WITH**
```js
// Rule for walking through a place on the way to somewhere else:
// the Campus Exit is an end point (a route never goes through it).
// (Buildings are protected by the walking lines themselves: see layout.js.)
function canPassThrough(place, start, goal) {
  return place !== "EXIT" || goal === "EXIT";
```

**Change 3 of 4. FIND**
```js
  bfs:      { label: "BFS",      color: "#08a597", dashed: false, find: bfs },          // teal, solid line
  dfs:      { label: "DFS",      color: "#5b4bdb", dashed: true,  find: findWithDfs }   // indigo, dashed line
```
**REPLACE WITH**
```js
  bfs:      { label: "BFS",      color: "#ffd54a", dashed: false, find: bfs },          // yellow, solid line
  dfs:      { label: "DFS",      color: "#35e0ff", dashed: true,  find: findWithDfs }   // light blue, dashed line
```

**Change 4 of 4. FIND**
```js
// Position of a node the way MapLibre wants it: [lng, lat]  (longitude FIRST)
```
**REPLACE WITH**
```js
// Position of a node as: [lng, lat]  (longitude FIRST)
```

---

### plan.js

Places your map on the real Earth, using your Main Gate circle.

**Change 1 of 3. FIND**
```js
   plan.js  -  puts your 2D plan (a picture) on the real map

   The picture counts in PIXELS (x to the right, y downward, from its
```
**REPLACE WITH**
```js
   plan.js  -  puts your map on the real Earth (for GPS)

   The map counts in MAP UNITS (x to the right, y downward, from its
```

**Change 2 of 3. FIND**
```js
// The four corners of the picture on the map, in the order MapLibre wants:
// top-left, top-right, bottom-right, bottom-left.
function planCorners() {
  return [
    planToLngLat(0, 0),
    planToLngLat(PLAN.width, 0),
    planToLngLat(PLAN.width, PLAN.height),
    planToLngLat(0, PLAN.height)
  ];
}


```
**DELETE it** (put nothing in its place).

**Change 3 of 3. FIND**
```js
    NODES[id].lat = lat;
  }
}

```
**REPLACE WITH**
```js
    NODES[id].lat = lat;
  }
}

// First start: put the map so your yellow circle (Main Gate) sits on the real gate.
(function placePlanByGate() {
  if (PLAN.lat || typeof REAL_GATE === "undefined") return;
  PLAN.lat = REAL_GATE.lat;
  PLAN.lng = REAL_GATE.lng;
  const [lng, lat] = planToLngLat(REAL_GATE.x, REAL_GATE.y);
  PLAN.lng -= lng - REAL_GATE.lng;
  PLAN.lat -= lat - REAL_GATE.lat;
})();

```

---

### share.js

The shared-location pin now shows on your map.

**Change 1 of 3. FIND**
```js
let sharedPin = null;           // the blue pin on the map (parent side)
```
**DELETE it** (put nothing in its place).

**Change 2 of 3. FIND**
```js
  const pin = document.createElement("div");
  pin.className = "shared-pin";
  sharedPin = new maplibregl.Marker({ element: pin }).setLngLat([node.lng, node.lat]).addTo(map);
  map.easeTo({ center: [node.lng, node.lat], zoom: 19, duration: 1800 });
```
**REPLACE WITH**
```js
  showSharedPin(id);
```

**Change 3 of 3. FIND**
```js
    sharedPin.remove();
```
**REPLACE WITH**
```js
    showSharedPin(null);
```

---

### zone.js

The arrow to the gate uses your map's direction.

**Change 1 of 1. FIND**
```js
  const turn = info.toGateBearing - (map.getBearing ? map.getBearing() : 0);
```
**REPLACE WITH**
```js
  const turn = info.toGateBearing - viewBearing();
```

---

### sw.js

New list of files to save for offline use.

**Change 1 of 3. FIND**
```js
const CACHE_NAME = "sac-map-v55";
```
**REPLACE WITH**
```js
const CACHE_NAME = "sac-map-v57";
```

**Change 2 of 3. FIND**
```js
  "plan-image.js", "plan-image-clean.js", "plan-image-flat.js", "data.js", "layout.js", "plan.js", "graph.js", "campus3d.js", "map3d.js", "ar.js", "zone.js", "share.js", "app.js",
```
**REPLACE WITH**
```js
  "campus-view.html", "data.js", "my-layout.js", "my-navigator.js", "layout.js", "plan.js", "graph.js", "artmap.js", "ar.js", "zone.js", "share.js", "app.js",
```

**Change 3 of 3. FIND**
```js
  "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
  "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css"
```
**REPLACE WITH**
```js
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"
```

---

### style.css

Makes your map fill the screen.

**Change 1 of 1. FIND**
```css
.shared-close { border: 0; background: none; color: #fff; font-size: 22px; line-height: 1; }
```
**REPLACE WITH**
```css
.shared-close { border: 0; background: none; color: #fff; font-size: 22px; line-height: 1; }

/* ===== Your map (campus-view.html) fills the screen behind the panels ===== */
#map iframe { display: block; width: 100%; height: 100%; border: 0; }

```

---

### ar.js

Says the correct floor when stairs go up two floors.

Skip this if your `ar.js` already has the new code.

**FIND**
```js
    return { kind: "stairs", index: hasAfter ? arIndex + 2 : arIndex + 1, floor: next.floor };
```
**REPLACE WITH**
```js
    // Follow the stairs to the last floor they reach (floor 1 to 3 says "floor 3", not "floor 2")
    let top = arIndex + 1;
    while (arPath[top + 1] !== undefined && NODES[arPath[top + 1]].floor !== NODES[arPath[top]].floor) top++;
    return { kind: "stairs", index: hasAfter ? arIndex + 2 : arIndex + 1, floor: NODES[arPath[top]].floor };
```

---

## Step 4: Delete these 5 files

`map3d.js`, `campus3d.js`, `plan-image.js`, `plan-image-clean.js`, `plan-image-flat.js`

## No change

`manifest.webmanifest`, `icon-192.png`, `icon-512.png`

## Test

1. Open `index.html` (you need internet).
2. Type `D112` and press **Go**. You should see a yellow route.
3. Try the 2D/3D button.

## Review

- **Clean split:** your map data is in `my-layout.js` and `my-navigator.js`; door and path fixes are in `layout.js`; BFS and DFS are in `graph.js`.
- **Tested:** 2D routes to all 77 searchable places with BFS, DFS and Both.
- **Not tested:** how the 3D view looks.
- **Check:** the doors, added circles and distance scale are my guesses (see the settings at the top of `layout.js` and `data.js`).