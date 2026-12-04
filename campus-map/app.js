/* =====================================================================
   app.js  -  the page: buttons, search, GPS and showing the route
   Uses graph.js (algorithms) and artmap.js (your map).

   1. Page elements + state     5. Location (GPS)
   2. Small helpers             6. Routing
   3. Start-up setup            7. Events
   4. Floors, view, plan tools  8. Start
   ===================================================================== */


/* ===== 1. PAGE ELEMENTS + STATE ===== */

const $ = (id) => document.getElementById(id);

const dock         = $("dock");          // the glass side panel
const panelToggle  = $("panelToggle");   // round arrow on the panel's edge
const menuButton   = $("menuButton");    // opens the panel
const menuLabel    = $("menuLabel");
const viewToggle   = $("viewToggle");
const viewLabel    = $("viewLabel");
const floorPicker  = $("floorPicker");
const searchForm   = $("searchForm");
const roomInput    = $("roomInput");
const startSelect  = $("startSelect");
const algoSelect   = $("algoSelect");
const locateButton = $("locateButton");
const themeToggle  = $("themeToggle");   // dark mode switch in the side panel
const lookToggle   = $("lookToggle");    // Color / Plan map
const myLocation   = $("myLocation");    // round Google-style location button
const testMode     = $("testMode");
const coordMode    = $("coordMode");
const statusBox    = $("status");
let startDropdownSync = () => {};   // filled in by initStartDropdown() (section 10)
let lastGoodFix = null;                  // the last GPS point we trusted (section 11)
let jumpsIgnored = 0;
const resultsBox   = $("results");
const suggestBox   = $("suggest");       // the list of places that match what you type

// "Line up the plan" tools
const planRotation = $("planRotation");
const planSize     = $("planSize");
const planMove     = $("planMove");
const planToMe     = $("planToMe");      // button: put the plan on my GPS spot
const planPin      = $("planPin");       // checkbox: next tap = "I am standing here"
const planReset    = $("planReset");     // button: forget the saved plan numbers
const planReadout  = $("planReadout");
const nudgeButtons = document.querySelectorAll("[data-nudge]");

// Every floor number that exists, like [1, 2]: the highest floor of any place or building.
const EMPTY_STEPS = '<p class="empty">Your route will show here.</p>';
const PHONE_WIDTH = 820;   // narrower than this = phone layout (must match style.css)

const FLOOR_COUNT = Math.max.apply(null,
  Object.keys(NODES).map((id) => NODES[id].floor)
    .concat(BUILDINGS.map((b) => b.floors || DEFAULT_FLOORS)));
// The places a person can pick (walkway and stair points are hidden).
const SEARCHABLE = Object.keys(NODES).filter((id) => !NODES[id].hidden);
const FLOORS = Array.from({ length: FLOOR_COUNT }, (_, i) => i + 1);

let mapReady = false;        // true once the 3D map has loaded
let destinationId = null;    // the room the user asked for
let userPos = null;          // { lat, lng } of the user (real GPS or test click)
let lastStartId = null;      // last node we routed from (avoids redrawing too often)
let watchId = null;          // id of the GPS watcher
let activeFloor = null;      // selected floor, or null for "all floors"
let is3D = false;   // the app opens in 2D
let lastZone = null;          // where you were at the last GPS fix: "far", "approaching", "campus" or "gate" (see zone.js)
let routePath = null;         // the route on screen (list of place ids), for the AR guide
let following = false;        // true = the camera follows your blue dot
let wantsFocus = false;       // true = the next GPS fix should move the camera to you
let switchedToMyLocation = false;   // true once "Start from" switched to "my location" by itself
let saidLocationFound = false;      // true once the "Location found" message was shown


/* ===== 2. SMALL HELPERS ===== */

// How long a message stays (milliseconds): longer text stays longer
const MESSAGE_MIN_MS = 2500;
const MESSAGE_MS_PER_LETTER = 45;
const MESSAGE_MAX_MS = 8000;

let statusTimer = 0;
function setStatus(text) {
  statusBox.textContent = text;
  showStatus(Boolean(text));
  window.clearTimeout(statusTimer);
  if (!text) return;
  statusTimer = window.setTimeout(() => {
    showStatus(false);
    restartZoneCountdown();       // the location card is visible again: give it its full time (zone.js)
  }, Math.min(MESSAGE_MAX_MS, MESSAGE_MIN_MS + text.length * MESSAGE_MS_PER_LETTER));
}

// While a message shows, style.css hides the location card, so the two never sit on each other.
function showStatus(on) {
  statusBox.classList.toggle("is-showing", on);
  document.body.classList.toggle("has-toast", on);
}

function isPhone() {
  return window.innerWidth < PHONE_WIDTH;
}

/* ===== NIGHT / LIGHT AND COLOR / PLAN: they change the MAP only ===== */
// The panel and the buttons always keep the same look.

const THEME_KEY = "sac-theme";   // remembered on this phone: "dark" (night map) or "light"
const LOOK_KEY = "sac-look";     // remembered on this phone: "color" or "plan"
let nightMap = false;
let plainMap = false;            // true = the plain "Plan" map

// The choices you made before. First visit: night if the phone is in dark mode, and the color map.
function initTheme() {
  nightMap = Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved) nightMap = saved === "dark";
    plainMap = localStorage.getItem(LOOK_KEY) === "plan";
  } catch (err) { /* storage blocked: just use the phone's setting */ }

  applyMapLook();

  themeToggle.addEventListener("click", () => {          // moon / sun
    nightMap = !nightMap;
    remember(THEME_KEY, nightMap ? "dark" : "light");
    applyMapLook();
  });
  lookToggle.addEventListener("click", () => {           // Plan / Color
    plainMap = !plainMap;
    remember(LOOK_KEY, plainMap ? "plan" : "color");
    applyMapLook();
  });
}

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch (err) { /* it just will not be remembered */ }
}

