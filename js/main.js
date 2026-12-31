// Two small things: a pause button on silent clips, and click-to-enlarge pictures.
// Without JavaScript the clips still play and each picture opens on its own.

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

const box = document.createElement('dialog');
box.setAttribute('aria-label', 'Enlarged picture');
box.innerHTML = '<img alt=""><button type="button">Close</button>';
document.body.append(box);
box.addEventListener('click', () => box.close());

document.querySelectorAll('a.zoom').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || !box.showModal) return;
    event.preventDefault();
    const small = link.querySelector('img');
    const large = box.querySelector('img');
    large.src = link.getAttribute('href');
    large.alt = small.alt;
    box.showModal();
  });
});
