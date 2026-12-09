// Small celebrations. Skipped for anyone who has asked their device for less motion.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Scraps of coloured paper thrown from a point on the screen. */
export function burst(x, y, n = 18, colours = ['#d8392b', '#ffc928', '#2e6b4f', '#3d3bd8', '#e86f8c']) {
  if (calm) return;
  for (let i = 0; i < n; i++) { const s = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90 * (n > 30 ? 3 : 1); s.className = 'scrap'; s.style.cssText = `left:${x}px;top:${y}px;background:${colours[i % colours.length]}`; document.body.append(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 40}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${Math.cos(a) * d * 1.2}px,${Math.sin(a) * d + 130}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 800 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => s.remove(); }
}
export const burstFrom = (el, n) => { const r = el.getBoundingClientRect(); burst(r.x + r.width / 2, r.y + r.height / 2, n); };
/** The cover swings open, then the first page loads. */
export function openCover(cover, then) { if (calm || !cover) return then(); cover.classList.add('opening'); setTimeout(then, 620); }
