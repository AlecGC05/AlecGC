// Loaded in the head, so it is ready before a page first shows.
// When you open a project, its photo slides and grows from the card into the big photo on
// the project's page, and shrinks back when you go back. The browser does the moving
// ("cross-document view transitions"). This only says which photo is the shared one.
// Browsers without it, and anyone who asks for less motion, just get the next page.
document.documentElement.classList.add('js');
{
  const file = (url) => new URL(url, location).pathname.split('/').pop() || 'index.html';
  const media = (box) => box && box.querySelector('img, video');
  const onCard = (page) => {
    const link = [...document.querySelectorAll('.card h3 a')].find((a) => file(a.href) === page);
    return link && media(link.closest('.card').querySelector('.pic'));
  };
  const onTop = () => media(document.querySelector('.lead'));
  const visible = (el) => {
    if (!el) return false;
    const box = el.getBoundingClientRect();
    return box.bottom > 0 && box.top < innerHeight;
  };
  const share = (el, transition) => {
    el.style.viewTransitionName = 'photo';
    const clear = () => { el.style.viewTransitionName = ''; };
    transition.finished.then(clear, clear);
  };
  const KEY = 'photo';                                   // which project the moving photo belongs to

  addEventListener('pageswap', (event) => {
    if (!event.viewTransition || !event.activation) return;
    const next = file(event.activation.entry.url), here = file(location.href);
    const card = onCard(next), top = onTop();
    const [el, project] = visible(card) ? [card, next] : visible(top) ? [top, here] : [];
    try { sessionStorage.setItem(KEY, project || ''); } catch { return; }
    if (el) share(el, event.viewTransition);
  });

  addEventListener('pagereveal', (event) => {
    if (!event.viewTransition) return;
    let project = '';
    try { project = sessionStorage.getItem(KEY); } catch { return; }
    const el = project && (project === file(location.href) ? onTop() : onCard(project));
    if (visible(el)) share(el, event.viewTransition);
  });
}
