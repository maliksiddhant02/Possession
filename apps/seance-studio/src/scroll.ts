// Native scroll, read without React: `scroll.f` is a float section index (2.4 = 40% through the
// third [data-cam] section, measured at the middle of the viewport). The 3D rig reads it each frame.

export const scroll = { f: 0, sections: 0 };

let tops: number[] = [];
let heights: number[] = [];
const listeners = new Set<() => void>();

function measure() {
  const els = [...document.querySelectorAll<HTMLElement>("[data-cam]")];
  tops = els.map((e) => e.getBoundingClientRect().top + scrollY);
  heights = els.map((e) => e.offsetHeight);
  scroll.sections = els.length;
}

function update() {
  if (!tops.length) return;
  const mid = scrollY + innerHeight / 2;
  let i = 0;
  while (i < tops.length - 1 && mid > tops[i] + heights[i]) i++;
  scroll.f = i + Math.min(1, Math.max(0, (mid - tops[i]) / heights[i]));
  listeners.forEach((l) => l());
}

/** Progress (0..1) through section `i`; 0 before it, 1 after it. */
export const within = (i: number) => Math.min(1, Math.max(0, scroll.f - i));

/** Start tracking. Returns a stop function. `onChange` runs after each update. */
export function trackScroll(onChange?: () => void) {
  if (onChange) listeners.add(onChange);
  const remeasure = () => {
    measure();
    update();
  };
  const ro = new ResizeObserver(remeasure);
  ro.observe(document.body);
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", remeasure);
  remeasure();
  return () => {
    if (onChange) listeners.delete(onChange);
    ro.disconnect();
    removeEventListener("scroll", update);
    removeEventListener("resize", remeasure);
  };
}