function applyMapLook() {
  document.body.classList.toggle("night", nightMap);     // only swaps the moon / sun picture
  themeToggle.setAttribute("aria-pressed", String(nightMap));
  themeToggle.setAttribute("aria-label", nightMap ? "Switch to the light map" : "Switch to the night map");

  // Like Google Maps, the layers button shows the look you get when you tap it.
  lookToggle.dataset.next = plainMap ? "color" : "plan";
  $("lookLabel").textContent = plainMap ? "Color" : "Plan";
  lookToggle.setAttribute("aria-label", plainMap ? "Switch to the color map" : "Switch to the plan map");

  if (mapReady) setMapLook(plainMap, nightMap);
}


// True on phones and tablets (a finger), false on laptops and desktops (a mouse).
// The AR guide needs a camera you can walk around with, so only touch devices get its button.
function isTouchDevice() {
  if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
  if (window.matchMedia && window.matchMedia("(pointer: fine)").matches) return false;
  return "ontouchstart" in window;           // very old browsers that do not know "pointer"
}

// Open or close the side panel.
function setPanel(open) {
  document.body.classList.toggle("panel-open", open);
  menuButton.setAttribute("aria-expanded", String(open));
  panelToggle.setAttribute("aria-expanded", String(open));
}

// The text on the menu button: "Find a room", or the route once there is one.
function setMenuLabel(text) {
  menuLabel.textContent = text;
}

// Space (px) the panel covers on the map, so the route is not hidden behind it.
// On a phone the panel closes after Go, so only the top button needs room.
function cameraPadding() {
  const w = window.innerWidth;

  if (!isPhone()) {
    const panelOpen = document.body.classList.contains("panel-open");
    return { top: 80, bottom: 60, right: 60, left: panelOpen ? Math.min(dock.getBoundingClientRect().right + 40, w * 0.5) : 60 };
  }
  return { top: 110, bottom: 120, left: 55, right: 55 };    // room for the top buttons, AR guide and room names
}


/* ===== 3. START-UP SETUP ===== */

// Fill the "Start from" dropdown.
function fillStartSelect() {
  startSelect.innerHTML =
    '<option value="gps">Auto (my location)</option>' +
    SEARCHABLE.map((id) => `<option value="${id}">${NODES[id].name}</option>`).join("");

  // Until the phone finds you, directions start from DEFAULT_START (the main gate).
  if (NODES[DEFAULT_START]) startSelect.value = DEFAULT_START;
  syncStartDropdown();
}


/* ===== 4. FLOORS + VIEW BUTTONS ===== */

// Round "elevator" buttons: All, 1, 2, ...
function buildFloorPicker() {
  const choices = [{ label: "All", floor: null }].concat(
    FLOORS.map((floor) => ({ label: String(floor), floor: floor }))
  );

  choices.forEach((choice) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = choice.floor === null ? "floor-btn all" : "floor-btn";
    button.textContent = choice.label;
    button.dataset.floor = choice.floor === null ? "all" : String(choice.floor);
    button.setAttribute("aria-label", choice.floor === null ? "All floors" : "Floor " + choice.floor);
    button.addEventListener("click", () => selectFloor(choice.floor, true));
    floorPicker.appendChild(button);
  });

  selectFloor(null);
}

// The map change is heavy on phones, so the buttons move first and the map follows a moment later.
// Quick taps (1, 2, 3 in a row) only change the map once, for the last floor.
let floorTimer = 0;
function selectFloor(floor, fromTap) {
  activeFloor = floor;
  const wanted = floor === null ? "all" : String(floor);
  floorPicker.querySelectorAll(".floor-btn").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.floor === wanted));
  });
  window.clearTimeout(floorTimer);
  if (!mapReady) return;
  if (fromTap) floorTimer = window.setTimeout(() => setFloor(activeFloor), 180);
  else setFloor(floor);
}

function toggleView() {
  is3D = !is3D;
  viewLabel.textContent = is3D ? "3D" : "2D";
  viewToggle.setAttribute("aria-pressed", String(is3D));
  if (mapReady) setTilt(is3D);
}


// Shows the current PLAN numbers, ready to copy into data.js.
function updatePlanReadout() {
  $("planRotationOut").textContent = PLAN.rotation + "\u00b0";
  $("planSizeOut").textContent = PLAN.metersPerPixel.toFixed(2);

  planReadout.textContent =
    "lat: " + PLAN.lat.toFixed(6) + ",\n" +
    "lng: " + PLAN.lng.toFixed(6) + ",\n" +
    "metersPerPixel: " + PLAN.metersPerPixel.toFixed(2) + ",\n" +
    "rotation: " + PLAN.rotation;
}

// The plan numbers you fixed on this phone are remembered here (only on this phone).
// To make them permanent for everyone, copy the numbers in the readout into PLAN in data.js.
const PLAN_STORAGE_KEY = "sac-plan-v3";
const PLAN_SAVED_FIELDS = ["lat", "lng", "metersPerPixel", "rotation"];
const PLAN_FROM_DATA_JS = {};                 // the numbers that data.js started with
PLAN_SAVED_FIELDS.forEach((f) => { PLAN_FROM_DATA_JS[f] = PLAN[f]; });

function loadSavedPlan() {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAN_STORAGE_KEY));
    if (!saved) return;
    PLAN_SAVED_FIELDS.forEach((f) => { if (typeof saved[f] === "number") PLAN[f] = saved[f]; });
    applyPlan();
  } catch (err) { /* storage blocked or broken: just use data.js */ }
}

function savePlan() {
  try {
    const data = {};
    PLAN_SAVED_FIELDS.forEach((f) => { data[f] = PLAN[f]; });
    localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(data));
  } catch (err) { /* private mode: it just will not be remembered */ }
}

// Run after any PLAN number changed: places get new lat/lng, the map redraws.
function onPlanChanged() {
  applyPlan();
  savePlan();
  refreshZone();          // the gate moved: redo the distance card
  if (mapReady) {
    refreshCampus();
    showRoute(false);   // draw the route again on the moved plan
  }
  updatePlanReadout();
}

// Put the slider handles where the PLAN numbers are.
function syncPlanSliders() {
  planRotation.value = PLAN.rotation;
  planSize.value = PLAN.metersPerPixel;
}

