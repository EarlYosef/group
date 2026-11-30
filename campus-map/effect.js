/* =====================================================================
   effects.js  -  checks the phone, then keeps or reduces the animations
   of the panel, buttons and map.

   Strong phone: everything stays as it is.
   Weaker phone: <body> gets the class "low-effects". The last section of
   style.css makes the animations lighter, and artmap.js tells the map.

   To test on any device, add this to the end of the web address:
       ?effects=low        or        ?effects=full

   SECTIONS
   1. Settings    3. Look at the phone
   2. Switch      4. Speed tests
   ===================================================================== */
(function () {

  /* ===== 1. SETTINGS (change these) ===== */
  const LOW_MEMORY_GB = 4;        // Android: this much memory or less = reduced
  const LOW_CORES = 4;            // Android: this many processor cores or fewer = reduced
  const SLOW_FPS = 45;            // fewer pictures per second than this = slow (smooth is about 60)
  const OPENING_TEST_MS = 1500;   // how long the speed test runs after the map opens
  const TAP_TEST_MS = 700;        // how long the speed test runs after a tap
  const SLOW_TAPS_NEEDED = 2;     // this many slow taps = reduced
  const TESTED_BUTTONS = ".algo-row, #menuButton, #panelToggle";   // taps on these are timed


  /* ===== 2. SWITCH ===== */
  let reason = "";                // why the effects are reduced ("" = they are full)

  function showResult() {         // the line inside "Testing tools"
    const note = document.getElementById("effectsNote");
    if (note) note.textContent = reason ? "Animations: reduced (" + reason + ")." : "Animations: full.";
  }

  // It only goes from full to reduced, so the buttons never keep changing.
  function reduceEffects(why) {
    if (reason || forced === "full") return;
    reason = why;
    document.body.classList.add("low-effects");
    window.dispatchEvent(new Event("low-effects"));          // artmap.js passes it to the map
    showResult();
  }


  /* ===== 3. LOOK AT THE PHONE ===== */

  // Returns why this phone is weak, or "" when it looks strong enough.
  function weakPhone() {
    const asks = (question) => Boolean(window.matchMedia && window.matchMedia(question).matches);
    if (asks("(prefers-reduced-motion: reduce)")) return "your phone asks for less motion";

    // Computers are only judged by the speed tests. iPhones and iPads do not tell
    // their real memory and cores, so they are judged by the speed tests too.
    const isApple = /iphone|ipad|ipod|macintosh/i.test(navigator.userAgent);
    if (isApple || !asks("(pointer: coarse)")) return "";

    const memory = navigator.deviceMemory;            // not every browser has this
    if (memory && memory <= LOW_MEMORY_GB) return "about " + memory + " GB of memory or less";
    const cores = navigator.hardwareConcurrency;
    if (cores && cores <= LOW_CORES) return cores + " processor cores";
    return "";
  }


  /* ===== 4. SPEED TESTS ===== */

  let timesHidden = 0;            // a test is thrown away if you leave the app while it runs
  document.addEventListener("visibilitychange", () => { timesHidden++; });

  // Counts the pictures the phone draws during "ms" milliseconds, then calls done(picturesPerSecond).
  function measureSpeed(ms, done) {
    if (document.hidden) return;
    const startedAt = performance.now(), hiddenBefore = timesHidden;
    let pictures = 0;
    function next() {
      if (timesHidden !== hiddenBefore) return;
      pictures++;
      const passed = performance.now() - startedAt;
      if (passed < ms) window.requestAnimationFrame(next);
      else done(pictures * 1000 / passed);
    }
    window.requestAnimationFrame(next);
  }

  // Test 1: one second after the map is ready.
  window.addEventListener("message", (event) => {
    if (!event.data || !event.data.sac || event.data.event !== "ready") return;
    window.setTimeout(() => measureSpeed(OPENING_TEST_MS, (speed) => {
      if (speed < SLOW_FPS) reduceEffects("slow speed test");
    }), 1000);
  });

  // Test 2: while you use the buttons or drag the map. Some phones look strong but still stutter.
  let slowTaps = 0, testing = false;
  function testNow() {
    if (reason || testing) return;
    testing = true;
    window.setTimeout(() => { testing = false; }, TAP_TEST_MS + 100);
    measureSpeed(TAP_TEST_MS, (speed) => {
      if (speed < SLOW_FPS && ++slowTaps >= SLOW_TAPS_NEEDED) reduceEffects("it was stuttering while you used it");
    });
  }
  document.addEventListener("click", (event) => {
    if (event.target.closest && event.target.closest(TESTED_BUTTONS)) testNow();
  }, true);
  window.addEventListener("message", (event) => {
    if (event.data && event.data.sac && event.data.event === "drag") testNow();
  });


  /* ===== START ===== */
  const forced = new URLSearchParams(window.location.search).get("effects");   // "low", "full" or null
  showResult();
  if (forced === "low") reduceEffects("chosen in the web address");
  else if (weakPhone()) reduceEffects(weakPhone());
})();