/* =====================================================================
   layout.js  -  turns YOUR two files into places and walking paths

   MY_LAYOUT    (my-layout.js)     your circles = where people can walk
   MY_NAVIGATOR (my-navigator.js)  your buildings and rooms

   It fills these, which BFS and DFS (graph.js) use:
     NODES      every place: circles, rooms, buildings, stairs
     EDGES      which places are connected
     BUILDINGS  building outlines (for the AR mini map)

   THE COLOR RULES
     orange circles = outside. Two are joined only if the straight line
                      between them does NOT go through a building.
     other colors   = inside (hallways: blue, green, pink...). Joined only to inside circles of the
                      SAME color (one color per building), except at the DOORS you list below.
     Main Gate      = the circle typed "Entrance" with no building (the yellow one in older layouts)
     Campus Exit    = the circle named "Main Exit" (or typed "Exit" with no building)
     Door circles   = typed Entrance / Exit / Both WITH a building: the door of that building. It is
                      joined to the closest inside circle of the building.

   1. Settings (change these)   4. Join the circles
   2. Helpers (shapes)          5. Rooms and stairs
   3. Buildings and circles     6. Buildings you can search
   ===================================================================== */


/* ===== 1. SETTINGS (change these) ===== */

const OUTSIDE_COLORS = ["#e8590c", "#ff6700"];   // orange = outside. Any other color is inside (blue, green, pink...)
const YELLOW = "#ffff00";     // Main Gate in older layouts (the new one is typed "Entrance")
const DOOR_TYPES = ["entrance", "exit", "both"];

const MAX_OUTSIDE_LINK = 120; // longest line between two orange circles (map units, 1 unit is about 0.4 m)
const MAX_INSIDE_LINK = 45;   // longest line between two inside circles
const DOOR_REACH = 14;        // a door circle may sit this far inside its building

// Where you go from outside to inside: [inside circle number, outside circle number].
// Tick "Show walking points" in Testing tools to see every circle's number.
const DOORS = [
  [119, 50],    // Vaughan Building, front
  [131, 55],    // High School Building
  [122, 79],    // OC-MIT Hall, front
  [130, 82],    // OC-MIT Hall, back
  [149, 168],   // Dome Building, west end
  [157, 90],    // Dome Building, east end
  [135, 64],    // the building at the bottom (pink/blue circles 135 to 137)
  [180, 16],    // Love Building, north door (red circles 179 to 182)
  [183, 14]     // red circle 183, south of the Love Building
  // The Gislander Building: BFS uses the front [119, 50]. DFS uses the east door (DFS_SIDE_DOOR below).
];

// A room that must be entered from one certain circle (normally the closest circle is used).
const ROOM_CIRCLES = {
  "D115": 110                   // from the hallway
};

// DFS only: for these rooms it walks around the east side and goes in through the side door
// (the gap between CL5 and D115), then along the hallway. BFS does not use this door.
const DFS_SIDE_DOOR = {
  outside: 164,                 // the circle outside the door
  inside: 111,                  // the circle just inside
  front: 119,                   // the front entrance: if you are already past it, you are inside
  besideDoor: ["D115"],         // rooms right next to the door: step in and you are there
  rooms: ["ENGINEERING_DEPT", "D118", "D117", "D116", "D115", "CL5", "D112", "D111", "D110", "D109",
          "D108", "D107", "D106", "D105", "D104", "D103", "D102", "CLINIC",
          "BLD_COLLEGE_LIBRARY", "BLD_ENGINEERING_DEPT_2"]
};

// A straight hallway along a building. door = the inside circle it starts from, y = how far down the map it runs.
// Upper floors use stairs placed at that door.  (I assumed the stairs are there: move them if not.)
const HALLWAYS = {
  "High School Building": { door: 131, y: 415 }
};

// Circles I ADDED where your circles could only be joined through a building.
// Move them, or delete them after you add your own circles in the 3D page.
const EXTRA_CIRCLES = [
  { id: 901, x: 602, y: 237, c: "#e8590c" },    // west side of Love Building (between circles 15 and 16)
  { id: 902, x: 602, y: 147, c: "#e8590c" },
  { id: 903, x: 89,  y: 410, c: "#e8590c" }     // west end of High School Building (between circles 59 and 67)
];

