/* =====================================================================
   data.js  -  settings you may want to change

   Rooms, buildings and walking paths are NOT here: they come from
   my-layout.js and my-navigator.js (your two files), through layout.js.

   Positions are in "map units", the same numbers your 3D page uses.
   ===================================================================== */


/* ===== 1. GPS AND START SETTINGS ===== */

// If the user is farther than this (meters) from every point, warn them.
const FAR_FROM_CAMPUS_METERS = 300;
const SNAP_TO_WALKWAY_METERS = 12;    // the blue dot sits on the nearest walkway when it is closer than this. null = off

// The campus limit and the Main Gate zone (used by zone.js for the "where am I" card).
const CAMPUS_LIMIT_METERS = null;    // inside this many meters = "on campus". null = automatic (the map's size + 15 m)
const GATE_NODE_ID = "GATE";         // which place in NODES is the Main Gate
const GATE_APPROACH_METERS = 150;    // closer than this to the gate = "approaching" (the pulsing circle starts)
const GATE_ARRIVE_METERS = 25;       // closer than this = "at the Main Gate"

// Directions start from this place until the phone finds where you are.
const DEFAULT_START = "GATE";


/* ===== 2. WHERE THE MAP SITS ON THE REAL EARTH ===== */

// Fix these with "Testing tools > Line up the map" in the page, then copy the numbers here.
const PLAN = {
  width: 700,                // map size in map units
  height: 500,
  lat: 0,                    // where the CENTER of the map is (set just below from the Main Gate)
  lng: 0,
  metersPerPixel: 0.377,     // one map unit = this many meters (a guess: fix it with the Testing tools)
  rotation: -120             // compass direction of the top of the map
};

// The real position of your Main Gate, and where it is on the map (the yellow circle).
const REAL_GATE = { lat: 10.740001, lng: 121.950055, x: 267, y: 478 };


/* ===== 3. FILLED BY layout.js ===== */

const NODES = {};     // every place
const EDGES = [];     // pairs of places you can walk between (both directions)
