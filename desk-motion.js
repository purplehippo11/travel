import { animate } from "./assets/vendor/motion-15.0.1.js";
import { initPhotoGallery } from "./photo-gallery.js";

const EASE = [0.16, 1, 0.3, 1];
const SVG_NS = "http://www.w3.org/2000/svg";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const coarsePointer = matchMedia("(pointer: coarse)");

// FLIP is deliberately small: it is paper shifting on a wall, not a page-wide
// cascade. These limits also keep a bad/stale data attribute from moving a row
// hundreds of pixels across the viewport.
const FLIP_MAX_CELLS = 24;
const FLIP_ENTER_MAX_CELLS = 6;
const FLIP_MAX_SHIFT = 160;
const FLIP_VIEWPORT_SKIP = 0.75;

const active = new Map();
const generations = new WeakMap();
const reported = new Set();
const inkStates = new Map();
const pendingInsight = new WeakSet();
const boundInsights = new WeakSet();
let thread = null;
let flipSnapshot = null;
let savePress = null;
let booted = false;
let attempts = 0;

function report(phase, error) {
  if (reported.has(phase)) return;
  reported.add(phase);
  if (typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn(`[desk-motion] ${phase}`, error);
  }
}

function safe(phase, callback) {
  return (event) => {
    try {
      callback(event);
    } catch (error) {
      // A malformed event from another script must never disable later desk
      // interactions. Log once per phase so a real bug is still visible.
      report(phase, error);
    }
  };
}

function cancel(element) {
  active.get(element)?.();
}

function play(element, keyframes, options = {}, onFinish) {
  if (!element || reducedMotion.matches) return false;
  cancel(element);
  const original = Object.fromEntries(Object.keys(keyframes).map((name) => [name, element.style[name]]));
  const generation = (generations.get(element) ?? 0) + 1;
  generations.set(element, generation);
  const animation = animate(element, keyframes, { ease: EASE, ...options });
  const finish = () => {
    if (active.get(element) !== stop) return;
    Object.assign(element.style, original);
    active.delete(element);
    requestAnimationFrame(() => {
      if (!active.has(element) && generations.get(element) === generation) Object.assign(element.style, original);
    });
    onFinish?.();
  };
  const stop = () => {
    animation.cancel();
    finish();
  };
  active.set(element, stop);
  animation.finished.then(finish, finish);
  return true;
}

function onScreen({ top, bottom, left, right, width, height }) {
  return width > 0 && height > 0 && bottom > 0 && top < innerHeight && right > 0 && left < innerWidth;
}