function bindPlanTools() {
  const showNetwork = $("showNetwork");
  showNetwork.addEventListener("change", () => showWalkNetwork(showNetwork.checked));

  planToMe.addEventListener("click", () => {
    if (!userPos) {
      setStatus("I don't know where you are yet. Tap the round location button first, then try again.");
      return;
    }
    PLAN.lat = userPos.lat;
    PLAN.lng = userPos.lng;
    onPlanChanged();
    focusOn(userPos.lat, userPos.lng);
    setStatus("The plan is now around you. Tick 'I'm standing here' and tap your spot on the plan.");
  });

  // Forget the saved numbers and go back to data.js.
  planReset.addEventListener("click", () => {
    PLAN_SAVED_FIELDS.forEach((f) => { PLAN[f] = PLAN_FROM_DATA_JS[f]; });
    syncPlanSliders();
    onPlanChanged();
    try { localStorage.removeItem(PLAN_STORAGE_KEY); } catch (err) { /* nothing to forget */ }
    setStatus("Plan numbers reset to the ones in data.js.");
  });

  planRotation.addEventListener("input", () => { PLAN.rotation = Number(planRotation.value); onPlanChanged(); });
  planSize.addEventListener("input",     () => { PLAN.metersPerPixel = Number(planSize.value); onPlanChanged(); });

  // Arrow buttons: data-nudge="east,north" in meters.
  nudgeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const [east, north] = button.dataset.nudge.split(",").map(Number);
      nudgePlan(east, north);
      onPlanChanged();
    });
  });

  updatePlanReadout();
}


/* ===== 5. LOCATION (GPS) ===== */

// Friendly messages for the three GPS error codes.
const LOCATION_ERRORS = {
  1: "Location is blocked. iPhone: Settings > Privacy > Location Services > Safari Websites. " +
     "Android: tap the lock icon next to the web address, then Permissions.",
  2: "Your phone could not find its position. Try again, ideally outside.",
  3: "Finding your location took too long. Try again."
};

// Called whenever we learn where the user is.
//   meters = how accurate the GPS is, heading = walking direction (both optional)
function setUserPosition(lat, lng, meters, heading) {
  userPos = { lat, lng };

  // The first time we know where you are, directions start from you.
  if (!switchedToMyLocation) {
    switchedToMyLocation = true;
    startSelect.value = "gps";
    syncStartDropdown();
  }

  if (!mapReady) return;

  showUser(lat, lng, meters, heading);
  myLocation.classList.add("is-on");
  arOnPosition(lat, lng, meters);                 // the AR guide moves along with you
  updateZone(lat, lng);                           // the "where am I" card and the gate circle

  // The camera only goes to you when you are ON the campus. Outside, it stays at the campus
  // (or looks straight at the Main Gate when you are close to it) and never turns or slides toward you.
  const zoneNow = classifyLocation(lat, lng).zone;
  const onCampus = zoneNow === "campus" || zoneNow === "gate";
  const cameFromOutside = lastZone === null || lastZone === "far" || lastZone === "approaching";

  if (onCampus && (wantsFocus || cameFromOutside)) {
    // You just got onto the campus (or tapped the location button): zoom in on you.
    setFollowing(true);
    focusOn(lat, lng, 18.5);
  } else if (onCampus && following) {
    if (zoneNow !== lastZone) focusOn(lat, lng, 18.5);   // came closer (for example through the gate): zoom in more
    else followUser(lat, lng);
  } else if (!onCampus) {
    setFollowing(false);
    // Not on the campus yet (near the road or far away): the camera always looks at the Main Gate.
    if (wantsFocus || zoneNow !== lastZone) showGate(zoneNow === "approaching" ? 18 : GATE_ZOOM);
    if (wantsFocus) setStatus(outsideMessage(classifyLocation(lat, lng)));
  }
  wantsFocus = false;
  lastZone = zoneNow;

  // Only re-route if the nearest node changed (the user moved to a new spot).
  if (destinationId && startSelect.value === "gps" && getStart().id !== lastStartId) {
    showRoute(false);
  }
}

// What to tell someone who is not on the campus yet.
function outsideMessage(here) {
  if (here.zone === "approaching") return "Near the Main Gate. The map follows you once you walk in.";
  return "You are outside the campus. Showing the Main Gate.";
}

// Follow mode: the camera stays on the blue dot. Dragging the map turns it off.
function setFollowing(on) {
  following = on;
  myLocation.classList.toggle("is-following", on);
  myLocation.setAttribute("aria-pressed", String(on));
}

// The round button (and the "Use my location" button in the panel).
// First tap: ask for permission and start tracking. Later taps: jump back to the blue dot.
function locateMe() {
  if (userPos) showZoneCard();          // bring the location card back (zone.js)
  if (userPos && watchId !== null) {
    const here = classifyLocation(userPos.lat, userPos.lng);
    if (here.zone === "far" || here.zone === "approaching") {
      showGate(here.zone === "approaching" ? 18 : GATE_ZOOM);
      setStatus(outsideMessage(here));
      return;
    }
    setFollowing(true);
    focusOn(userPos.lat, userPos.lng, 18.5);
    return;
  }
  wantsFocus = true;
  startTracking();
}

function startTracking() {
  if (!("geolocation" in navigator)) {
    setStatus("This browser has no location support. Use the 'Start from' dropdown instead.");
    return;
  }
  if (window.isSecureContext === false) {
    setStatus("Location only works on HTTPS (or localhost). Open the hosted link instead of a local file.");
    return;
  }
  if (watchId !== null) return;  // already tracking

  setStatus("Asking for your location...");
  watchId = navigator.geolocation.watchPosition(
    (pos) => {
      if (testMode.checked) return;  // in test mode we ignore real GPS
      const c = pos.coords;
      const here = cleanFix(c.latitude, c.longitude, c.accuracy);     // smooth out GPS jumps, stick to the walkways
      if (!here) return;                                              // a wild jump: wait for the next point
      setUserPosition(here.lat, here.lng, c.accuracy, c.heading);
      if (!destinationId && lastZone !== "far" && !saidLocationFound) {   // say it once, not on every GPS update
        saidLocationFound = true;
        setStatus(`Location found (accurate to about ${Math.round(c.accuracy)} m). Type a room and press Go.`);
      }
    },
    (err) => {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
      wantsFocus = false;
      myLocation.classList.remove("is-on");
      setStatus((LOCATION_ERRORS[err.code] || "Could not get your location.") +
                " You can still pick a start from the dropdown.");
    },
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 }
  );
}