// Extra fixes by circle number, if a path is missing or wrong: [12, 15]
const EXTRA_LINKS = [
  [13, 91]                      // the path east of the Dome Building (circle 13 was cut off)
];
const BLOCKED_LINKS = [
  [111, 112]                    // goes across room CL5: walk through circle 110 instead
];

// Other things nobody can walk through: [x, y, width, depth]
const OTHER_OBSTACLES = [
  [470, 327, 42, 46]            // swimming pool
];

// Open yards inside a building (outline of the yard, so the hallway around it still works)
const YARDS = {
  "Gislander Building (courtyard block)": [[[237, 122], [290, 122], [290, 242], [237, 242]]]
};

// Nicer names for the search (left = the name in your file)
const NAME_FIXES = {
  "omen": "Omen Building",
  "Love": "Love Building",
  "Library (Ground Floor)": "College Library",
  "stairs": "Omen Building stairs",
  "stockroom": "Stockroom",
  "Engineering dept.": "Gislander Building",
  "Registrars Offfice": "Registrar's Office",
  "Intrernal Auditor Office": "Internal Auditor Office"
};


/* ===== 2. HELPERS (shapes) ===== */

// Is the point inside the outline?
function pointInShape(x, y, shape) {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[i], [bx, by] = shape[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

// The closest point on an outline to (x, y)
function closestOnShape(x, y, shape) {
  let best = null;
  for (let i = 0; i < shape.length; i++) {
    const [ax, ay] = shape[i], [bx, by] = shape[(i + 1) % shape.length];
    const dx = bx - ax, dy = by - ay;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
    const px = ax + t * dx, py = ay + t * dy;
    const d = Math.hypot(px - x, py - y);
    if (!best || d < best.d) best = { x: px, y: py, d };
  }
  return best;
}

// Is (x, y) clearly inside a wall area? (1 unit of slack, so brushing a corner is fine)
function hitsBuilding(x, y, building) {
  if (!pointInShape(x, y, building.footprint)) return false;
  if (building.holes.some((hole) => pointInShape(x, y, hole))) return false;
  return [building.footprint].concat(building.holes).every((ring) => closestOnShape(x, y, ring).d > 1);
}

// Does the straight line from a to b go through any building (except the one named in "skip")?
// skip = a building to ignore. With "free", it is ignored only for the first "free" units from a
// (a door sits at the edge of its building, so the line may start inside it).
function lineIsBlocked(a, b, skip, free = 0) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  for (let s = 0; s <= length; s++) {
    const t = length === 0 ? 0 : s / length;
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    const ignored = (o) => o.id === skip && (free === 0 || s <= free);
    if (OBSTACLES.some((o) => !ignored(o) && hitsBuilding(x, y, o))) return true;
  }
  return false;
}

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);


/* ===== 3. BUILDINGS AND CIRCLES ===== */

// Your navigator file counts in meters from the middle of the map. Turn that back into map units.
function toMapUnits([east, north]) {
  const scale = MY_NAVIGATOR.scale;
  const lat = parseFloat(scale.centreLat), lon = parseFloat(scale.centreLon);
  if (isFinite(lat) && isFinite(lon)) {              // your file used real coordinates instead
    north = (north - lat) * 110574;
    east = (east - lon) * 111320 * Math.cos((lat * Math.PI) / 180);
  }
  return [350 + east / scale.metresPerUnit, 250 - north / scale.metresPerUnit];
}

const BUILDINGS = MY_NAVIGATOR.buildings.map((b) => ({
  id: b.id,
  name: MY_LAYOUT.n[b.id] || b.name || b.id,   // the name you typed in the layout wins
  floors: b.floors,
  footprint: b.footprint.slice(0, -1).map(toMapUnits),
  holes: YARDS[b.id] || [],
  rooms: b.rooms.map((room, index) => ({ name: room.name.trim(), floor: room.floor, index: index,
                                          shape: room.polygon.slice(0, -1).map(toMapUnits) }))
}));

// A building that is only in your layout (not in the navigator yet): use its box from the layout.
// Turn a spot of the layout box around the box middle (a = the angle you gave the building).
function turnAround(box, x, y) {
  const a = ((box.a || 0) * Math.PI) / 180, cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const dx = x - cx, dy = y - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
}

