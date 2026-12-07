import { animate } from "./assets/vendor/motion-15.0.1.js";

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
const boundDialogs = new WeakSet();
const dialogTargets = new WeakMap();
let thread = null;
let flipSnapshot = null;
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

function isElement(value) {
  return Boolean(value && value.nodeType === 1);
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

function afterRender(event) {
  const detail = event.detail ?? {};
  const snapshot = flipSnapshot;
  flipSnapshot = null;
  stopThread();
  cancel(document.querySelector("#stay-results"));
  cancelDetached();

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
   Photo lift (native dialog opened by app.js)
------------------------------------------------------------------ */

function bindDialog(dialog) {
  if (!isElement(dialog) || boundDialogs.has(dialog)) return;
  boundDialogs.add(dialog);
  dialog.addEventListener("close", () => {
    const run = dialogTargets.get(dialog);
    dialogTargets.delete(dialog);
    if (run?.figure) cancel(run.figure);
    cancel(dialog);
  });
}

function animatePhotoOpen(event) {
  const detail = event.detail ?? {};
  const dialog = detail.dialog;
  const trigger = detail.trigger;
  if (!isElement(dialog) || !isElement(trigger)) return;
  bindDialog(dialog);

  // Native failure and reduced motion leave the dialog exactly as the browser
  // and app.js made it: visible, focused, and unmodified.
  if (reducedMotion.matches) return;

  const run = () => {
    if (!dialog.open || !dialog.isConnected) return false;
    const figure = dialog.querySelector(".photo-dialog-figure");
    if (!figure || !figure.isConnected) return false;
    const finalRect = figure.getBoundingClientRect();
    if (!onScreen(finalRect) || finalRect.width < 1 || finalRect.height < 1) return false;

    const image = trigger.matches?.("img") ? trigger : trigger.querySelector?.("img");
    const sourceRect = (image && image.isConnected ? image : trigger).getBoundingClientRect();
    if (!onScreen(sourceRect) || sourceRect.width < 1 || sourceRect.height < 1) return false;

    const finalCx = finalRect.left + finalRect.width / 2;
    const finalCy = finalRect.top + finalRect.height / 2;
    const sourceCx = sourceRect.left + sourceRect.width / 2;
    const sourceCy = sourceRect.top + sourceRect.height / 2;
    const dx = clamp(sourceCx - finalCx, -innerWidth * 0.7, innerWidth * 0.7);
    const dy = clamp(sourceCy - finalCy, -innerHeight * 0.7, innerHeight * 0.7);
    const scale = clamp(sourceRect.width / finalRect.width, 0.2, 1.25);

    // Animate the figure itself. The dialog only supports with a small paper
    // opacity settle; the native body, backdrop, method="dialog", and focus
    // return stay completely untouched.
    play(figure, {
      transform: [
        `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${scale.toFixed(3)})`,
        "translate(0px, 0px) scale(1)",
      ],
    }, { duration: 0.26 }, () => {
      if (dialogTargets.get(dialog)?.figure === figure) dialogTargets.delete(dialog);
    });
    dialogTargets.set(dialog, { figure });
    play(dialog, { opacity: [0.78, 1] }, { duration: 0.22 });
    return true;
  };

  if (run()) return;

  // The contract says the dialog is already open. This one delayed retry only
  // covers a renderer that dispatches the event in the same tick as showModal,
  // and never creates or opens a dialog itself.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      try {
        run();
      } catch (error) {
        report("photo-open", error);
      }
    });
  });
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
  document.addEventListener("trip:photo-open", safe("photo-open", animatePhotoOpen));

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
    for (const stop of [...active.values()]) stop();
  });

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
