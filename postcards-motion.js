import { animate } from "./assets/vendor/motion-mini-15.0.1.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const easeOut = [0.16, 1, 0.3, 1];
const active = new Map();
const staysSection = document.querySelector("[data-stays]");
const nav = document.querySelector(".post-header nav");
const share = document.querySelector("#share-panel");
const shareContent = share.querySelector(".share-content");

function cancel(element) {
  active.get(element)?.();
}

function play(element, keyframes, options, onFinish) {
  if (!element || reducedMotion.matches) return;
  cancel(element);
  const original = Object.fromEntries(Object.keys(keyframes).map((name) => [name, element.style[name]]));
  const animation = animate(element, keyframes, { ease: easeOut, ...options });
  const finish = () => {
    if (active.get(element) !== stop) return;
    Object.assign(element.style, original);
    active.delete(element);
    onFinish?.();
  };
  const stop = () => {
    animation.cancel();
    finish();
  };
  active.set(element, stop);
  animation.finished.then(finish, finish);
}

function visible({ top, bottom, height }) {
  return height > 0 && bottom > 0 && top < innerHeight;
}

function translateY(pixels) {
  return `translateY(${pixels}px)`;
}

function startPostcardEntrance() {
  if (reducedMotion.matches || (location.hash && location.hash !== "#general-travel")) return;
  if (performance.getEntriesByType("navigation")[0]?.type === "back_forward") return;
  try {
    if (sessionStorage.getItem("postcards-entrance")) return;
    sessionStorage.setItem("postcards-entrance", "seen");
  } catch {}

  const photos = [...document.querySelectorAll(".destination-media")];
  const onScreen = photos.filter((photo) => visible(photo.getBoundingClientRect()));
  onScreen.forEach((photo, index) => {
    const direction = index === 1 ? 1 : -1;
    play(photo, {
      clipPath: ["inset(7% 5% 9% 5% round 7px)", "inset(0% 0% 0% 0% round 0px)"],
      transform: [`translateY(8px) rotate(${direction * 1.65}deg)`, "translateY(0px) rotate(0deg)"],
    }, { duration: index === 0 ? 0.48 : 0.4, delay: index * 0.065 });
  });
}

let departure;
let flight;
let landing;

function stopFlight() {
  cancel(flight);
  cancel(landing);
}

document.addEventListener("postcards:departure", (event) => {
  departure = undefined;
  stopFlight();
  if (reducedMotion.matches) return;
  const photo = event.target.querySelector(".destination-image");
  const bounds = photo.getBoundingClientRect();
  if (photo.naturalWidth && visible(bounds)) {
    departure = { src: photo.currentSrc, bounds };
  }
});

document.addEventListener("postcards:arrival", (event) => {
  const origin = departure;
  departure = undefined;
  if (reducedMotion.matches) return;
  const thumb = event.target.closest(".stay-card").querySelector(".stay-postcard-thumb");
  const line = event.target.querySelector(".stay-arrival-line");
  if (!origin || !thumb || !visible(thumb.getBoundingClientRect())) {
    play(line, { transform: ["scaleX(0.22)", "scaleX(1)"] }, { duration: 0.22 });
    return;
  }

  const end = thumb.getBoundingClientRect();
  const start = origin.bounds;
  const dx = start.left + start.width / 2 - end.left - end.width / 2;
  const dy = start.top + start.height / 2 - end.top - end.height / 2;
  const x = Math.max(-45, Math.min(innerWidth * 0.235, dx * 0.39, 132));
  const y = Math.max(-12, Math.min(38, dy * 0.14));
  const scale = Math.min(1.7, start.width / end.width);
  const ghost = document.createElement("img");
  ghost.className = "postcard-in-flight";
  ghost.src = origin.src;
  ghost.alt = "";
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    left: `${end.left}px`, top: `${end.top}px`, width: `${end.width}px`, height: `${end.height}px`,
  });
  document.body.append(ghost);
  flight = ghost;
  landing = thumb;

  play(ghost, {
    transform: [
      `translate(${x}px, ${y}px) rotate(-6deg) scale(${scale})`,
      `translate(${x * 0.21 + 12}px, ${y * 0.24 - 12}px) rotate(3deg) scale(1.27)`,
      "translate(0px, 0px) rotate(0deg) scale(1)",
      "translate(0px, 0px) rotate(0deg) scale(1)",
    ],
    opacity: [0.64, 0.86, 1, 0],
  }, { duration: 0.46, times: [0, 0.43, 0.81, 1], ease: "easeOut" }, () => {
    ghost.remove();
    flight = undefined;
  });
  play(thumb, { opacity: [0.24, 0.24, 1] },
    { duration: 0.46, times: [0, 0.68, 1], ease: "linear" }, () => { landing = undefined; });
  play(line, { transform: ["scaleX(0.22)", "scaleX(1)"] }, { duration: 0.22, delay: 0.23 });
});

for (const type of ["wheel", "touchmove", "resize", "hashchange"]) {
  window.addEventListener(type, stopFlight, { passive: true });
}