// Size of a building (tiny roof decorations are ignored)
function shapeArea(shape) {
  let sum = 0;
  shape.forEach(([x, y], i) => { const [nx, ny] = shape[(i + 1) % shape.length]; sum += x * ny - nx * y; });
  return Math.abs(sum) / 2;
}

const OBSTACLES = BUILDINGS.filter((b) => shapeArea(b.footprint) >= 150).concat(
  OTHER_OBSTACLES.map(([x, y, w, d], i) => ({ id: "obstacle" + i, holes: [], footprint: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]] }))
);

// Layout buildings that the navigator does not have yet get their own entry (searchable, but not walls: your routes stay as they are)
const layoutBoxes = {};
MY_LAYOUT.c.forEach((box) => { layoutBoxes[box.k] = box; });
Object.keys(layoutBoxes).forEach((key) => {
  const box = layoutBoxes[key];
  const name = MY_LAYOUT.n[key];
  if (!name || BUILDINGS.some((b) => b.id === key || (NAME_FIXES[b.name] || b.name) === (NAME_FIXES[name] || name))) return;
  BUILDINGS.push({
    id: key, name: MY_LAYOUT.n[key] || key, floors: box.fl, holes: [], rooms: [],
    footprint: [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]]
      .map(([x, y]) => turnAround(box, x, y))
  });
});

// What each circle is for (your names and types from the layout editor decide)
const isGate = (c) => c.c.toLowerCase() === YELLOW || (c.t === "entrance" && !c.bd);
const isExit = (c) => c.name === "Main Exit" || (c.t === "exit" && !c.bd);
const isDoor = (c) => DOOR_TYPES.includes(c.t) && !!c.bd && !isGate(c) && !isExit(c);

// One point for every circle
const CIRCLES = MY_LAYOUT.cr.concat(EXTRA_CIRCLES).map((c) => {
  const id = isGate(c) ? "GATE" : isExit(c) ? "EXIT" : "C" + c.id;
  const name = id === "GATE" ? "Main Gate" : id === "EXIT" ? "Campus Exit" : "Walkway";
  NODES[id] = { name: name, x: c.x, y: c.y, floor: 1, hidden: name === "Walkway", circle: c.id };
  const outside = id !== "C" + c.id || isDoor(c) || OUTSIDE_COLORS.includes(c.c.toLowerCase());
  return { id: id, number: c.id, inside: !outside, color: c.c.toLowerCase(), stairs: c.t === "stairs",
           doorOf: isDoor(c) ? c.bd : null, x: c.x, y: c.y };
});

const circleByNumber = (number) => CIRCLES.find((c) => c.number === number);


/* ===== 4. JOIN THE CIRCLES ===== */

const linked = new Set();
function link(a, b) {
  const key = [a, b].sort().join("|");
  if (a === b || linked.has(key)) return;
  linked.add(key);
  EDGES.push([a, b]);
}

// Two circles of the same kind are joined when they are close enough, nothing is in the way,
// and no third circle sits between them (so routes follow your circles one by one).
function canSee(a, b) {
  if (a.inside !== b.inside) return false;
  // Every building has its own hallway color, so two hallways never join by accident (stairs join any)
  if (a.inside && a.color !== b.color && !a.stairs && !b.stairs) return false;
  if (gap(a, b) > (a.inside ? MAX_INSIDE_LINK : MAX_OUTSIDE_LINK)) return false;
  const door = a.doorOf ? a : b.doorOf ? b : null;
  if (door) return !lineIsBlocked(door, door === a ? b : a, door.doorOf, DOOR_REACH);
  return a.inside || !lineIsBlocked(a, b);
}

CIRCLES.forEach((a, i) => {
  CIRCLES.slice(i + 1).forEach((b) => {
    if (!canSee(a, b)) return;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const between = CIRCLES.some((c) => c !== a && c !== b && gap(c, middle) < gap(a, b) / 2 - 0.01 && canSee(a, c) && canSee(c, b));
    if (!between) link(a.id, b.id);
  });
});

DOORS.concat(EXTRA_LINKS).forEach(([from, to]) => {
  const a = circleByNumber(from), b = circleByNumber(to);
  if (a && b) link(a.id, b.id);
  else console.warn("No circle with this number:", from, to);
});

