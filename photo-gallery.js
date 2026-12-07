import { animate } from "./assets/vendor/motion-15.0.1.js";

const EASE = [0.16, 1, 0.3, 1];
const MAX_DECODED = 6;
const reducedMotion = typeof matchMedia === "function"
  ? matchMedia("(prefers-reduced-motion: reduce)")
  : { matches: false, addEventListener() {} };

const reported = new Set();
let bound = false;
let dialog = null;
let image = null;
let caption = null;
let place = null;
let count = null;
let status = null;
let sourceLink = null;
let stage = null;
let print = null;
let track = null;
let thumbsWrap = null;
let marker = null;
let prevButton = null;
let nextButton = null;

let slides = [];
let currentIndex = -1;
let pendingIndex = null;
let requestToken = 0;
let generation = 0;
let thumbsSignature = "";
let thumbs = [];

let slideAnimation = null;
let printAnimation = null;
let markerAnimation = null;
let pointerStart = null;

const inFlight = new Map();
const decoded = new Map();

function report(phase, error) {
  if (reported.has(phase)) return;
  reported.add(phase);
  if (typeof console !== "undefined" && typeof console.warn === "function") {
    console.warn(`[photo-gallery] ${phase}`, error);
  }
}

function guard(phase, callback) {
  return (event) => {
    try {
      callback(event);
    } catch (error) {
      report(phase, error);
    }
  };
}

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function readTranslateX(element) {
  if (!element) return 0;
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === "none") return 0;
  try {
    return new DOMMatrixReadOnly(transform).m41 || 0;
  } catch {
    const match = /matrix\(([^)]+)\)/.exec(transform);
    return match ? Number(match[1].split(",")[4]) || 0 : 0;
  }
}

function readOpacity(element) {
  if (!element) return 1;
  const value = Number.parseFloat(getComputedStyle(element).opacity);
  return Number.isFinite(value) ? value : 1;
}

function recordSizes(record, width) {
  return typeof record?.sizes === "string" && record.sizes.trim()
    ? record.sizes.trim()
    : "(max-width: 640px) 75vw, 50rem";
}

function firstSrcSetUrl(record) {
  const srcSet = record?.srcSet || record?.srcset;
  if (typeof srcSet === "string" && srcSet.trim()) {
    const first = srcSet.split(",")[0].trim().split(/\s+/)[0];
    if (first) return first;
  }
  return record?.src || "";
}

function waitForImage(probe) {
  return new Promise((resolve, reject) => {
    if (probe.complete) {
      if (probe.naturalWidth > 0) resolve(probe);
      else reject(new Error("Image failed to load"));
      return;
    }

    const cleanup = () => {
      probe.removeEventListener("load", onLoad);
      probe.removeEventListener("error", onError);
    };
    const onLoad = () => {
      cleanup();
      if (probe.naturalWidth > 0) resolve(probe);
      else reject(new Error("Image decoded without pixels"));
    };
    const onError = () => {
      cleanup();
      reject(new Error("Image failed to load"));
    };
    probe.addEventListener("load", onLoad);
    probe.addEventListener("error", onError);
  });
}

function decodeProbe(probe) {
  const loaded = () => waitForImage(probe);
  if (typeof probe.decode !== "function") return loaded();

  return probe.decode()
    .then(() => {
      if (!probe.naturalWidth) throw new Error("Image has no intrinsic size");
      return probe;
    })
    .catch(() => loaded().then(() => {
      // Some browsers reject decode() before layout or for a cached frame.
      // A successful load plus one more real decode is the robust path.
      if (typeof probe.decode !== "function") return probe;
      return probe.decode().catch(() => {
        if (!probe.naturalWidth) throw new Error("Image failed to decode");
        return probe;
      });
    }));
}