// If you already allowed location for this site before, start tracking by itself
// (no pop-up appears in that case). Phones without this feature simply skip it.
function autoStartIfAllowed() {
  try {
    navigator.permissions.query({ name: "geolocation" }).then((result) => {
      if (result.state === "granted") startTracking();
    }).catch(() => {});
  } catch (err) { /* old browser: the round button still works */ }
}


/* ===== 6. ROUTING ===== */

function clearRoute() {
  routePath = null;
  lastStartId = null;   // forget the old start, so the next location update draws the route again
  if (mapReady) {
    clearRoutes();
    showDestination(null);
  }
  resultsBox.innerHTML = EMPTY_STEPS;
  setMenuLabel("Find a room");
}

// A turn smaller than this (degrees) still counts as "straight on".
const STRAIGHT_ANGLE = 35;
const SHARP_ANGLE = 110;
const LANDMARK_RANGE = 70;   // a building this close (map units) to the walk counts as a landmark

// The spot on the edge of a building footprint that is closest to point (x, y): { meters, x, y }.
function closestEdgeSpot(x, y, shape) {
  let best = { meters: Infinity, x: 0, y: 0 };
  shape.forEach(([ax, ay], i) => {
    const [bx, by] = shape[(i + 1) % shape.length];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
    const px = ax + t * dx, py = ay + t * dy, meters = Math.hypot(x - px, y - py);
    if (meters < best.meters) best = { meters: meters, x: px, y: py };
  });
  return best;
}

// The building closest to a walk (a list of [x, y] points), and on which side it is.
// Gives text like "Chapel on your left", or "" when no building is near.
function landmarkText(points, heading) {
  let best = null;
  BUILDINGS.forEach((b) => {
    if (!b.name || /^My building/i.test(b.name) || b.footprint.length < 3) return;   // unnamed buildings are no landmark
    points.forEach(([x, y]) => {
      const spot = closestEdgeSpot(x, y, b.footprint);
      if (spot.meters <= LANDMARK_RANGE && (!best || spot.meters < best.meters)) best = { building: b, meters: spot.meters, spot: spot, from: [x, y] };
    });
  });
  if (!best) return "";

  const a = (heading * Math.PI) / 180;
  const cross = Math.cos(a) * (best.spot.y - best.from[1]) - Math.sin(a) * (best.spot.x - best.from[0]);   // positive = on your right (map y goes down)
  return `${best.building.name} on your ${cross > 0 ? "right" : "left"}`;
}

// Turns a path (many small points) into a few clear directions:
// "Walk straight, 40 m", "Turn left, 25 m", "Go up to floor 2", "Arrive at D118".
function directionSteps(path) {
  const steps = [];
  let heading = null;      // direction of the leg we are walking now (degrees)
  let meters = 0;          // length of that leg so far
  let turn = "";           // how this leg began: "Walk straight", "Turn left", ...
  let points = [];         // the spots of this leg, to find the buildings beside it

  function endLeg() {
    if (heading !== null) {
      const landmark = landmarkText(points, heading);
      steps.push(`${turn}, ${Math.max(1, Math.round(meters))} m` + (landmark ? ` · ${landmark}` : ""));
    }
    heading = null;
    meters = 0;
    points = [];
  }

  for (let i = 1; i < path.length; i++) {
    const from = NODES[path[i - 1]], to = NODES[path[i]];

    if (from.floor !== to.floor) {                    // stairs
      endLeg();
      steps.push(`Take the stairs to floor ${to.floor}`);
      continue;
    }

    const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    let change = heading === null ? 0 : angle - heading;
    change = ((change + 540) % 360) - 180;            // -180 .. 180; positive = turn right (map y goes down)

    if (heading === null || Math.abs(change) > STRAIGHT_ANGLE) {
      endLeg();
      const side = change > 0 ? "right" : "left";
      turn = Math.abs(change) <= STRAIGHT_ANGLE ? "Walk straight"      // the very first leg, or after stairs
           : Math.abs(change) > SHARP_ANGLE ? `Turn sharp ${side}` : `Turn ${side}`;
      heading = angle;
      points = [[from.x, from.y]];
    }
    points.push([to.x, to.y]);
    meters += distanceMeters(from.lat, from.lng, to.lat, to.lng);
  }

  endLeg();
  steps.push(`Arrive at ${NODES[path[path.length - 1]].name}`);
  return steps;
}

// Shows one route as a list of steps in the panel. key = "bfs" or "dfs".
function renderSteps(path, key, stats) {
  const algo = ALGORITHMS[key];
  const heading = document.createElement("h3");
  const list = document.createElement("ol");

  // style.css reads --route (line color) and data-algo (DFS is dashed).
  [heading, list].forEach((el) => {
    el.style.setProperty("--route", algo.color);
    el.dataset.algo = key;
  });

  const steps = directionSteps(path);
  heading.textContent = `${algo.label}: ${steps.length} steps`;
  resultsBox.appendChild(heading);
  if (stats) resultsBox.appendChild(buildStatsBox(path, stats));

  steps.forEach((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    list.appendChild(item);
  });

  resultsBox.appendChild(list);
}