function cancelDetached() {
  for (const [element, stop] of active) {
    if (!element.isConnected) stop();
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function layoutOf(detail) {
  return detail?.layout ?? document.body?.dataset?.layout;
}

function isSearchRender(detail) {
  return typeof detail?.reason === "string" && detail.reason.toLowerCase() === "search";
}

function canAnimateRender(detail) {
  return layoutOf(detail) === "desk"
    && detail?.animate === true
    && !reducedMotion.matches
    && !isSearchRender(detail);
}

function stayIdFor(cell) {
  const row = cell.closest("tr");
  // row.dataset.stayId is the contract. The two DOM lookups are a defensive
  // fallback for an app version that has not added the attribute yet; they use
  // the same stable listing id that app.js already renders on its controls.
  return row?.dataset.stayId
    || cell.dataset.stayId
    || row?.querySelector("[data-save]")?.dataset.save
    || row?.querySelector("[data-stay-photo]")?.dataset.stayPhoto
    || "";
}

/* ------------------------------------------------------------------
   FLIP for filtering and sorting
------------------------------------------------------------------ */

function snapshotResults() {
  const results = document.querySelector("#stay-results");
  if (!results || !results.childElementCount) return null;

  const rects = new Map();
  const seen = new Set();
  for (const cell of results.querySelectorAll(".name-cell")) {
    const id = stayIdFor(cell);
    if (!id) continue;
    seen.add(id);
    const rect = cell.getBoundingClientRect();
    if (!onScreen(rect)) continue;
    rects.set(id, { top: rect.top, left: rect.left, width: rect.width, height: rect.height });
  }

  if (!rects.size && !seen.size) return null;
  return {
    rects,
    seen,
    scrollY,
    viewportWidth: innerWidth,
    viewportHeight: innerHeight,
  };
}

function beforeRender(event) {
  const detail = event.detail ?? {};
  flipSnapshot = null;
  if (!canAnimateRender(detail)) return;

  // Let any previous whole-results settle finish before measuring, otherwise
  // the old rect would include that transform.
  cancel(document.querySelector("#stay-results"));
  flipSnapshot = snapshotResults();
}

function markSettling(cell, state) {
  const had = cell.hasAttribute("data-settling");
  const previous = cell.getAttribute("data-settling");
  cell.dataset.settling = state;
  return () => {
    // Only the animation that owns the current marker may clear it. If a newer
    // settle has already claimed the cell, leave that newer marker alone.
    if (cell.dataset.settling !== state) return;
    if (had) cell.setAttribute("data-settling", previous);
    else cell.removeAttribute("data-settling");
  };
}

function animateMovedCell(cell, dy) {
  const restore = markSettling(cell, "flip");
  const bounded = clamp(dy, -FLIP_MAX_SHIFT, FLIP_MAX_SHIFT);
  const started = play(cell, {
    transform: [`translateY(${bounded.toFixed(2)}px)`, "translateY(0px)"],
    opacity: [0.94, 1],
  }, { duration: 0.21 }, restore);
  if (!started) restore();
}

function animateNewCell(cell) {
  const restore = markSettling(cell, "enter");
  const started = play(cell, {
    opacity: [0.82, 1],
    transform: ["translateY(4px)", "translateY(0px)"],
  }, { duration: 0.18 }, restore);
  if (!started) restore();
}

function applyFlip(snapshot) {
  const results = document.querySelector("#stay-results");
  if (!results || !results.childElementCount) return false;

  // The list is a vertical stack. If the document scrolled or the viewport
  // resized between the two events, old viewport rects are no longer a valid
  // starting point, so let the render be still.
  if (Math.abs(scrollY - snapshot.scrollY) > 4) return false;
  if (innerWidth !== snapshot.viewportWidth || innerHeight !== snapshot.viewportHeight) return false;

  const moved = [];
  const entered = [];
  for (const cell of results.querySelectorAll(".name-cell")) {
    const id = stayIdFor(cell);
    if (!id) continue;
    const rect = cell.getBoundingClientRect();
    if (!onScreen(rect)) continue;

    const previous = snapshot.rects.get(id);
    if (previous) {
      const dy = previous.top - rect.top;
      if (!Number.isFinite(dy) || Math.abs(dy) < 2) continue;
      if (Math.abs(dy) >= innerHeight * FLIP_VIEWPORT_SKIP) continue;
      moved.push({ cell, dy });
    } else if (!snapshot.seen.has(id)) {
      entered.push(cell);
    }
  }

  const limitedMoved = moved.slice(0, FLIP_MAX_CELLS);
  const limitedEntered = entered.slice(0, FLIP_ENTER_MAX_CELLS);
  for (const { cell, dy } of limitedMoved) animateMovedCell(cell, dy);
  for (const cell of limitedEntered) animateNewCell(cell);
  return limitedMoved.length > 0 || limitedEntered.length > 0;
}

function settleFallback() {
  const results = document.querySelector("#stay-results");
  if (!results || !results.childElementCount) return;
  play(results, {
    opacity: [0.7, 1],
    transform: ["translateY(6px)", "translateY(0px)"],
  }, { duration: 0.26 });
}

function animateResultsCount(detail) {
  const target = document.querySelector("#results-count");
  if (!target) return;

  // Text is already updated by app.js. Only flagged, non-search renders get
  // the small settle; cancelling first keeps typing/initial renders still.
  if (!canAnimateRender(detail)) {
    cancel(target);
    return;
  }

  play(target, {
    opacity: [0.5, 1],
    transform: ["translateY(-2px)", "translateY(0px)"],
  }, { duration: 0.18 });
}

function afterRender(event) {
  const detail = event.detail ?? {};
  const snapshot = flipSnapshot;
  flipSnapshot = null;
  stopThread();
  cancel(document.querySelector("#stay-results"));
  cancelDetached();
  cancelDetachedInk();
  animateResultsCount(detail);

  if (!canAnimateRender(detail)) return;
  if (document.activeElement === document.querySelector("#stay-search")) return;

  if (snapshot) {
    applyFlip(snapshot);
    return;
  }

  // Older/partial app renderers may omit trip:before-render. Keep the old
  // gentle results rise as a fallback only when there is no FLIP snapshot.
  settleFallback();
}

/* ------------------------------------------------------------------
   Red thread and tally pulse
------------------------------------------------------------------ */

function threadColour() {
  try {
    const styles = getComputedStyle(document.body);
    for (const name of ["--thread", "--thread-color", "--thread-colour", "--pin", "--pink"]) {
      const value = styles.getPropertyValue(name).trim();
      if (value) return value;
    }
  } catch {}
  return "#e8546f";
}

function stopThread() {
  const current = thread;
  if (!current) return;
  thread = null;
  current.cleanup();
}

function pulseTally(target) {
  if (!target || reducedMotion.matches) return;
  play(target, {
    transform: ["scale(1)", "scale(1.12)", "scale(1)"],
  }, { duration: 0.32, times: [0, 0.45, 1] });
}

function drawThread(button, target) {
  if (reducedMotion.matches || !button?.isConnected || !target?.isConnected) return;
  const from = button.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!onScreen(from) || !onScreen(to)) return;

  const startX = from.left + from.width / 2;
  const startY = from.top + from.height / 2;
  const endX = to.left + Math.min(3, to.width * 0.12);
  const endY = to.top + to.height / 2;
  const dx = endX - startX;
  const dy = endY - startY;
  if (![startX, startY, endX, endY, dx, dy].every(Number.isFinite)) return;
  if (Math.hypot(dx, dy) < 34) return;

  stopThread();

  const direction = dx === 0 ? 1 : Math.sign(dx);
  const reach = Math.min(148, Math.max(26, Math.abs(dx) * 0.34));
  const sag = Math.min(30, Math.max(7, Math.abs(dy) * 0.09 + 5));
  const c1x = startX + direction * reach;
  const c1y = startY + sag;
  const c2x = endX - direction * reach * 0.55;
  const c2y = endY + sag * 0.45;
  const pathData = `M ${startX} ${startY} C ${c1x} ${c1y} ${c2x} ${c2y} ${endX} ${endY}`;

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "shortlist-thread");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`);
  Object.assign(svg.style, {
    position: "fixed", inset: "0", width: "100%", height: "100%",
    pointerEvents: "none", overflow: "visible", zIndex: "9999",
  });

  const colour = threadColour();
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathData);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", colour);
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");

  const pins = [[startX, startY], [endX, endY]].map(([cx, cy]) => {
    const pin = document.createElementNS(SVG_NS, "circle");
    pin.setAttribute("cx", String(cx));
    pin.setAttribute("cy", String(cy));
    pin.setAttribute("r", "2.6");
    pin.setAttribute("fill", colour);
    pin.style.opacity = "0";
    pin.style.transformBox = "fill-box";
    pin.style.transformOrigin = "center";
    svg.append(pin);
    return pin;
  });
  svg.prepend(path);
  document.body.append(svg);

  const animations = [];
  let cleaned = false;
  const state = { svg };
  state.cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    for (const animation of animations) {
      try { animation.cancel(); } catch {}
    }
    svg.remove();
    if (thread === state) thread = null;
  };
  thread = state;

  const length = Math.max(path.getTotalLength(), 1);
  path.style.strokeDasharray = `${length}`;
  path.style.strokeDashoffset = `${length}`;

  animations.push(animate(path, { strokeDashoffset: [length, 0] }, { duration: 0.4, ease: EASE }));
  for (const pin of pins) {
    animations.push(animate(pin, { opacity: [0, 1], scale: [0.3, 1] }, {
      duration: 0.22, delay: 0.32, ease: EASE,
    }));
  }
  play(target, { transform: ["scale(1)", "scale(1.1)", "scale(1)"] }, {
    duration: 0.32, times: [0, 0.45, 1], delay: 0.34,
  });

  const fade = animate(svg, { opacity: [1, 0] }, { duration: 0.22, delay: 0.92, ease: "linear" });
  animations.push(fade);
  fade.finished.then(() => state.cleanup(), () => state.cleanup());
}

function onBookmark(event) {
  const { button, added } = event.detail ?? {};
  if (!added) {
    stopThread();
    return;
  }

  const tally = document.querySelector("#shortlist-count");
  if (coarsePointer.matches || innerWidth <= 640) {
    // On touch and narrow layouts the tally is nearby but a spatial line would
    // be visual noise. Keep the saved state and notice untouched; pulse only.
    stopThread();
    pulseTally(tally);
    return;
  }

  drawThread(button, tally);
}

/* ------------------------------------------------------------------
   Photo gallery
------------------------------------------------------------------ */

// The carousel owns its own thumbnails, decode state, keyboard/touch handling
// and lift. app.js still owns the native dialog open/close fallback, so the
// viewer keeps working even when this module is unavailable.

/* ------------------------------------------------------------------
   Save ink press
------------------------------------------------------------------ */

function readScale(element) {
  if (!element) return 1;
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === "none") return 1;
  try {
    const matrix = new DOMMatrixReadOnly(transform);
    return Math.hypot(matrix.a, matrix.b) || 1;
  } catch {
    const match = /matrix(?:3d)?\(([^)]+)\)/.exec(transform);
    if (!match) return 1;
    const values = match[1].split(",").map(Number);
    return Math.hypot(values[0], values[1]) || 1;
  }
}

function restoreInk(button, state) {
  if (!button || !state) return;
  if (state.originalTransform) button.style.transform = state.originalTransform;
  else button.style.removeProperty("transform");
}

function scheduleInkRestore(button, state) {
  restoreInk(button, state);
  requestAnimationFrame(() => {
    if (!button) return;
    if (inkStates.has(button) && inkStates.get(button) !== state) return;
    restoreInk(button, state);
  });
}

function stopInkState(button, state, { restore = true } = {}) {
  if (!state) return;
  if (state.animation) {
    const animation = state.animation;
    state.animation = null;
    try { animation.stop(); } catch {}
  }
  if (restore) scheduleInkRestore(button, state);
  if (button && inkStates.get(button) === state) inkStates.delete(button);
  if (savePress === state) savePress = null;
}

function cancelDetachedInk() {
  for (const [button, state] of inkStates) {
    if (!button.isConnected) stopInkState(button, state);
  }
}

function cancelAllInk() {
  for (const [button, state] of [...inkStates]) stopInkState(button, state);
  savePress = null;
}

function startInkPress(button, pointerId) {
  if (!button || !button.isConnected || reducedMotion.matches) return;

  const previous = inkStates.get(button);
  const originalTransform = previous?.originalTransform ?? button.style.transform;
  if (previous?.animation) {
    const animation = previous.animation;
    previous.animation = null;
    try { animation.stop(); } catch {}
  }

  const start = readScale(button);
  const state = {
    button,
    pointerId,
    originalTransform,
    animation: null,
    phase: "down",
  };

  try {
    state.animation = animate(button, {
      scale: [start, 0.98],
    }, { duration: 0.09, ease: EASE });
  } catch {
    button.style.transform = originalTransform;
    return;
  }

  inkStates.set(button, state);
  savePress = state;

  state.animation.finished.then(() => {
    if (inkStates.get(button) !== state || state.phase !== "down") return;
    state.animation = null;
    if (!button.isConnected) {
      stopInkState(button, state);
      return;
    }
    button.style.transform = "scale(0.98)";
  }, () => {
    if (inkStates.get(button) === state && state.phase === "down" && !button.isConnected) {
      stopInkState(button, state);
    }
  });
}

function releaseInkPress(state) {
  if (!state) return;
  if (savePress === state) savePress = null;

  const button = state.button;
  if (state.animation) {
    const animation = state.animation;
    state.animation = null;
    try { animation.stop(); } catch {}
  }

  if (!button?.isConnected) {
    scheduleInkRestore(button, state);
    if (button && inkStates.get(button) === state) inkStates.delete(button);
    return;
  }

  const current = readScale(button);
  if (reducedMotion.matches || current >= 0.999) {
    scheduleInkRestore(button, state);
    inkStates.delete(button);
    return;
  }

  let animation = null;
  try {
    animation = animate(button, {
      scale: [current, 1],
    }, {
      type: "spring",
      visualDuration: 0.22,
      bounce: 0.15,
    });
  } catch {
    try {
      animation = animate(button, {
        scale: [current, 1],
      }, { duration: 0.14, ease: EASE });
    } catch {
      scheduleInkRestore(button, state);
      inkStates.delete(button);
      return;
    }
  }

  state.phase = "release";
  state.animation = animation;
  inkStates.set(button, state);

  const finish = () => {
    if (inkStates.get(button) !== state) return;
    state.animation = null;
    inkStates.delete(button);
    scheduleInkRestore(button, state);
  };
  animation.finished.then(finish, finish);
}

function onSavePointerDown(event) {
  if (event.isPrimary === false) return;
  if (event.button !== 0) return;

  const pointerType = event.pointerType;
  if (pointerType && pointerType !== "mouse" && pointerType !== "pen" && pointerType !== "touch") return;

  const button = event.target.closest?.("button[data-save]");
  if (!button || !button.isConnected) return;

  if (savePress && savePress.button !== button) releaseInkPress(savePress);
  startInkPress(button, event.pointerId);
}

function onSavePointerEnd(event) {
  const state = savePress;
  if (!state) return;
  if (event.pointerId != null && state.pointerId != null && event.pointerId !== state.pointerId) return;
  releaseInkPress(state);
}

function onSaveActivationClick(event) {
  if (event.detail !== 0) return;
  const button = event.target.closest?.("button[data-save]");
  if (!button) return;
  const state = inkStates.get(button);
  if (state) releaseInkPress(state);
  else button.style.removeProperty("transform");
}

/* ------------------------------------------------------------------
   Unfold notes
------------------------------------------------------------------ */

function bindInsight(details) {
  if (!details || boundInsights.has(details)) return;
  boundInsights.add(details);
  details.addEventListener("toggle", safe("insight-toggle", onInsightToggle));
}

function unfoldInsight(details) {
  const body = details?.querySelector(":scope > .stay-insight-body")
    || details?.querySelector(".stay-insight-body");
  if (!body) return;
  if (!details.open || reducedMotion.matches) {
    cancel(body);
    return;
  }

  play(body, {
    clipPath: ["inset(0 0 55% 0)", "inset(0 0 0% 0)"],
    transform: ["translateY(-4px)", "translateY(0px)"],
    opacity: [0.72, 1],
  }, { duration: 0.2, ease: EASE });
}

function onInsightClick(event) {
  if (event.defaultPrevented) return;
  const target = event.target instanceof Element ? event.target : null;
  const summary = target?.closest("summary");
  if (!summary) return;

  const details = summary.parentElement;
  if (!details || details.tagName !== "DETAILS" || !details.classList.contains("stay-insight")) return;
  if (details.querySelector(":scope > summary") !== summary) return;
  if (target.closest("a, button, input, select, textarea")) return;

  bindInsight(details);
  pendingInsight.add(details);

  // Native details toggling is synchronous in current browsers. The rAF check
  // is a fallback for engines that defer it; it never prevents the click.
  requestAnimationFrame(() => {
    if (!pendingInsight.has(details)) return;
    pendingInsight.delete(details);
    if (!details.isConnected) return;
    unfoldInsight(details);
  });
}

function onInsightToggle(event) {
  const details = event.currentTarget;
  if (!details || !details.classList.contains("stay-insight")) return;
  if (!pendingInsight.has(details)) {
    // A programmatic close still gets the instant treatment; a programmatic
    // open deliberately stays still.
    if (!details.open) {
      const body = details.querySelector(":scope > .stay-insight-body")
        || details.querySelector(".stay-insight-body");
      if (body) cancel(body);
    }
    return;
  }
  pendingInsight.delete(details);
  unfoldInsight(details);
}

/* ------------------------------------------------------------------
   Filter continuity and sharing feedback
------------------------------------------------------------------ */

function onFilterToggle(event) {
  const body = event.detail?.body;
  if (!body) return;
  cancel(body);
  if (!event.detail?.open || reducedMotion.matches) return;
  // The disclosure remains in normal flow so the result stays connected to the
  // action. Reveal enough of its paper edge to explain its new footprint.
  play(body, {
    clipPath: ["inset(0 0 18% 0)", "inset(0 0 0% 0)"],
    transform: ["translateY(-4px)", "translateY(0px)"],
    opacity: [0.72, 1],
  }, { duration: 0.18, ease: EASE });
}

function onShareFeedback(event) {
  const notice = event.detail?.target;
  if (!notice || reducedMotion.matches) return;
  play(notice, {
    opacity: [0.5, 1],
    transform: ["translateY(2px)", "translateY(0px)"],
  }, { duration: 0.14, ease: EASE });
}

/* ------------------------------------------------------------------
   Boot
------------------------------------------------------------------ */

function init() {
  const staysSection = document.querySelector("[data-stays]");
  const results = document.querySelector("#stay-results");
  const search = document.querySelector("#stay-search");
  const outside = document.querySelector("#outside-europe");
  const outsideResults = document.querySelector("#outside-results");
  const share = document.querySelector("#share-panel");
  if (!staysSection || !results) return false;

  const shareBounds = share?.getBoundingClientRect();
  if (share && shareBounds && onScreen(shareBounds)) {
    play(share, {
      opacity: [0, 1],
      transform: ["translate(7px, -7px)", "translate(0px, 0px)"],
    }, { duration: 0.42, delay: 0.1 });
  }

  document.addEventListener("trip:before-render", safe("before-render", beforeRender));
  document.addEventListener("trip:render", safe("render", afterRender));
  document.addEventListener("trip:bookmark", safe("bookmark", onBookmark));
  document.addEventListener("trip:filter-toggle", safe("filter-toggle", onFilterToggle));
  document.addEventListener("trip:share-feedback", safe("share-feedback", onShareFeedback));

  staysSection.addEventListener("pointerdown", safe("save-press", onSavePointerDown));
  staysSection.addEventListener("click", safe("save-release", onSaveActivationClick));
  staysSection.addEventListener("click", safe("insight-click", onInsightClick));
  window.addEventListener("pointerup", safe("save-release", onSavePointerEnd));
  window.addEventListener("pointercancel", safe("save-release", onSavePointerEnd));
  window.addEventListener("blur", safe("save-release", () => {
    if (savePress) releaseInkPress(savePress);
  }));

  if (outside && outsideResults) {
    outside.addEventListener("toggle", safe("outside", (event) => {
      if (!outside.open) {
        cancel(outsideResults);
        return;
      }
      if (!event.isTrusted || reducedMotion.matches || !outsideResults.childElementCount) return;
      play(outsideResults, {
        opacity: [0.86, 1],
        transform: ["translateY(-5px)", "translateY(0px)"],
      }, { duration: 0.24 });
    }));
  }

  document.addEventListener("focusin", (event) => {
    if (event.target === search) cancel(results);
    stopThread();
  });

  for (const type of ["scroll", "resize", "hashchange"]) {
    window.addEventListener(type, () => {
      stopThread();
      if (type !== "scroll") cancel(results);
    }, { passive: true, capture: type === "scroll" });
  }

  reducedMotion.addEventListener?.("change", () => {
    flipSnapshot = null;
    if (!reducedMotion.matches) return;
    stopThread();
    cancelAllInk();
    for (const stop of [...active.values()]) stop();
  });

  try {
    initPhotoGallery();
  } catch (error) {
    // The native dialog is still opened, painted, locked and focus-returned by
    // app.js; only the carousel enhancements are lost.
    report("photo-gallery", error);
  }

  return true;
}

function boot() {
  if (booted) return;
  if (!document.body) {
    if (attempts++ < 180) requestAnimationFrame(boot);
    return;
  }
  if (document.body.dataset.layout !== "desk") {
    booted = true;
    return;
  }

  let ready = false;
  try {
    ready = init();
  } catch (error) {
    report("init", error);
  }
  if (!ready) {
    if (attempts++ < 180) requestAnimationFrame(boot);
    return;
  }
  booted = true;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
  window.addEventListener("load", boot, { once: true });
  document.addEventListener("trip:render", boot, { once: true });
} else {
  boot();
}
