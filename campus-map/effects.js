/* =====================================================================
   effects.js  -  the quality of the map, the panel and the animations:
   LOW, MID or HIGH. Chosen with the small gear button in the panel.

   HIGH: everything as designed.
   MID:  a little lighter.        LOW: the lightest.
   Until you choose, the app picks for you: HIGH on a strong phone,
   LOW on a weak one. Your choice is remembered on this phone.

   <body> gets the class "mid-effects" or "low-effects" (style.css, last
   section), and artmap.js tells the map (campus-view.html, QUALITY).

   To test on any device, add this to the end of the web address:
       ?effects=low     or     ?effects=mid     or     ?effects=high

   SECTIONS
   1. Settings      3. Gear button      5. Speed tests
   2. Switch        4. Look at the phone
   ===================================================================== */
(function () {

  /* ===== 1. SETTINGS (change these) ===== */
  const QUALITY_KEY = "sac-quality";   // where your choice is remembered on this phone
  const LOW_MEMORY_GB = 4;        // Android: this much memory or less = reduced
  const LOW_CORES = 4;            // Android: this many processor cores or fewer = reduced
  const SLOW_FPS = 45;            // fewer pictures per second than this = slow (smooth is about 60)
  const OPENING_TEST_MS = 1500;   // how long the speed test runs after the map opens
  const TAP_TEST_MS = 700;        // how long the speed test runs after a tap
  const SLOW_TAPS_NEEDED = 2;     // this many slow taps = reduced
  const TESTED_BUTTONS = ".algo-row, #menuButton, #panelToggle";   // taps on these are timed


  /* ===== 2. SWITCH ===== */
  let level = "high";             // "low", "mid" or "high"
  let chosen = false;             // true once you (or the web address) picked a level
  let reason = "";                // why the app picked low ("" = it did not)

  // The notes in the gear menu and inside "Testing tools"
  function showResult() {
    const name = level.charAt(0).toUpperCase() + level.slice(1);
    const why = chosen ? "your choice" : reason || "picked for this device";
    const note = document.getElementById("effectsNote");
    if (note) note.textContent = "Quality: " + name + " (" + why + ").";
    const hint = document.getElementById("qualityNote");
    if (hint) hint.textContent = chosen ? "Your choice." : "Picked for this phone.";
  }

  function setLevel(next) {
    level = next;
    document.body.classList.toggle("low-effects", level === "low");
    document.body.classList.toggle("mid-effects", level === "mid");
    document.querySelectorAll("[data-quality]").forEach((button) => {
      button.setAttribute("aria-checked", String(button.dataset.quality === level));
    });
    window.dispatchEvent(new Event("quality"));          // artmap.js passes it to the map
    showResult();
  }

  window.currentQuality = () => level;                    // used by artmap.js and app.js

  // The speed check only picks for you while you have not chosen, and only goes down.
  function reduceEffects(why) {
    if (chosen || reason) return;
    reason = why;
    setLevel("low");
  }


  /* ===== 3. GEAR BUTTON ===== */
  function initGearButton() {
    const button = document.getElementById("qualityButton");
    const menu = document.getElementById("qualityMenu");
    if (!button || !menu) return;
    function setOpen(open) {
      menu.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    }
    button.addEventListener("click", () => setOpen(menu.hidden));
    menu.addEventListener("click", (event) => {
      const pick = event.target.closest("[data-quality]");
      if (!pick) return;
      chosen = true;
      try { localStorage.setItem(QUALITY_KEY, pick.dataset.quality); } catch (err) { /* it just will not be remembered */ }
      setLevel(pick.dataset.quality);
    });
    // Close it: tap anywhere else, or press Escape
    document.addEventListener("pointerdown", (event) => {
      if (!menu.hidden && !menu.contains(event.target) && !button.contains(event.target)) setOpen(false);
    }, true);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !menu.hidden) { setOpen(false); button.focus(); }
    });
    window.addEventListener("message", (event) => {      // a tap or drag on the map closes it too
      if (event.data && event.data.sac && (event.data.event === "click" || event.data.event === "drag")) setOpen(false);
    });
  }


  /* ===== 4. LOOK AT THE PHONE ===== */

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


  /* ===== 5. SPEED TESTS ===== */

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
    if (chosen || reason || testing) return;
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
  function savedChoice() {
    try { return localStorage.getItem(QUALITY_KEY); } catch (err) { return null; }
  }
  const asked = new URLSearchParams(window.location.search).get("effects");       // from the web address
  const pick = [asked === "full" ? "high" : asked, savedChoice()].find((one) => ["low", "mid", "high"].includes(one));
  initGearButton();
  chosen = Boolean(pick);
  setLevel(pick || "high");
  if (weakPhone()) reduceEffects(weakPhone());
})();