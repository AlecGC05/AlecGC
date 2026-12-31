// Everything that moves or reacts on the site, except the rig demo (rig-demo.js) and the photo
// that carries over between pages (arrive.js):
//   a pause button on silent clips, pictures that open from where they sit, an Email button
//   that copies the address, the top bar, the section list, and bars that grow into view.
// Without JavaScript the clips still play, each picture opens on its own, the section links
// still work, and the address is still written out at the bottom of every page.

const calm = matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('video[data-loop]').forEach((clip) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pause';
  const label = () => { button.textContent = clip.paused ? 'Play' : 'Pause'; };
  button.addEventListener('click', () => { clip.paused ? clip.play() : clip.pause(); });
  clip.addEventListener('play', label);
  clip.addEventListener('pause', label);
  clip.parentElement.append(button);
  if (calm.matches) { clip.removeAttribute('autoplay'); clip.pause(); }
  label();
});

// ---------- pictures: click one and it grows out of the page, close it and it goes back ----------
const box = document.createElement('dialog');
box.setAttribute('aria-label', 'Enlarged picture');
box.innerHTML = '<img alt=""><button type="button">Close</button>';
document.body.append(box);
const large = box.querySelector('img');
let small = null, closing = false;
const EASE = 'cubic-bezier(.2, .8, .2, 1)';

// How the large picture has to be moved and scaled to sit exactly on the small one.
function onto(picture) {
  const from = picture.getBoundingClientRect(), to = large.getBoundingClientRect();
  const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2;
  return `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})`;
}
function play(frames, backdrop, duration) {
  const options = { duration, easing: EASE, fill: 'both' };
  try { box.animate(backdrop, { ...options, pseudoElement: '::backdrop' }); } catch { /* older browser: no fade */ }
  box.querySelector('button').animate(backdrop, options);
  return large.animate(frames, options).finished;
}
function settle() {
  [...large.getAnimations(), ...box.getAnimations({ subtree: true })].forEach((a) => a.cancel());
}
async function openPicture(link) {
  small = link.querySelector('img');
  large.src = link.getAttribute('href');
  large.alt = small.alt;
  await large.decode().catch(() => {});
  if (box.open) return;
  box.showModal();
  if (calm.matches) return;
  small.style.opacity = 0;
  await play([{ transform: onto(small) }, { transform: 'none' }], [{ opacity: 0 }, { opacity: 1 }], 340).catch(() => {});
  if (!closing) settle();
}
async function closePicture() {
  if (closing || !box.open) return;
  closing = true;
  if (!calm.matches) {
    settle();
    await play([{ transform: 'none' }, { transform: onto(small) }], [{ opacity: 1 }, { opacity: 0 }], 260).catch(() => {});
  }
  box.close();
}
box.addEventListener('click', closePicture);
box.addEventListener('cancel', (event) => { event.preventDefault(); closePicture(); });
box.addEventListener('close', () => { small.style.opacity = ''; settle(); closing = false; });

document.querySelectorAll('a.zoom').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || !box.showModal) return;
    event.preventDefault();
    openPicture(link);
  });
});

// ---------- email ----------
const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="M4 10.5l4 4 8-9"/></svg>Copied';
document.querySelectorAll('button[data-email]').forEach((button) => {
  const note = button.parentElement.querySelector('[role=status]');
  let timer;
  button.addEventListener('click', async () => {
    button.textContent = button.dataset.email;
    try {
      await navigator.clipboard.writeText(button.dataset.email);
      note.innerHTML = CHECK;
    } catch {
      // Copying was blocked, so select the address for the visitor instead.
      getSelection().selectAllChildren(button);
      note.textContent = '';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { note.textContent = ''; }, 3000);
  });
});

// ---------- scrolling: the top bar, the section list and the progress line ----------
const bar = document.querySelector('.bar'), root = document.documentElement;
const floats = bar.classList.contains('float');          // the home page has its own links at the top
const links = [...document.querySelectorAll('.toc a')];
const spots = links.map((link) => document.getElementById(link.hash.slice(1)));
const line = document.createElement('div');
line.className = 'progress';
if (links.length) document.body.append(line);
let edge = Math.max(0, scrollY), due = false;           // the furthest point since the bar last came or went

function measure() {
  // On a phone the bar takes two rows. Coming back, it only brings the row with the links.
  const name = bar.querySelector('.wrap > a'), nav = bar.querySelector('nav');
  const wrapped = nav.offsetTop >= name.offsetTop + name.offsetHeight;
  bar.style.setProperty('--stick', wrapped ? `${8 - nav.offsetTop}px` : '0px');
  update();
}
function update() {
  due = false;
  const now = Math.max(0, scrollY), start = floats ? document.querySelector('.hello .links').getBoundingClientRect().bottom + now : bar.offsetHeight;
  if (now <= start) { bar.classList.remove('back', 'away'); edge = now; }
  else if (bar.classList.contains('back')) {
    edge = Math.min(edge, now);
    if (now > edge + 8) { bar.classList.replace('back', 'away'); edge = now; }
  } else {
    bar.classList.add('away');
    edge = Math.max(edge, now);
    if (now < edge - 8) { bar.classList.replace('away', 'back'); edge = now; }
  }
  root.classList.toggle('back-on', bar.classList.contains('back'));

  const room = root.scrollHeight - innerHeight;
  line.style.transform = `scaleX(${room > 0 ? Math.min(1, now / room) : 0})`;

  let here = -1;
  spots.forEach((spot, i) => { if (spot.getBoundingClientRect().top < Math.min(200, innerHeight * 0.4)) here = i; });
  links.forEach((link, i) => {
    if (i === here) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  });
  const current = here < 0 ? null : links[here];
  document.querySelectorAll('.toc > ul > li').forEach((item) => item.classList.toggle('open', item.contains(current)));
}
addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(update); } }, { passive: true });
addEventListener('resize', measure);
document.fonts.ready.then(measure);
measure();

// ---------- bars grow to their value the first time they are on screen ----------
if (!calm.matches && 'IntersectionObserver' in window) {
  const watch = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.remove('wait');
    watch.unobserve(entry.target);
  }), { threshold: 0.4 });
  document.querySelectorAll('.bars').forEach((bars) => { bars.classList.add('wait'); watch.observe(bars); });
}
