/**
 * Site motion, all progressive enhancement: without this script everything is simply visible.
 * - [data-reveal]: gets .in the first time it scrolls into view (doodles draw, cards pop,
 *   arrows draw on figures). With reduced motion, everything gets .in at once.
 * - [data-progress]: a reading bar scaled to how far down the page you are.
 * - [data-parallax="0.1"]: drifts a little as you scroll (hero doodles). Off for reduced motion.
 */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function initReveal() {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
  );
  items.forEach((el) => io.observe(el));
}

function initScrollEffects() {
  const bar = document.querySelector<HTMLElement>('[data-progress]');
  const drifters = reduce ? [] : [...document.querySelectorAll<HTMLElement>('[data-parallax]')];
  if (!bar && drifters.length === 0) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY;
    if (bar) {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    }
    for (const el of drifters) {
      const f = Number(el.dataset.parallax) || 0.1;
      el.style.translate = `0 ${(-y * f).toFixed(1)}px`;
    }
  };
  addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();
}

initReveal();
initScrollEffects();