function makeProbe(record, width) {
  const probe = new Image();
  probe.decoding = "async";
  probe.sizes = recordSizes(record, width);
  const srcSet = record?.srcSet || record?.srcset;
  if (typeof srcSet === "string" && srcSet.trim()) probe.srcset = srcSet.trim();
  probe.src = record?.src || "";
  return probe;
}

function activeSlideId() {
  return slides[currentIndex]?.id;
}

function rememberDecoded(id, probe) {
  decoded.delete(id);
  decoded.set(id, probe);
  while (decoded.size > MAX_DECODED) {
    let removed = false;
    for (const key of decoded.keys()) {
      if (key === activeSlideId()) continue;
      decoded.delete(key);
      removed = true;
      break;
    }
    if (!removed) break;
  }
}

function loadSlide(slide) {
  const record = slide?.record;
  const id = slide?.id;
  if (!id || !record || typeof record.src !== "string" || !record.src) {
    return Promise.reject(new Error("Slide has no image source"));
  }

  if (decoded.has(id)) {
    const cached = decoded.get(id);
    rememberDecoded(id, cached);
    return Promise.resolve(cached);
  }
  if (inFlight.has(id)) return inFlight.get(id);

  const width = positive(record.width) || 640;
  const probe = makeProbe(record, width);
  const promise = decodeProbe(probe)
    .then((ready) => {
      rememberDecoded(id, ready);
      inFlight.delete(id);
      return ready;
    }, (error) => {
      inFlight.delete(id);
      throw error;
    });
  inFlight.set(id, promise);
  return promise;
}

function preload(index) {
  if (!Number.isInteger(index) || index < 0 || index >= slides.length) return;
  if (index === currentIndex || index === pendingIndex) return;
  const slide = slides[index];
  if (!slide) return;
  if (decoded.has(slide.id)) {
    rememberDecoded(slide.id, decoded.get(slide.id));
    return;
  }
  loadSlide(slide).catch(() => {});
}

function preloadNeighbours(index) {
  preload(index - 1);
  preload(index + 1);
}

function buildThumbs() {
  if (!track || !thumbsWrap) return;
  const signature = slides.map((slide) => `${slide.id}:${slide.record?.src || ""}`).join("|");
  if (signature === thumbsSignature && thumbs.length) return;

  for (const button of track.querySelectorAll(".photo-thumb-button")) button.remove();
  thumbs = [];
  thumbsSignature = signature;

  slides.forEach((slide, index) => {
    const stay = slide.stay || {};
    const record = slide.record || {};
    const button = document.createElement("button");
    button.type = "button";
    button.className = "photo-thumb-button";
    button.dataset.photoIndex = String(index);
    button.tabIndex = -1;
    button.setAttribute("aria-label", `Photo ${index + 1} of ${slides.length}: ${stay.title || "listing photo"}`);
    button.setAttribute("aria-controls", "stay-photo-image");

    const thumb = document.createElement("img");
    thumb.alt = "";
    thumb.loading = "lazy";
    thumb.decoding = "async";
    const width = positive(record.width);
    const height = positive(record.height);
    if (width) thumb.width = width;
    if (height) thumb.height = height;
    thumb.src = firstSrcSetUrl(record);
    button.append(thumb);
    track.append(button);
    thumbs.push(button);
  });

  if (marker && marker.parentElement !== track) track.append(marker);
  else if (marker) track.append(marker);
}

