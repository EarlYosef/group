/* =====================================================================
   artmap.js  -  connects the app to your map (campus-view.html)

   campus-view.html is YOUR 3D page in the Artwork style (2D and 3D). It sits
   inside <div id="map">. app.js, zone.js and share.js only call the functions
   below; each one sends a short message to the map.

   1. Settings        3. Route, room, floors
   2. Create the map  4. Camera, blue dot, taps
   ===================================================================== */


/* ===== 1. SETTINGS ===== */

const VIEW_PAGE = "campus-view.html";
const GATE_ZOOM = 17.8;              // how close the camera looks at the Main Gate
const CAMPUS_SPAN = 260;             // map units across the screen at zoom 18


/* ===== 2. CREATE THE MAP ===== */

let frame = null;                    // the <iframe> showing your map
let mapIsReady = false;
let viewTurn = 0;                    // how far the 3D view is turned (degrees)
let clickHandler = null, dragHandler = null;
const readyCallbacks = [];

function createMap(containerId) {
  frame = document.createElement("iframe");
  frame.title = "St. Anthony's College campus map";
  frame.src = VIEW_PAGE;
  document.getElementById(containerId).appendChild(frame);
}

function onMapReady(fn) {
  if (mapIsReady) fn();
  else readyCallbacks.push(fn);
}

function send(cmd, data) {
  if (mapIsReady) frame.contentWindow.postMessage({ sac: true, cmd: cmd, data: data }, "*");
}

window.addEventListener("message", (e) => {
  if (!frame || e.source !== frame.contentWindow || !e.data || !e.data.sac) return;
  const { event, data } = e.data;
  if (event === "ready") {
    mapIsReady = true;
    readyCallbacks.splice(0).forEach((fn) => fn());
  }
  if (event === "error") {
    console.error("Map:", data);
    if (!mapIsReady) setStatus("The map could not start. Open the page with internet once, then try again.");
  }
  if (event === "turn") { viewTurn = data; refreshZone(); }
  if (event === "drag" && dragHandler) dragHandler();
  if (event === "click" && clickHandler) {
    const [lng, lat] = planToLngLat(data.x, data.y);
    // Did the tap land on a place?
    const nodeId = Object.keys(NODES).find((id) => !NODES[id].hidden && NODES[id].floor === data.floor &&
                                                   Math.hypot(NODES[id].x - data.x, NODES[id].y - data.y) < 9) || null;
    clickHandler({ lat: lat, lng: lng, nodeId: nodeId });
  }
});


/* ===== 3. ROUTE, ROOM, FLOORS ===== */

const mapPoint = (id) => ({ x: NODES[id].x, y: NODES[id].y, f: NODES[id].floor - 1 });

// routes = [{ key: "bfs", path: [...] }, ...]
function drawRoutes(routes) {
  const last = routes[0].path[routes[0].path.length - 1];
  send("trip", {
    end: NODES[last].name,
    routes: routes.map((route) => ({
      color: ALGORITHMS[route.key].color,
      dashed: ALGORITHMS[route.key].dashed,
      pts: route.path.map(mapPoint)
    }))
  });
}

function clearRoutes() { send("trip", null); }

// Opens the building of the room, on its floor, and lights the room.
function showDestination(id) {
  const node = id ? NODES[id] : null;
  send("destination", node && {
    building: node.building || null,
    roomIndex: node.roomIndex === undefined ? null : node.roomIndex,
    floor: node.floor,
    shape: ROOM_AREAS[id] || null        // the room's outline, to light it up in 2D
  });
}

function setFloor(floor) { send("floor", { floor: floor }); }       // null = all floors
function setTilt(is3D) { send("mode", { is3D: is3D }); }
function setMapLook(plain, night) { send("look", { plain: plain, night: night }); }
function setMapEffects(low) { send("effects", { low: low }); }      // true = lighter map for weaker phones
window.addEventListener("low-effects", () => setMapEffects(true));    // effects.js found a slow phone
function showWalkNetwork(on) {
  send("network", on ? {
    points: Object.values(NODES).filter((n) => n.circle).map((n) => ({ x: n.x, y: n.y, number: n.circle })),
    lines: EDGES.filter(([a, b]) => NODES[a].floor === 1 && NODES[b].floor === 1)
      .map(([a, b]) => [NODES[a].x, NODES[a].y, NODES[b].x, NODES[b].y])
  } : null);
}


/* ===== 4. CAMERA, BLUE DOT, TAPS ===== */

let userSpot = null, gateOn = false, sharedId = null;

function flyToRoute(path, padding) { send("fit", { points: path.map(mapPoint), pad: padding }); }

function spotOf(lat, lng) { return lngLatToPlan(lng, lat); }
function spanFor(zoom) { return CAMPUS_SPAN * Math.pow(2, 18 - (zoom || 18.5)); }

function focusOn(lat, lng, zoom) { send("focus", Object.assign({ span: spanFor(zoom) }, spotOf(lat, lng))); }
function followUser(lat, lng) { send("follow", spotOf(lat, lng)); }

// With no zoom: the whole campus. With a zoom: close to the Main Gate.
function showGate(zoom) {
  if (!zoom) { send("home"); return; }
  focusOn(NODES[GATE_NODE_ID].lat, NODES[GATE_NODE_ID].lng, zoom);
}

// The blue "you are here" dot. meters = how exact the GPS is.
function showUser(lat, lng, meters, heading) {
  userSpot = { lat, lng, meters, heading };
  const known = typeof heading === "number" && !isNaN(heading);
  send("user", Object.assign(spotOf(lat, lng), {
    radius: meters > 0 ? Math.min(meters, 150) / PLAN.metersPerPixel : 0,
    heading: known ? heading - PLAN.rotation : null            // compass -> map direction
  }));
}

function showGateRipple(lat, lng, visible) {
  gateOn = visible;
  send("gate", visible ? spotOf(lat, lng) : null);
}

function showSharedPin(id) {
  sharedId = id;
  send("pin", id ? { x: NODES[id].x, y: NODES[id].y } : null);
  if (id) send("focus", { x: NODES[id].x, y: NODES[id].y, span: 130 });
}

// The plan numbers changed (Testing tools): put the dots back in the right places.
function refreshCampus() {
  if (userSpot) showUser(userSpot.lat, userSpot.lng, userSpot.meters, userSpot.heading);
  if (gateOn) showGateRipple(NODES[GATE_NODE_ID].lat, NODES[GATE_NODE_ID].lng, true);
  if (sharedId) send("pin", { x: NODES[sharedId].x, y: NODES[sharedId].y });
}

// The compass direction at the top of the screen (zone.js turns its arrow with this).
function viewBearing() { return PLAN.rotation + viewTurn; }

function onMapClick(handler) { clickHandler = handler; }
function onMapDrag(handler) { dragHandler = handler; }

// A short note about a tapped spot.
function showPopup(lat, lng, html) {
  setStatus(html.replace(/<br>/g, " · ").replace(/<[^>]+>/g, ""));
}