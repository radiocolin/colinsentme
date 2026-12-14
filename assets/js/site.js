import { init } from '../../glacier-ui/src/glacier.js';
import '../../glacier-ui/src/extras/pixel-display.js';
import '../../glacier-ui/src/extras/pebble/app.js';
import '../../glacier-ui/src/extras/bluesky/bluesky.js';
import '../../glacier-ui/src/extras/notes/notes.js';

// A phone starts on its home screen (the headliners are its first icons)
// rather than with one window stacked on another.
if (matchMedia('(max-width: 640px)').matches && location.pathname === '/')
  for (const id of ['bayou', 'wheelie']) document.getElementById(id).hidden = true;

init();

// Utilities: the buttons follow the selected row.
const utilities = document.querySelector('.utilities__list');
utilities?.addEventListener('gl-select', (e) => {
  for (const a of document.querySelectorAll('.utilities__actions [data-link]')) {
    const href = e.detail.row.dataset[a.dataset.link];
    a.hidden = !href;
    if (href) a.href = href;
  }
});

// Notes owns the address bar while it's open; closing it goes back home.
const notes = document.querySelector('#notes');
const siteTitle = document.querySelector('meta[property="og:site_name"]')?.content ?? document.title;
notes?.addEventListener('gl-close', () => {
  if (location.pathname !== '/') {
    history.pushState({}, '', '/');
    document.title = siteTitle;
  }
});

// Links to other sites open in a new tab, including ones added later
// (Bluesky posts, links inside notes).
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || !/^https?:$/.test(a.protocol) || a.origin === location.origin) return;
  a.target = '_blank';
  a.rel = 'noopener';
});