// The small "Pathfinding data" box: how much work the algorithm did and how long the walk is.
function buildStatsBox(path, stats) {
  let meters = 0;
  for (let i = 1; i < path.length; i++) {
    meters += distanceMeters(NODES[path[i - 1]].lat, NODES[path[i - 1]].lng, NODES[path[i]].lat, NODES[path[i]].lng);
  }
  const rows = [
    ["Nodes visited", String(stats.visited)],
    ["Est. distance", Math.round(meters) + " m"],
    ["Path cost", Math.round(pathCost(path))],
    ["Execution time", Math.max(stats.ms, 0.01).toFixed(2) + " ms"]
  ];
  const box = document.createElement("dl");
  box.className = "pf-data";
  const title = document.createElement("p");
  title.className = "pf-title";
  title.textContent = "Pathfinding data";
  box.appendChild(title);
  rows.forEach(([name, value]) => {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = name;
    dd.textContent = value;
    row.appendChild(dt);
    row.appendChild(dd);
    box.appendChild(row);
  });
  return box;
}

// Where does the route start? Returns { id, meters } or null if we don't know yet.
// meters = how far the user is from the nearest campus point (0 when picked from the dropdown).
// Outside the campus, the route starts at the Main Gate.
function getStart() {
  if (startSelect.value !== "gps") return { id: startSelect.value, meters: 0 };
  if (!userPos) return null;
  const nearest = nearestNode(userPos.lat, userPos.lng);
  const zone = classifyLocation(userPos.lat, userPos.lng).zone;
  if (zone === "far" || zone === "approaching") return { id: GATE_NODE_ID, meters: nearest.meters };
  return nearest;
}

// Main function: find the start, run the algorithm(s), draw.
// fitMap = true moves the camera to the route (only do this when the user presses Go).
function showRoute(fitMap) {
  if (!mapReady) {
    setStatus("The map is still loading. Try again in a moment.");
    return;
  }

  clearRoute();
  if (!destinationId) return;

  const start = getStart();
  if (!start) {
    setStatus("Waiting for your location... or pick a starting point from the dropdown.");
    return;
  }
  lastStartId = start.id;

  // Run the chosen algorithm(s). "both" runs BFS and DFS.
  // "both" = BFS and DFS side by side
  const keys = algoSelect.value === "both" ? ["bfs", "dfs"] : [algoSelect.value];
  const routes = keys.map((key) => {
    const startedAt = performance.now();
    const path = ALGORITHMS[key].find(start.id, destinationId);
    return { key, path, ms: performance.now() - startedAt, visited: lastSearchVisited };   // lastSearchVisited is set by graph.js
  });

  if (routes.some((route) => route.path === null)) {
    setStatus("No route found. Check that your EDGES connect these places.");
    return;
  }

  drawRoutes(routes);
  routePath = routes[0].path;
  resultsBox.innerHTML = "";   // remove "Your route will show here."
  routes.forEach((route) => renderSteps(route.path, route.key, route));
  showDestination(destinationId);
  setMenuLabel(`${NODES[destinationId].name} \u00b7 ${routes[0].path.length - 1} steps`);

  // Short message. The location card already says how far you are from the campus.
  setStatus(`Directions to ${NODES[destinationId].name} from ${NODES[start.id].hidden ? "your location" : NODES[start.id].name}.`);

  if (fitMap) flyToRoute(routes[0].path, cameraPadding());
}

// Places that match what you type, shown under the search (like "D" -> D Stairs, Room D112...).
function showSuggestions() {
  const wanted = normalize(roomInput.value);
  suggestBox.innerHTML = "";
  if (wanted === "") { suggestBox.hidden = true; return; }

  // Places that START with what you typed come first (D -> D101, D112, D Stairs...), then places that only contain it.
  const startsWith = (id) => id.indexOf(wanted) === 0 || normalize(NODES[id].name).indexOf(wanted) === 0;
  const matches = SEARCHABLE
    .filter((id) => id.indexOf(wanted) !== -1 || normalize(NODES[id].name).indexOf(wanted) !== -1)
    .sort((a, b) => (startsWith(a) ? 0 : 1) - (startsWith(b) ? 0 : 1))
    .slice(0, 6);

  matches.forEach((id) => {
    const item = document.createElement("li");
    item.setAttribute("role", "option");
    item.textContent = NODES[id].name;
    const floor = document.createElement("small");
    floor.textContent = "Floor " + NODES[id].floor;
    item.appendChild(floor);
    // pointerdown (not click) so it works before the input loses focus on a phone
    item.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      roomInput.value = NODES[id].name;
      onGo();
    });
    suggestBox.appendChild(item);
  });
  suggestBox.hidden = matches.length === 0;
}

// Highlights the row of the algorithm that is selected.
function syncAlgoList() {
  document.querySelectorAll("[data-algo-choice]").forEach((row) => {
    row.setAttribute("aria-checked", String(row.dataset.algoChoice === algoSelect.value));
  });
}

// Runs when the user presses Go (or the keyboard's Go/Enter key).
function onGo() {
  suggestBox.hidden = true;
  const found = findNodeFromText(roomInput.value);
  if (!found) {
    destinationId = null;
    clearRoute();
    setStatus(`"${roomInput.value}" was not found. Try something like D112.`);
    return;
  }
  destinationId = found;
  selectFloor(null);          // a new room: the floor picker goes back to "All" so the room is not hidden
  showRoute(true);

  // On a phone: put the keyboard away and close the panel so the route is visible.
  // The menu button now shows the route; tap it to see the steps.
  if (isPhone()) {
    roomInput.blur();
    setPanel(false);
  }
}


/* ===== 7. EVENTS ===== */

