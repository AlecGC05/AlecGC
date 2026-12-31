// Three small things: a pause button on silent clips, click-to-enlarge pictures,
// and an Email button that shows the address and copies it.
// Without JavaScript the clips still play, each picture opens on its own,
// and the address is still written out at the bottom of every page.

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

document.querySelectorAll('button[data-email]').forEach((button) => {
  const note = button.parentElement.querySelector('[role=status]');
  let timer;
  button.addEventListener('click', async () => {
    button.textContent = button.dataset.email;
    try {
      await navigator.clipboard.writeText(button.dataset.email);
      note.textContent = 'Copied';
    } catch {
      // Copying was blocked, so select the address for the visitor instead.
      getSelection().selectAllChildren(button);
      note.textContent = '';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { note.textContent = ''; }, 3000);
  });
});