// A door circle joins the inside circle of its building that is closest to it
CIRCLES.filter((c) => c.doorOf).forEach((door) => {
  const own = BUILDINGS.find((b) => b.id === door.doorOf);
  const insides = CIRCLES.filter((c) => c.inside);
  const ofBuilding = insides.filter((c) => own && pointInShape(c.x, c.y, own.footprint));
  const candidates = ofBuilding.length ? ofBuilding : insides;
  const closest = candidates.reduce((best, c) => (!best || gap(door, c) < gap(door, best) ? c : best), null);
  if (closest && gap(door, closest) <= 60) link(door.id, closest.id);
});

BLOCKED_LINKS.forEach(([from, to]) => {
  const a = circleByNumber(from), b = circleByNumber(to);
  for (let i = EDGES.length - 1; i >= 0; i--) {
    if (a && b && EDGES[i].includes(a.id) && EDGES[i].includes(b.id)) EDGES.splice(i, 1);
  }
});

// Safety net: if a group of circles cannot be reached from the gate, join it at its closest spot and say so.
function reachedFromGate() {
  const seen = new Set(["GATE"]);
  const queue = ["GATE"];
  while (queue.length) {
    const here = queue.shift();
    EDGES.forEach(([a, b]) => {
      const next = a === here ? b : b === here ? a : null;
      if (next && !seen.has(next)) { seen.add(next); queue.push(next); }
    });
  }
  return seen;
}

for (let seen = reachedFromGate(); CIRCLES.some((c) => !seen.has(c.id)); seen = reachedFromGate()) {
  let best = null;
  CIRCLES.filter((c) => !seen.has(c.id)).forEach((a) => {
    CIRCLES.filter((c) => seen.has(c.id)).forEach((b) => {
      if (!best || gap(a, b) < best.d) best = { a, b, d: gap(a, b) };
    });
  });
  console.warn(`Circle ${best.a.number} was cut off. Joined to circle ${best.b.number}: check DOORS or add circles.`);
  link(best.a.id, best.b.id);
}


/* ===== 5. ROOMS AND STAIRS ===== */

// "Registrars Offfice" -> REGISTRARS_OFFFICE,  "NHS - 301" -> NHS301
function makeId(name) {
  const short = name.toUpperCase().replace(/^(D|CL|O|NHS)[\s-]*(\d+)$/, "$1$2");
  const id = short.replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  let result = id;
  for (let n = 2; NODES[result]; n++) result = id + "_" + n;
  return result;
}

// What the person reads: "Room D112". Two places with one name get the floor added.
function uniqueName(name, building, floor) {
  let text = NAME_FIXES[name] || name;
  if (/^(D|CL|O-|NHS)[\s-]*\d+$/i.test(text)) text = "Room " + text.replace(/\s*-\s*/, "-");
  const taken = (t) => Object.values(NODES).some((n) => n.name === t);
  if (!taken(text)) return text;
  const place = `(${NAME_FIXES[building.name] || building.name}, floor ${floor})`;
  let result = `${text} ${place}`;
  for (let n = 2; taken(result); n++) result = `${text} ${n} ${place}`;
  return result;
}

// The circle closest to a spot, with no OTHER building in the way
function nearestCircle(spot, buildingId) {
  const own = BUILDINGS.find((b) => b.id === buildingId);
  const inside = own ? CIRCLES.filter((c) => c.inside && pointInShape(c.x, c.y, own.footprint)) : [];
  let choices = inside.length ? inside : CIRCLES.filter((c) => !lineIsBlocked(c, spot, buildingId));
  if (!choices.length) choices = CIRCLES;
  return choices.reduce((best, c) => (gap(c, spot) < gap(best, spot) ? c : best));
}

// Hallways: a chain of points along the building, one chain per floor, joined by stairs at the door.
function buildHallway(building, hall) {
  const door = circleByNumber(hall.door);
  if (!door) return null;
  const stairs = [];
  for (let floor = 1; floor <= building.floors; floor++) {
    const id = `STAIRS_${makeId(building.id)}_F${floor}`;
    NODES[id] = { name: "Stairs", x: door.x, y: hall.y, floor: floor, hidden: true, building: building.id };
    if (floor === 1) link(door.id, id);
    else link(stairs[stairs.length - 1], id);
    stairs.push(id);
  }
  const points = {};                                     // one point per floor and x position
  building.rooms.filter((r) => r.name).forEach((room) => {
    const x = Math.round(room.shape.reduce((sum, p) => sum + p[0], 0) / room.shape.length);
    const id = `HALL_${makeId(building.id)}_F${room.floor}_${x}`;
    if (!NODES[id]) NODES[id] = { name: "Hallway", x: x, y: hall.y, floor: room.floor, hidden: true, building: building.id };
    points[room.floor] = points[room.floor] || [];
    if (!points[room.floor].includes(id)) points[room.floor].push(id);
    room.hallPoint = id;
  });
  Object.keys(points).forEach((floor) => {
    let previous = stairs[floor - 1];
    points[floor].sort((a, b) => Math.abs(NODES[a].x - door.x) - Math.abs(NODES[b].x - door.x))
      .forEach((id) => { link(previous, id); previous = id; });
  });
  return stairs;
}

