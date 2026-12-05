import { animate } from "./assets/vendor/motion-mini-15.0.1.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const animations = new WeakMap();

function play(element, keyframes, options) {
  if (!element || reducedMotion.matches) return;
  animations.get(element)?.cancel();
  animations.set(element, animate(element, keyframes, options));
}

document.addEventListener("postcards:arrival", (event) => {
  play(event.target.querySelector(".stay-arrival-line"), {
    transform: ["scaleX(0.22)", "scaleX(1)"],
  }, { duration: 0.22, ease: [0.16, 1, 0.3, 1] });
});

document.addEventListener("postcards:bookmark", (event) => {
  play(event.target.querySelector(".save-icon"), {
    transform: ["scale(1)", "scale(0.86)", "scale(1)"],
  }, { duration: 0.12, times: [0, 0.35, 1], ease: "easeOut" });
});