function updateThumbSelection(index) {
  thumbs.forEach((button, buttonIndex) => {
    const selected = buttonIndex === index;
    button.tabIndex = selected ? 0 : -1;
    if (selected) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
}

function updateNavState(index) {
  if (prevButton) {
    const atStart = index <= 0;
    prevButton.setAttribute("aria-disabled", String(atStart));
    prevButton.setAttribute("aria-label", atStart
      ? "Previous photo"
      : `Previous photo, ${index} of ${slides.length}, for ${slides[index]?.stay?.title || "this stay"}`);
  }
  if (nextButton) {
    const atEnd = index >= slides.length - 1;
    nextButton.setAttribute("aria-disabled", String(atEnd));
    nextButton.setAttribute("aria-label", atEnd
      ? "Next photo"
      : `Next photo, ${index + 2} of ${slides.length}, for ${slides[index]?.stay?.title || "this stay"}`);
  }
}

function centerThumb(index, instant) {
  if (!track || !thumbs[index]) return;
  if (!track.clientWidth || !thumbs[index].offsetWidth) return;
  const thumb = thumbs[index];
  const left = thumb.offsetLeft - Math.max(0, (track.clientWidth - thumb.offsetWidth) / 2);
  try {
    track.scrollTo({
      left,
      behavior: instant || reducedMotion.matches ? "instant" : "smooth",
    });
  } catch {
    track.scrollLeft = left;
  }
}

function stopMarkerAnimation() {
  if (!markerAnimation) return;
  const animation = markerAnimation;
  markerAnimation = null;
  try { animation.stop(); } catch {}
}

function readMarker() {
  if (!marker) return { x: 0, width: 1 };
  const transform = getComputedStyle(marker).transform;
  if (!transform || transform === "none") return { x: 0, width: 1 };
  try {
    const matrix = new DOMMatrixReadOnly(transform);
    return { x: matrix.m41 || 0, width: matrix.m11 || 1 };
  } catch {
    return { x: 0, width: 1 };
  }
}

function setMarker(x, width) {
  if (!marker) return;
  marker.style.width = "1px";
  marker.style.transform = `translateX(${x}px) scaleX(${width})`;
}

// The marker is a 1 px element scaled to the active thumbnail's width. With
// the default centre origin, scaleX also shifts its visual left edge by half a
// thumbnail. Pin the origin to the marker's own left edge so translateX is the
// visible left edge; border-box keeps that origin on the element itself.
function prepareMarkerBox() {
  if (!marker) return;
  marker.style.width = "1px";
  marker.style.transformOrigin = "left center";
  marker.style.transformBox = "border-box";
}

function placeMarker(index, { instant = false } = {}) {
  if (!marker || !track || !thumbs[index] || !dialog?.open) return;
  prepareMarkerBox();
  const thumb = thumbs[index];
  if (!track.clientWidth || !thumb.offsetWidth || getComputedStyle(track).display === "none") return;

  const targetX = thumb.offsetLeft;
  const targetWidth = thumb.offsetWidth;
  if (markerAnimation) stopMarkerAnimation();
  const from = readMarker();

  if (instant || reducedMotion.matches || typeof animate !== "function") {
    setMarker(targetX, targetWidth);
    return;
  }

  try {
    const animation = animate(marker, {
      x: [from.x, targetX],
      scaleX: [Math.max(0.001, from.width), targetWidth],
    }, {
      type: "spring",
      visualDuration: 0.3,
      bounce: 0,
    });
    markerAnimation = animation;
    animation.finished.then(() => {
      if (markerAnimation !== animation) return;
      markerAnimation = null;
      setMarker(targetX, targetWidth);
    }, () => {
      if (markerAnimation === animation) markerAnimation = null;
    });
  } catch {
    setMarker(targetX, targetWidth);
  }
}

function applySelection(index, { instantMarker = false } = {}) {
  updateThumbSelection(index);
  updateNavState(index);
  placeMarker(index, { instant: instantMarker });
  centerThumb(index, instantMarker);
}

function takeSlideMoment() {
  if (!slideAnimation) return { x: 0, opacity: 1, wasAnimating: false };
  const animation = slideAnimation;
  slideAnimation = null;
  try { animation.stop(); } catch {}
  const slide = dialog?.querySelector(".photo-slide");
  return {
    x: readTranslateX(slide),
    opacity: readOpacity(slide),
    wasAnimating: true,
  };
}

function clearSlideStyles() {
  const slide = dialog?.querySelector(".photo-slide");
  if (!slide) return;
  slide.style.removeProperty("transform");
  slide.style.removeProperty("opacity");
}

function startSlideAnimation(moment, { adjacent, direction }) {
  const slide = dialog?.querySelector(".photo-slide");
  if (!slide) return;
  if (reducedMotion.matches) {
    clearSlideStyles();
    return;
  }

  if (!adjacent) slide.style.removeProperty("transform");
  const startX = adjacent
    ? (moment.wasAnimating ? moment.x : direction * 14)
    : 0;
  const startOpacity = adjacent
    ? (moment.wasAnimating ? moment.opacity : 0.55)
    : (moment.wasAnimating ? moment.opacity : 0.82);

  try {
    const animation = animate(slide, adjacent
      ? { x: [startX, 0], opacity: [startOpacity, 1] }
      : { opacity: [startOpacity, 1] }, {
      duration: adjacent ? 0.22 : 0.18,
      ease: EASE,
    });
    slideAnimation = animation;
    animation.finished.then(() => {
      if (slideAnimation !== animation) return;
      slideAnimation = null;
      clearSlideStyles();
    }, () => {
      if (slideAnimation === animation) {
        slideAnimation = null;
        clearSlideStyles();
      }
    });
  } catch {
    clearSlideStyles();
  }
}

function paintSlide(slide, index, probe, options) {
  if (!dialog?.open || !image) return;
  const record = slide.record || {};
  const stay = slide.stay || {};
  const previousIndex = Number.isInteger(options.previousIndex) ? options.previousIndex : -1;
  const moment = takeSlideMoment();

  const width = positive(record.width) || positive(probe?.naturalWidth) || 640;
  const height = positive(record.height) || positive(probe?.naturalHeight) || Math.round(width * 0.75);
  const ratio = width / height;
  const alt = typeof record.alt === "string" && record.alt.trim() ? record.alt : (stay.title || "Listing photo");

  // The browser gets sizes before srcset and src so the true record file is
  // chosen. The print wrapper, not the image, carries the intrinsic width.
  image.sizes = recordSizes(record, width);
  const srcSet = record.srcSet || record.srcset;
  if (typeof srcSet === "string" && srcSet.trim()) image.srcset = srcSet.trim();
  else image.removeAttribute("srcset");
  image.src = record.src;
  image.alt = alt;
  image.width = width;
  image.height = height;
  image.style.removeProperty("width");
  image.style.removeProperty("max-width");
  image.style.removeProperty("height");

  if (print) {
    print.style.setProperty("--photo-w", `${width}px`);
    print.style.setProperty("--photo-ar", String(ratio));
  }

  if (caption) caption.textContent = stay.title || "";
  if (place) place.textContent = [stay.place, stay.country].filter(Boolean).join(", ");
  if (count) count.textContent = `${index + 1} of ${slides.length}`;
  if (sourceLink) {
    sourceLink.href = slide.sourceUrl || stay.url || `https://www.worldpackers.com/positions/${slide.id}`;
    sourceLink.textContent = "Source & current terms";
    sourceLink.title = `Open the Worldpackers listing for ${stay.title || "this stay"}`;
  }
  if (stage) stage.setAttribute("aria-label", `Photo ${index + 1} of ${slides.length}: ${alt}`);
  if (status) status.textContent = `Photo ${index + 1} of ${slides.length}`;
  dialog.dataset.photoIndex = String(index);
  dialog.dataset.stayId = stay.id;

  currentIndex = index;
  applySelection(index, { instantMarker: options.initial === true });

  if (options.animate === true && previousIndex >= 0) {
    startSlideAnimation(moment, {
      adjacent: Math.abs(index - previousIndex) === 1,
      direction: index > previousIndex ? 1 : -1,
    });
  } else {
    clearSlideStyles();
  }

  preloadNeighbours(index);
}

function goTo(next, { instant = false, initial = false } = {}) {
  if (!dialog?.open || !slides.length) return false;
  if (!Number.isInteger(next) || next < 0 || next >= slides.length) return false;

  if (next === currentIndex) {
    if (pendingIndex !== null) {
      requestToken++;
      pendingIndex = null;
      stage?.removeAttribute("aria-busy");
    }
    return false;
  }
  if (next === pendingIndex) return false;

  const previousIndex = currentIndex;
  const token = ++requestToken;
  const requestGeneration = generation;
  pendingIndex = next;
  stage?.setAttribute("aria-busy", "true");

  loadSlide(slides[next]).then((probe) => {
    if (token !== requestToken || requestGeneration !== generation || !dialog?.open) return;
    pendingIndex = null;
    stage?.removeAttribute("aria-busy");
    paintSlide(slides[next], next, probe, {
      previousIndex,
      animate: !instant && previousIndex >= 0,
      initial,
    });
  }, (error) => {
    if (token !== requestToken || requestGeneration !== generation) return;
    pendingIndex = null;
    stage?.removeAttribute("aria-busy");
    if (status) status.textContent = `Photo ${next + 1} of ${slides.length} could not load. The current photo is still shown.`;
    report("photo-load", error);
  });
  return true;
}

function stopPrintAnimation() {
  if (!printAnimation) {
    print?.style.removeProperty("transform");
    return;
  }
  const animation = printAnimation;
  printAnimation = null;
  try { animation.stop(); } catch {}
  print?.style.removeProperty("transform");
}

function animatePrintOpen(trigger) {
  if (!print || !dialog?.open || reducedMotion.matches || typeof animate !== "function") return;
  stopPrintAnimation();

  const finalRect = print.getBoundingClientRect();
  if (finalRect.width < 1 || finalRect.height < 1) return;

  const triggerImage = trigger?.matches?.("img") ? trigger : trigger?.querySelector?.("img");
  const source = triggerImage?.isConnected ? triggerImage : trigger;
  if (!source || !source.isConnected) return;
  const sourceRect = source.getBoundingClientRect();
  if (sourceRect.width < 1 || sourceRect.height < 1) return;

  const finalCx = finalRect.left + finalRect.width / 2;
  const finalCy = finalRect.top + finalRect.height / 2;
  const sourceCx = sourceRect.left + sourceRect.width / 2;
  const sourceCy = sourceRect.top + sourceRect.height / 2;
  const dx = clamp(sourceCx - finalCx, -innerWidth * 0.7, innerWidth * 0.7);
  const dy = clamp(sourceCy - finalCy, -innerHeight * 0.7, innerHeight * 0.7);
  const scale = clamp(sourceRect.width / finalRect.width, 0.2, 1.25);

  try {
    const animation = animate(print, {
      x: [dx, 0],
      y: [dy, 0],
      scale: [scale, 1],
    }, { duration: 0.26, ease: EASE });
    printAnimation = animation;
    animation.finished.then(() => {
      if (printAnimation !== animation) return;
      printAnimation = null;
      print.style.removeProperty("transform");
    }, () => {
      if (printAnimation === animation) {
        printAnimation = null;
        print.style.removeProperty("transform");
      }
    });
  } catch {
    print.style.removeProperty("transform");
  }
}

function fallbackSlides(detail) {
  const src = image?.currentSrc || image?.src || "";
  if (!src) return [];
  const trigger = detail?.trigger;
  const title = caption?.textContent?.trim() || "Listing photo";
  const stay = {
    id: trigger?.dataset?.stayPhoto || "current-photo",
    title,
    place: place?.textContent?.trim() || "",
    country: "",
    url: sourceLink?.href || "",
  };
  const width = positive(image.width) || positive(image.naturalWidth) || 640;
  const height = positive(image.height) || positive(image.naturalHeight) || 480;
  return [{
    id: stay.id,
    stay,
    record: {
      src,
      srcSet: image.getAttribute("srcset") || "",
      width,
      height,
      alt: image.alt || title,
    },
    sourceUrl: sourceLink?.href || stay.url,
  }];
}

function normalizeSlides(input) {
  if (!Array.isArray(input)) return [];
  return input.filter((slide) => slide
    && slide.stay
    && slide.record
    && typeof slide.record.src === "string"
    && slide.record.src);
}

function onPhotoOpen(event) {
  const detail = event.detail || {};
  if (detail.dialog && detail.dialog !== dialog) return;
  if (!dialog?.open) return;

  const supplied = normalizeSlides(detail.slides);
  slides = supplied.length ? supplied : fallbackSlides(detail);
  if (!slides.length) return;

  // A cover click always opens that stay from its first photo. Invalidate any
  // pending decode or animation from another album, even when its index matched.
  generation++;
  requestToken++;
  pendingIndex = null;
  currentIndex = -1;
  pointerStart = null;
  takeSlideMoment();
  clearSlideStyles();
  stopPrintAnimation();
  stopMarkerAnimation();

  let index = Number(detail.index);
  if (!Number.isInteger(index) || index < 0 || index >= slides.length) {
    const stayId = detail.trigger?.dataset?.stayPhoto;
    index = stayId ? slides.findIndex((slide) => slide.id === stayId) : -1;
    if (index < 0) index = 0;
  }

  buildThumbs();

  if (index === currentIndex) {
    applySelection(index, { instantMarker: true });
  } else {
    goTo(index, { instant: true, initial: true });
  }

  try {
    caption?.focus({ preventScroll: true });
  } catch {
    caption?.focus();
  }

  requestAnimationFrame(() => {
    if (!dialog?.open) return;
    placeMarker(currentIndex, { instant: true });
    animatePrintOpen(detail.trigger);
  });
}

function onPrevNextClick(event) {
  const button = event.target.closest?.(".photo-nav");
  if (!button) return;
  if (button.getAttribute("aria-disabled") === "true") {
    event.preventDefault();
    return;
  }
  const base = pendingIndex ?? currentIndex;
  goTo(base + (button.hasAttribute("data-photo-next") ? 1 : -1));
}

function onThumbClick(event) {
  const button = event.target.closest?.(".photo-thumb-button");
  if (!button) return;
  const index = Number(button.dataset.photoIndex);
  if (!Number.isInteger(index)) return;
  button.focus({ preventScroll: true });
  goTo(index);
}

function onThumbIntent(event) {
  const button = event.target.closest?.(".photo-thumb-button");
  if (!button) return;
  const index = Number(button.dataset.photoIndex);
  if (!Number.isInteger(index)) return;
  preload(index);
}

function isTypingTarget(target) {
  return target instanceof Element && (
    target.isContentEditable
    || Boolean(target.closest("input, select, textarea, [contenteditable], [contenteditable='true']"))
  );
}

function onKeyDown(event) {
  if (event.defaultPrevented) return;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (isTypingTarget(event.target)) return;

  const key = event.key;
  if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Home" && key !== "End") return;

  const target = event.target instanceof Element ? event.target : null;
  const thumbButton = target?.closest?.(".photo-thumb-button") || null;
  const inThumbs = Boolean(thumbButton);

  let next;
  if (key === "Home") next = 0;
  else if (key === "End") next = slides.length - 1;
  else if (inThumbs) {
    const index = thumbs.indexOf(thumbButton);
    next = (index < 0 ? currentIndex : index) + (key === "ArrowRight" ? 1 : -1);
  } else {
    next = (pendingIndex ?? currentIndex) + (key === "ArrowRight" ? 1 : -1);
  }

  if (next < 0 || next >= slides.length) {
    event.preventDefault();
    return;
  }

  event.preventDefault();
  if (next === currentIndex) {
    if (inThumbs) thumbs[next]?.focus({ preventScroll: true });
    return;
  }
  goTo(next);
  if (inThumbs) thumbs[next]?.focus({ preventScroll: true });
}

function onPointerDown(event) {
  if (!event.isPrimary || (event.pointerType !== "touch" && event.pointerType !== "pen")) return;
  if (event.button !== 0) return;
  const target = event.target instanceof Element ? event.target : null;
  if (!target || !stage?.contains(target)) return;
  if (target.closest("button, a, input, select, textarea, label, [role='button']")) return;
  pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
}

function onPointerUp(event) {
  if (!pointerStart || event.pointerId !== pointerStart.id) return;
  const start = pointerStart;
  pointerStart = null;
  if (event.pointerType !== "touch" && event.pointerType !== "pen") return;

  const dx = event.clientX - start.x;
  const dy = event.clientY - start.y;
  const horizontal = Math.abs(dx) >= 36
    && Math.abs(dx) > Math.abs(dy) * 1.25
    && Math.abs(dy) < 60;
  if (!horizontal) return;
  const base = pendingIndex ?? currentIndex;
  goTo(base + (dx < 0 ? 1 : -1));
}

function onPointerCancel(event) {
  if (!pointerStart || event.pointerId !== pointerStart.id) return;
  pointerStart = null;
}

function onClose() {
  generation++;
  requestToken++;
  pendingIndex = null;
  pointerStart = null;
  stage?.removeAttribute("aria-busy");
  takeSlideMoment();
  clearSlideStyles();
  stopPrintAnimation();
  stopMarkerAnimation();
}

function onReducedChange() {
  if (!reducedMotion.matches) return;
  takeSlideMoment();
  clearSlideStyles();
  stopPrintAnimation();
  stopMarkerAnimation();
  if (dialog?.open) placeMarker(currentIndex, { instant: true });
}

export function initPhotoGallery() {
  if (bound) return true;
  dialog = document.querySelector("#stay-photo-dialog");
  image = document.querySelector("#stay-photo-image");
  caption = document.querySelector("#stay-photo-caption");
  place = document.querySelector("#stay-photo-place");
  count = document.querySelector("#stay-photo-count");
  status = document.querySelector("#stay-photo-status");
  sourceLink = document.querySelector("#stay-photo-source");
  stage = dialog?.querySelector(".photo-stage") || null;
  print = dialog?.querySelector(".photo-print") || null;
  thumbsWrap = dialog?.querySelector("#stay-photo-thumbs") || null;
  track = dialog?.querySelector(".photo-thumbs-track") || null;
  marker = dialog?.querySelector(".photo-thumb-marker") || null;
  prevButton = dialog?.querySelector("[data-photo-prev]") || null;
  nextButton = dialog?.querySelector("[data-photo-next]") || null;

  if (!dialog || !image || !caption || !stage || !print || !track || !thumbsWrap) return false;

  bound = true;
  dialog.addEventListener("close", guard("close", onClose));
  dialog.addEventListener("keydown", guard("keydown", onKeyDown));
  dialog.addEventListener("click", guard("click", onPrevNextClick));
  track.addEventListener("click", guard("thumb-click", onThumbClick));
  track.addEventListener("pointerover", guard("thumb-hover", onThumbIntent));
  track.addEventListener("focusin", guard("thumb-focus", onThumbIntent));
  stage.addEventListener("pointerdown", guard("pointer-down", onPointerDown));
  stage.addEventListener("pointerup", guard("pointer-up", onPointerUp));
  stage.addEventListener("pointercancel", guard("pointer-cancel", onPointerCancel));
  document.addEventListener("trip:photo-open", guard("photo-open", onPhotoOpen));
  reducedMotion.addEventListener?.("change", guard("reduced-motion", onReducedChange));
  window.addEventListener("resize", guard("resize", () => {
    if (dialog?.open) {
      placeMarker(currentIndex, { instant: true });
      centerThumb(currentIndex, true);
    }
  }), { passive: true });

  // The marker starts static until a real thumbnail can be measured. It is
  // never faked with a CSS transition.
  prepareMarkerBox();
  return true;
}