function visibleRows() {
  return [...staysSection.querySelectorAll(".stay-card")]
    .map((row) => ({ row, bounds: row.getBoundingClientRect() }))
    .filter(({ bounds }) => visible(bounds));
}

function rowPositions() {
  return new Map(visibleRows().map(({ row, bounds }) => [row.id, bounds.top]));
}

function settleRows(before, includeNew) {
  let entering = 0;
  for (const { row, bounds } of visibleRows()) {
    const previousTop = before.get(row.id);
    if (previousTop != null) {
      const offset = Math.max(-32, Math.min(44, previousTop - bounds.top));
      if (Math.abs(offset) > 2) {
        play(row, { transform: [translateY(offset), "translateY(0px)"] }, { duration: 0.24 });
      }
    } else if (includeNew) {
      play(row, { transform: ["translateY(10px)", "translateY(0px)"] },
        { duration: 0.24, delay: Math.min(entering++ * 0.026, 0.078) });
    }
  }
}

let previousRows;
document.addEventListener("postcards:before-results", () => {
  if (!reducedMotion.matches) previousRows = rowPositions();
});
document.addEventListener("postcards:results", () => {
  if (previousRows) settleRows(previousRows, true);
  previousRows = undefined;
});

staysSection.addEventListener("click", (event) => {
  const summary = event.target.closest(".stay-details > summary, #outside-europe > summary");
  if (!summary || reducedMotion.matches) return;
  const disclosure = summary.parentElement;
  const panel = summary.nextElementSibling;
  const wasOpen = disclosure.open;
  const before = rowPositions();
  requestAnimationFrame(() => {
    if (!disclosure.isConnected || reducedMotion.matches || disclosure.open === wasOpen) return;
    if (disclosure.open) {
      const fold = Math.min(115, panel.offsetHeight * 0.27);
      play(panel, {
        clipPath: [`inset(0px 0px ${fold}px 0px)`, "inset(0px 0px 0px 0px)"],
        transform: ["translateY(-4px)", "translateY(0px)"],
      }, { duration: 0.24 });
    } else {
      cancel(panel);
    }
    settleRows(before, !disclosure.open);
  });
});

const sections = [...nav.querySelectorAll("a")];
const worldpackers = document.querySelector("#worldpackers");
const marker = document.createElement("span");
marker.className = "section-marker";
marker.setAttribute("aria-hidden", "true");
nav.append(marker);
let currentSection;

function placeSectionMarker(resize = false) {
  const current = sections[worldpackers.getBoundingClientRect().top <= innerHeight * 0.42 ? 1 : 0];
  const showMarker = !reducedMotion.matches;
  marker.hidden = !showMarker;
  nav.classList.toggle("has-section-marker", showMarker);
  if (current === currentSection && !resize) return;
  const previous = marker.getBoundingClientRect();
  const parent = nav.getBoundingClientRect();
  const link = current.getBoundingClientRect();
  currentSection?.removeAttribute("aria-current");
  current.setAttribute("aria-current", "location");
  const top = link.bottom - parent.top - 8;
  Object.assign(marker.style, {
    left: `${link.left - parent.left}px`, top: `${top}px`, width: `${link.width}px`,
  });
  if (showMarker && !resize && currentSection && previous.width) {
    play(marker, {
      transform: [
        `translate(${previous.left - link.left}px, ${previous.top - parent.top - top}px) scaleX(${previous.width / link.width})`,
        "translate(0px, 0px) scaleX(1)",
      ],
    }, { duration: 0.24 });
  }
  currentSection = current;
}

new IntersectionObserver(() => placeSectionMarker(), { rootMargin: "0px 0px -58% 0px" }).observe(worldpackers);
new ResizeObserver(() => placeSectionMarker(true)).observe(nav);
window.addEventListener("hashchange", () => placeSectionMarker());
placeSectionMarker(true);

document.addEventListener("postcards:bookmark", (event) => {
  play(event.target.querySelector(".save-icon"), {
    transform: ["scale(1)", "scale(0.83)", "scale(1)"],
  }, { duration: 0.16, times: [0, 0.37, 1] });
});

document.addEventListener("postcards:shortlist-count", (event) => {
  play(event.target, {
    transform: [`rotateX(${event.detail.added ? -27 : 27}deg) scale(.94)`, "rotateX(0deg) scale(1)"],
  }, { duration: 0.19 });
});

share.addEventListener("toggle", () => {
  if (share.open) {
    play(shareContent, {
      transform: ["translateY(-8px) scale(0.975)", "translateY(0px) scale(1)"],
    }, { duration: 0.21 });
  } else {
    cancel(shareContent);
  }
});

document.addEventListener("postcards:copied", (event) => {
  play(event.target, {
    clipPath: ["inset(0% 100% 0% 0%)", "inset(0% 0% 0% 0%)"],
  }, { duration: 0.24 });
});

document.addEventListener("focusin", (event) => {
  cancel(event.target.closest(".stay-details-body, #outside-results, .share-content"));
});

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) for (const stop of active.values()) stop();
  placeSectionMarker(true);
});

startPostcardEntrance();
