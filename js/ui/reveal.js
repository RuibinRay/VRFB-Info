/**
 * Gentle entrance for page sections: elements rise and fade in once, when they
 * first come into view. Without JavaScript, with reduced motion, or for anything
 * already on screen at load, content is simply there.
 */
export function revealOnScroll(selector = '[data-reveal], .pillar-card, .sourcing > *, .pillars__intro') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    entries.forEach(e => { if (!e.isIntersecting) return; const el = e.target; io.unobserve(el); el.style.setProperty('--rd', `${Math.min(n++, 6) * 55}ms`); el.classList.add('rv-in'); setTimeout(() => { el.classList.remove('rv', 'rv-in'); el.style.removeProperty('--rd'); }, 1300); });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
  const arm = () => document.querySelectorAll(selector).forEach(el => { if (el.dataset.rv) return; el.dataset.rv = '1'; if (el.getBoundingClientRect().top < innerHeight) return; el.classList.add('rv'); io.observe(el); });
  arm(); return arm;
}