function bindEvents() {
  // A <form> makes both the Go button and the phone keyboard's Go key work.
  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    onGo();
  });

  roomInput.addEventListener("input", showSuggestions);
  roomInput.addEventListener("focus", showSuggestions);
  roomInput.addEventListener("blur", () => { setTimeout(() => { suggestBox.hidden = true; }, 150); });
  roomInput.addEventListener("keydown", (e) => { if (e.key === "Escape") suggestBox.hidden = true; });

  locateButton.addEventListener("click", locateMe);
  myLocation.addEventListener("click", locateMe);
  $("arButton").addEventListener("click", () => {
    if (routePath) {
      startAr(routePath);
      return;
    }
    // No destination yet: open the search so the person can type a room first.
    setPanel(true);
    setStatus("Type a room first (for example D112), press Go, then tap AR guide.");
  });
  startSelect.addEventListener("change", () => showRoute(false));
  // The button moves first, then the route is drawn (drawing is heavy, so the tap would feel stuck)
  let routeTimer = 0;
  algoSelect.addEventListener("change", () => {
    syncAlgoList();
    window.clearTimeout(routeTimer);
    routeTimer = window.setTimeout(() => showRoute(false), 60);
  });
  // The glass list of algorithms: choosing a row sets the (hidden) dropdown, which does the work
  document.querySelectorAll("[data-algo-choice]").forEach((row) => {
    row.addEventListener("click", () => {
      algoSelect.value = row.dataset.algoChoice;
      algoSelect.dispatchEvent(new Event("change"));
    });
  });
  syncAlgoList();
  viewToggle.addEventListener("click", toggleView);

  // The round arrow hides the panel; the menu button brings it back.
  panelToggle.addEventListener("click", () => setPanel(false));
  menuButton.addEventListener("click", () => setPanel(!document.body.classList.contains("panel-open")));

  initPanelSwipe();
  initLiquid();
  initStartDropdown();
}

// Map clicks: test mode moves "you", coordinate helper shows lat/lng,
// tapping a place shows its name.
function handleMapClick(click) {
  // "I'm standing here": slide the whole plan so the tapped spot lands on your GPS dot.
  if (planPin.checked) {
    if (!userPos) {
      setStatus("I don't know where you are yet. Tap the round location button first.");
      return;
    }
    PLAN.lat += userPos.lat - click.lat;
    PLAN.lng += userPos.lng - click.lng;
    planPin.checked = false;
    onPlanChanged();
    setStatus("Done. The plan now matches where you stand. Walk around and check that the blue dot follows the paths.");
    return;
  }

  // "Move plan": the tapped spot becomes the new center of the plan.
  if (planMove.checked) {
    PLAN.lat = click.lat;
    PLAN.lng = click.lng;
    onPlanChanged();
    return;
  }

  if (testMode.checked) {
    setUserPosition(click.lat, click.lng);
    if (!destinationId) setStatus("Test location set. Type a room and press Go.");
  }

  if (coordMode.checked) {
    const spot = lngLatToPlan(click.lng, click.lat);   // where that is on the plan picture
    showPopup(click.lat, click.lng,
      `x: ${Math.round(spot.x)}, y: ${Math.round(spot.y)}<br><small>map units</small>`);
  } else if (click.nodeId) {
    const node = NODES[click.nodeId];
    showPopup(node.lat, node.lng, `<strong>${node.name}</strong><br>Floor ${node.floor}`);
  }
}


/* ===== 8. START ===== */

// Offline mode: sw.js (the service worker) saves the app files on the phone.
// After the first visit with internet, the app opens even with no signal or no load.
const OFFLINE_READY = "Offline ready: this app is saved on your phone.";

function initOffline() {
  const note = $("offlineNote");
  const say = (text) => { note.hidden = false; note.textContent = text; };
  if (!("serviceWorker" in navigator) || window.isSecureContext === false) return;   // needs HTTPS

  navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready)
    .then(() => say(OFFLINE_READY))
    .catch((error) => console.warn("Offline mode not started:", error));

  window.addEventListener("offline", () => {
    if (navigator.serviceWorker.controller) say("You are offline. The map and directions still work.");
  });
  window.addEventListener("online", () => say(OFFLINE_READY));
}

// "Install app": downloads your app (SAC-Map.apk) that GitHub built.
const APP_DOWNLOAD = "https://github.com/EarlYosef/group/releases/latest/download/SAC-Map.apk";

function initInstall() {
  const button = $("installButton"), help = $("installHelp");
  const installed = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (installed) return;                       // already opened as an app: no button needed
  const say = (text) => { help.hidden = false; help.textContent = text; };
  button.hidden = false;

  button.addEventListener("click", () => {
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {   // an iPhone cannot open APK files
      say("On iPhone: open this link in Safari, tap the Share button, then tap \"Add to Home Screen\".");
      return;
    }
    if (!navigator.onLine) { say("You need internet one time to download the app."); return; }
    window.location.href = APP_DOWNLOAD;       // starts the download, the map stays open
    say(/android/i.test(navigator.userAgent)
      ? "Downloading SAC-Map.apk. When it is done, tap \"Open\", then \"Install\". If your phone asks, allow \"Install unknown apps\"."
      : "Downloading SAC-Map.apk. This app is for Android phones: send the file to your phone, open it there, then tap \"Install\".");
  });
}

function start() {
  if (isTouchDevice()) document.body.classList.add("is-touch");   // shows the AR guide button
  initTheme();            // light or dark (before the map starts)
  initAr(() => {          // the AR guide (ar.js). When it closes: show the route to the room on the big map.
    if (routePath) flyToRoute(routePath, cameraPadding());
  });
  initZone();             // the "where am I" card (zone.js)
  initShare();            // "Share my location" and shared links (share.js)
  initOffline();          // saves the app on the phone so it opens without internet
  initInstall();          // the "Install app" button
  loadSavedPlan();        // numbers you fixed earlier on this phone (before the map starts)
  setPanel(!isPhone());   // computer: panel open. phone: closed until you tap the button.
  fillStartSelect();
  buildFloorPicker();
  bindEvents();
  bindPlanTools();

  try {
    createMap("map");
  } catch (err) {
    // No WebGL: very old phone, or WebGL switched off.
    console.error(err);
    setStatus("The map could not start. Try a newer browser.");
    return;
  }

  setStatus("Loading the map...");

  onMapReady(() => {
    mapReady = true;
    setMapLook(plainMap, nightMap);   // Color or Plan, light or night
    setMapQuality(currentQuality());  // low, mid or high (effects.js)
    setTilt(is3D);                    // 2D or 3D, chosen before the map was ready
    setFloor(activeFloor);
    showWalkNetwork($("showNetwork").checked);
    onMapClick(handleMapClick);
    onMapDrag(() => setFollowing(false));   // dragging the map = stop following
    showGate();                        // open with a smooth swoop onto the Main Gate
    autoStartIfAllowed();
    setStatus("Type a room and press Go.");
  });

  // If the map never loads (no internet?), say so instead of staying silent.
  setTimeout(() => {
    if (!mapReady) setStatus("The map is taking a long time to load. Check your internet connection.");
  }, 12000);
}

