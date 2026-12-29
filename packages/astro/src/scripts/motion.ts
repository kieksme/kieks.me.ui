/** Shared browser helpers of the animated components. */

export const prefersReducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Easing with a small overshoot, matching the pop style of the brand. */
export const popEasing = 'cubic-bezier(.3, 1.3, .6, 1)';

/** Runs `setup` once per matching element, on first load and after Astro client navigation. */
export function initialise(selector: string, setup: (element: HTMLElement) => void): void {
  const run = () =>
    document.querySelectorAll<HTMLElement>(selector).forEach((element) => {
      if (element.dataset.ready) return;
      element.dataset.ready = 'true';
      setup(element);
    });
  run();
  document.addEventListener('astro:page-load', run);
}

/** Calls back once, as soon as the element scrolls into view. */
export function onceVisible(element: Element, callback: () => void): void {
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    callback();
  });
  observer.observe(element);
}

/** Moves elements smoothly from their current place to the one they get through `mutate` (FLIP technique). */
export function animateReorder(elements: HTMLElement[], mutate: () => void): void {
  const before = elements.map((element) => element.getBoundingClientRect().top);
  mutate();
  elements.forEach((element) =>
    element.getAnimations().filter(({ id }) => id === 'ui-reorder').forEach((animation) => animation.cancel()),
  );
  if (prefersReducedMotion()) return;
  elements.forEach((element, index) => {
    const distance = before[index] - element.getBoundingClientRect().top;
    if (Math.abs(distance) < 1) return;
    element.animate({ translate: [`0 ${distance}px`, '0 0'] }, { id: 'ui-reorder', duration: 260, easing: popEasing });
  });
}