const ROOM_AREAS = {};
const haveRoom = new Set();      // "building|floor|name" of rooms that are already searchable

BUILDINGS.forEach((building) => {
  const hall = HALLWAYS[building.id];
  if (hall) buildHallway(building, hall);

  building.rooms.filter((room) => room.name).forEach((room) => {
    const x = room.shape.reduce((sum, p) => sum + p[0], 0) / room.shape.length;
    const y = room.shape.reduce((sum, p) => sum + p[1], 0) / room.shape.length;
    const fixed = circleByNumber(ROOM_CIRCLES[room.name]);
    const door = room.hallPoint || (fixed || nearestCircle({ x, y }, building.id)).id;

    // "D118/D117" is one room with two numbers: both can be searched
    haveRoom.add(`${building.id}|${room.floor}|${room.name.toLowerCase()}`);
    const shared = /^D\d+\/D\d+$/i.test(room.name) ? room.name.split("/") : [room.name];
    shared.forEach((name) => {
      const id = makeId(name);
      NODES[id] = { name: uniqueName(name, building, room.floor), x: x, y: y, floor: room.floor,
                    building: building.id, roomIndex: room.index };
      link(door, id);
      ROOM_AREAS[id] = room.shape;
    });
  });
});


// Rooms you wrote in the layout (not in the navigator yet): every named room can be searched too.
// Which building holds a layout spot? The building with that name, or the one whose outline covers the spot.
function buildingAt(key, x, y) {
  return BUILDINGS.find((b) => b.id === key)
      || BUILDINGS.find((b) => pointInShape(x, y, b.footprint));
}

Object.keys(MY_LAYOUT.s).forEach((key) => {
  MY_LAYOUT.s[key].rooms.filter((room) => room.name.trim()).forEach((room) => {
    const middle = [room.x + room.w / 2, room.y + room.h / 2];
    const [x, y] = layoutBoxes[key] ? turnAround(layoutBoxes[key], middle[0], middle[1]) : middle;   // turned if the building is turned
    const building = buildingAt(key, x, y);
    if (!building) return;
    const floor = room.f + 1;
    const name = room.name.trim();
    if (haveRoom.has(`${building.id}|${floor}|${name.toLowerCase()}`)) return;       // the navigator has it already
    haveRoom.add(`${building.id}|${floor}|${name.toLowerCase()}`);

    const door = nearestCircle({ x, y }, building.id).id;
    const shared = /^D\d+\/D\d+$/i.test(name) ? name.split("/") : [name];             // "D118/D117": both can be searched
    shared.forEach((one) => {
      const id = makeId(one);
      NODES[id] = { name: uniqueName(one, building, floor), x: x, y: y, floor: floor, building: building.id };
      link(door, id);
    });
  });
});


/* ===== 6. BUILDINGS YOU CAN SEARCH ===== */

BUILDINGS.forEach((building) => {
  if (shapeArea(building.footprint) < 150 || /^My building/i.test(building.name)) return;   // no name yet

  // Its entrance: the wall spot closest to a circle that can see it
  let best = null;
  CIRCLES.forEach((c) => {
    const spot = closestOnShape(c.x, c.y, building.footprint);
    if ((!best || spot.d < best.spot.d) && !lineIsBlocked(c, spot, building.id)) best = { circle: c, spot };
  });
  if (!best) return;

  const id = "BLD_" + makeId(building.name);
  NODES[id] = { name: uniqueName(building.name, building, 1), x: best.spot.x, y: best.spot.y, floor: 1, building: building.id };
  link(best.circle.id, id);
});