start();


/* ===== 9. SWIPE THE PANEL AWAY + LIQUID BUTTONS ===== */

// Swipe the panel to the left to close it (the round logo button still works too).
// The panel follows your finger, then slides away. A short or mostly-vertical swipe does nothing.
function initPanelSwipe() {
  let startX = 0, startY = 0, startTime = 0, dragging = false, decided = false;

  dock.addEventListener("touchstart", (event) => {
    if (event.touches.length !== 1) return;
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
    startTime = Date.now();
    dragging = false;
    decided = false;
  }, { passive: true });

  dock.addEventListener("touchmove", (event) => {
    if (decided && !dragging) return;
    const dx = event.touches[0].clientX - startX;
    const dy = event.touches[0].clientY - startY;
    if (!decided && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      decided = true;
      dragging = dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.4;     // only a clear swipe to the left
      if (dragging) dock.style.setProperty("transition", "none", "important");   // the panel sticks to your finger
    }
    if (dragging) dock.style.transform = "translateX(" + Math.min(0, dx) + "px)";
  }, { passive: true });

  function endSwipe(event) {
    if (!dragging) return;
    dragging = false;
    const dx = (event.changedTouches[0].clientX) - startX;
    const fast = Math.abs(dx) / Math.max(1, Date.now() - startTime) > 0.5;   // px per millisecond
    dock.style.transition = "";
    if (dx < -70 || (dx < -30 && fast)) {
      dock.style.transform = "translateX(calc(-100% - 40px))";
      setPanel(false);
    } else {
      dock.style.transform = "none";
    }
    setTimeout(() => { dock.style.transform = ""; }, 500);       // hand control back to the CSS
  }
  dock.addEventListener("touchend", endSwipe, { passive: true });
  dock.addEventListener("touchcancel", endSwipe, { passive: true });
}

// A "liquid" highlight: one blob that stretches and slides to the chosen item, like water.
// It only uses transform (moved by the phone's graphics chip), so it stays smooth.
// With { dividers: true } short liquid dashes sit between the items and fill down to the chosen one.
function setupLiquid(container, options) {
  const blob = document.createElement("span");
  blob.className = "liquid-blob";
  blob.setAttribute("aria-hidden", "true");
  container.insertBefore(blob, container.firstChild);

  const wantsDividers = Boolean(options && options.dividers);

  let lastTop = null, lastBottom = null, timer = 0, previousIndex = 0;

  function move(top, bottom, baseHeight, stretching) {
    blob.classList.toggle("is-stretching", stretching);
    blob.style.transform = "translateY(" + top + "px) scaleY(" + ((bottom - top) / baseHeight) + ")";
  }

  function place(animate) {
    const lowEffects = document.body.classList.contains("low-effects");     // weaker phone (effects.js)
    const items = container.querySelectorAll(".floor-btn, .algo-row");
    const item = container.querySelector('[aria-pressed="true"], [aria-checked="true"]');
    if (!item || !item.offsetHeight) return;
    const height = item.offsetHeight, top = item.offsetTop, bottom = top + height;
    const selectedIndex = Array.prototype.indexOf.call(items, item);
    blob.style.height = height + "px";

    if (!animate || lastTop === null) {
      window.clearTimeout(timer);
      blob.classList.add("no-anim");
      move(top, bottom, height, false);
      blob.offsetHeight;                                  // apply now, before the animation comes back
      blob.classList.remove("no-anim");
    } else if (top !== lastTop && lowEffects) {
      move(top, bottom, height, false);                   // a simple slide: no stretch, no water drop
    } else if (top !== lastTop) {
      // 1) stretch from the old spot to the new one, 2) let the tail catch up and settle
      window.clearTimeout(timer);
      move(Math.min(top, lastTop), Math.max(bottom, lastBottom), height, true);
      timer = window.setTimeout(() => move(top, bottom, height, false), 120);
      if (!document.body.classList.contains("is-touch")) drop(item);   // the water-drop ring is skipped on phones (lighter)
    }
    lastTop = top;
    lastBottom = bottom;

    if (wantsDividers && items.length > 1) updateDividers(items, selectedIndex, previousIndex, animate);
    previousIndex = selectedIndex;
  }

  // Short liquid dashes between the numbers (1 - 2 - 3). The ones above the chosen floor fill up like water.
  function updateDividers(items, selectedIndex, fromIndex, animate) {
    let dashes = container.querySelectorAll(".liquid-divider");
    if (dashes.length !== items.length - 1) {
      dashes.forEach((dash) => dash.remove());
      for (let i = 0; i < items.length - 1; i++) {
        const dash = document.createElement("span");
        dash.className = "liquid-divider";
        dash.setAttribute("aria-hidden", "true");
        dash.appendChild(document.createElement("i"));
        container.insertBefore(dash, container.firstChild);
      }
      dashes = container.querySelectorAll(".liquid-divider");
    }
    dashes = Array.from(dashes).reverse();          // (inserted at the front, so flip them back into order)
    dashes.forEach((dash, i) => {
      const gapMiddle = (items[i].offsetTop + items[i].offsetHeight + items[i + 1].offsetTop) / 2;
      dash.style.top = (gapMiddle - 2) + "px";
      dash.firstChild.style.transitionDelay = animate ? Math.abs(i - Math.min(fromIndex, selectedIndex)) * 60 + "ms" : "0ms";
      dash.classList.toggle("is-full", i < selectedIndex);
    });
  }

  new MutationObserver(() => place(true)).observe(container, { attributes: true, subtree: true, attributeFilter: ["aria-pressed", "aria-checked"] });
  window.addEventListener("resize", () => place(false));
  if (window.ResizeObserver) new ResizeObserver(() => place(false)).observe(container);
  place(false);
}

// A water drop: a ring that spreads out from the item you chose.
function drop(item) {
  const ring = document.createElement("span");
  ring.className = "liquid-drop";
  item.appendChild(ring);
  window.setTimeout(() => ring.remove(), 700);
}

function initLiquid() {
  setupLiquid(floorPicker, { dividers: true });
  setupLiquid(document.querySelector(".algo-list"));

  // Every glass button squishes a little and sends a ripple from where you touched it.
  document.addEventListener("pointerdown", (event) => {
    if (document.body.classList.contains("low-effects")) return;            // no ripple on weaker phones
    const target = event.target.closest && event.target.closest(".floor-btn, .algo-row, .btn-outline, .view-btn, .locate-fab");
    if (!target || target.classList.contains("ar-start")) return;
    if (document.body.classList.contains("is-touch") && target.matches(".floor-btn, .algo-row")) return;   // lighter on phones
    if (getComputedStyle(target).position === "static") target.style.position = "relative";
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.6;
    const ripple = document.createElement("span");
    ripple.className = "liquid-ripple";
    ripple.style.width = ripple.style.height = size + "px";
    ripple.style.left = (event.clientX - rect.left - size / 2) + "px";
    ripple.style.top = (event.clientY - rect.top - size / 2) + "px";
    target.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 650);
  }, { passive: true });
}


/* ===== 10. THE "START FROM" LIST (our own glass list instead of the phone's plain one) ===== */

// Other code calls this after it changes startSelect.value, so the box shows the new name.
function syncStartDropdown() { startDropdownSync(); }

function initStartDropdown() {
  const root = $("startDd");
  const button = root.querySelector(".dd-button");
  const valueText = root.querySelector(".dd-value");
  const list = root.querySelector(".dd-list");

  function selectedOption() { return startSelect.options[startSelect.selectedIndex]; }

  function sync() {
    const chosen = selectedOption();
    valueText.textContent = chosen ? chosen.textContent : "";
    list.querySelectorAll("li").forEach((item) => item.setAttribute("aria-selected", String(chosen && item.dataset.value === chosen.value)));
  }

  function build() {
    list.innerHTML = "";
    Array.from(startSelect.options).forEach((option) => {
      const item = document.createElement("li");
      item.setAttribute("role", "option");
      item.dataset.value = option.value;
      item.textContent = option.textContent;
      list.appendChild(item);
    });
    sync();
  }

  function setOpen(open) {
    list.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    root.classList.toggle("is-open", open);
    if (open) {
      const current = list.querySelector('[aria-selected="true"]');
      if (current) list.scrollTop = Math.max(0, current.offsetTop - 60);
    }
  }

  function choose(value) {
    startSelect.value = value;
    startSelect.dispatchEvent(new Event("change"));
    sync();
    setOpen(false);
    button.focus();
  }

  // Move the highlight up or down with the arrow keys
  function step(direction) {
    const next = Math.max(0, Math.min(startSelect.options.length - 1, startSelect.selectedIndex + direction));
    startSelect.selectedIndex = next;
    sync();
    const current = list.querySelector('[aria-selected="true"]');
    if (current && !list.hidden) current.scrollIntoView({ block: "nearest" });
  }

  button.addEventListener("click", () => setOpen(list.hidden));
  list.addEventListener("click", (event) => {
    const item = event.target.closest("li");
    if (item) choose(item.dataset.value);
  });
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { setOpen(false); button.focus(); }
    else if (event.key === "ArrowDown") { event.preventDefault(); if (list.hidden) setOpen(true); else step(1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); if (list.hidden) setOpen(true); else step(-1); }
    else if (event.key === "Enter" && !list.hidden) { event.preventDefault(); choose(startSelect.value); }
  });
  document.addEventListener("pointerdown", (event) => { if (!root.contains(event.target)) setOpen(false); });

  new MutationObserver(build).observe(startSelect, { childList: true });
  startDropdownSync = sync;
  build();
}


/* ===== 11. KEEP THE BLUE DOT STEADY AND ON THE WALKWAYS (automatic) ===== */
// Phone GPS wanders a few meters and sometimes jumps. Every point goes through three steps:
//   1. a wild jump with a poor signal is ignored (the next point decides),
//   2. the point is blended with the last one, more when the signal is poor, so the dot does not shake,
//   3. if the point is close to a walkway, the dot sits on the walkway (SNAP_TO_WALKWAY_METERS in data.js).

function cleanFix(lat, lng, accuracy) {
  const meters = Math.max(accuracy || 20, 3);

  // 1. wild jump? (far from the last point, but the phone itself says it is not sure)
  if (lastGoodFix) {
    const jump = distanceMeters(lastGoodFix.lat, lastGoodFix.lng, lat, lng);
    const recent = Date.now() - lastGoodFix.time < 3000;           // after a pause, a big move is real
    if (recent && jump > 40 && meters > 25 && jumpsIgnored < 3) { jumpsIgnored++; return null; }
  }
  jumpsIgnored = 0;

  // 2. smooth: a precise point (5 m) is trusted fully, a poor one (30 m) only a little
  let smooth = { lat, lng };
  if (lastGoodFix && distanceMeters(lastGoodFix.lat, lastGoodFix.lng, lat, lng) < 30) {   // (a big move is real: no blending)
    const weight = Math.min(1, Math.max(0.25, 8 / meters));
    smooth = {
      lat: lastGoodFix.lat + (lat - lastGoodFix.lat) * weight,
      lng: lastGoodFix.lng + (lng - lastGoodFix.lng) * weight
    };
  }
  lastGoodFix = { lat: smooth.lat, lng: smooth.lng, time: Date.now() };

  // 3. stick to the walkway when it is close
  const onWalkway = SNAP_TO_WALKWAY_METERS ? snapToWalkway(smooth.lat, smooth.lng, SNAP_TO_WALKWAY_METERS) : null;
  return onWalkway || smooth;
}