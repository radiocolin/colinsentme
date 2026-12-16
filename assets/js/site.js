import { init, focusWindow } from '../../glacier-ui/src/glacier.js';
import '../../glacier-ui/src/extras/pixel-display.js';
import '../../glacier-ui/src/extras/pebble/app.js';
import '../../glacier-ui/src/extras/bluesky/bluesky.js';
import '../../glacier-ui/src/extras/notes/notes.js';
import '../../glacier-ui/src/extras/mail/mail.js';

// A phone starts on its home screen (the headliners are its first icons)
// rather than with one window stacked on another.
if (matchMedia('(max-width: 640px)').matches && location.pathname === '/')
  for (const id of ['bayou', 'wheelie']) document.getElementById(id).hidden = true;

init();

// Home starts with Wheelie in front, so Bayou's title bar is the inactive one.
const wheelie = document.querySelector('.is-home > #wheelie:not([hidden])');
if (wheelie) focusWindow(wheelie);

// Utilities: the buttons follow the selected row.
const utilities = document.querySelector('.utilities__list');
utilities?.addEventListener('gl-select', (e) => {
  for (const a of document.querySelectorAll('.utilities__actions [data-link]')) {
    const href = e.detail.row.dataset[a.dataset.link];
    a.hidden = !href;
    if (href) a.href = href;
  }
});

// StoneFruit: the GitHub button shows the repo's star count, fetched the first
// time the window is on screen. Without an answer it's just the button.
const stars = document.querySelector('[data-stars]');
if (stars)
  new IntersectionObserver(async ([entry], seen) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    try {
      const res = await fetch(`https://api.github.com/repos/${stars.dataset.stars}`);
      const { stargazers_count: count } = await res.json();
      if (!res.ok || !Number.isFinite(count)) return;
      stars.textContent = `★ ${count.toLocaleString()}`;
      stars.setAttribute('aria-label', `${count} stars`);
      stars.setAttribute('role', 'img');
      stars.hidden = false;
    } catch {}
  }).observe(stars.parentElement);

// Notes owns the address bar while it's open; closing it goes back home.
const notes = document.querySelector('#notes');
const siteTitle = document.querySelector('meta[property="og:site_name"]')?.content ?? document.title;
notes?.addEventListener('gl-close', () => {
  if (location.pathname !== '/') {
    history.pushState({}, '', '/');
    document.title = siteTitle;
  }
});

// A link to one app (/stonefruit/, from links/) opens just its window; closing
// that window goes back home.
const linked = location.pathname;
if (linked !== '/')
  for (const win of document.querySelectorAll('.gl-window:not([hidden]):not(#notes)'))
    win.addEventListener('gl-close', () => {
      if (location.pathname !== linked) return;
      history.replaceState({}, '', '/');
      document.title = siteTitle;
    });

// Links to other sites open in a new tab, including ones added later
// (Bluesky posts, links inside notes).
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || !/^https?:$/.test(a.protocol) || a.origin === location.origin) return;
  a.target = '_blank';
  a.rel = 'noopener';
});

// Résumé: zoom and print; nothing in it can be edited.
const resume = document.querySelector('#resume');
resume?.querySelector('[data-resume="zoom"]')?.addEventListener('change', (e) => {
  resume.querySelector('.resume-sheet').style.zoom = e.target.value;
});
resume?.querySelector('[data-resume="print"]')?.addEventListener('click', () => {
  document.documentElement.classList.add('is-printing-resume');
  print();
});
addEventListener('afterprint', () => document.documentElement.classList.remove('is-printing-resume'));

// Leaving the desktop: Exit to DOS and Shut down. Each screen covers the
// desktop and makes it inert until you come back.
const desktop = document.querySelector('.gl-desktop');
const leave = (screen) => {
  for (const m of document.querySelectorAll('.gl-menu:not([hidden])')) m.hidden = true;
  desktop.inert = true;
  screen.hidden = false;
};
const back = (screen) => {
  screen.hidden = true;
  desktop.inert = false;
};

const dos = document.querySelector('.site-dos');
const dosLog = dos.querySelector('.site-dos__log');
const dosInput = dos.querySelector('.site-dos__input');
const openDos = () => {
  dosLog.textContent = '';
  dosInput.value = '';
  leave(dos);
  dosInput.focus();
};
dos.addEventListener('pointerup', () => dosInput.focus());
dosInput.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const cmd = dosInput.value.trim();
  dosInput.value = '';
  if (cmd.toLowerCase() === 'colin') return back(dos);
  dosLog.textContent += `C:\\>${cmd}\n${cmd ? 'Bad command or file name\n\n' : ''}`;
  dos.scrollTop = dos.scrollHeight;
});

const off = document.querySelector('.site-off');
off.querySelector('button').addEventListener('click', () => back(off));

// Menus announce the chosen item on their menubar.
document.addEventListener('gl-activate', (e) => {
  const site = e.detail?.item?.dataset.site;
  if (site === 'dos') openDos();
  if (site === 'shutdown') {
    leave(off);
    off.querySelector('button').focus();
  }
});

// Mail: each message carries a fresh Cloudflare Turnstile token (an invisible
// check), which workers.colinsent.me/contact verifies before sending.
let turnstile;
const loadTurnstile = () =>
  (turnstile ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve(window.turnstile);
    s.onerror = () => {
      turnstile = null;
      reject(new Error('challenge'));
    };
    document.head.append(s);
  }));

let challenge;
document.addEventListener('gl-mail-send', (e) => {
  const app = e.target;
  e.detail.wait(
    loadTurnstile().then(
      (ts) =>
        new Promise((resolve, reject) => {
          if (!challenge) {
            challenge = document.createElement('div');
            challenge.className = 'site-turnstile';
            app.append(challenge);
          }
          if (challenge.dataset.id) ts.remove(challenge.dataset.id);
          challenge.dataset.id = ts.render(challenge, {
            sitekey: app.dataset.turnstileSitekey,
            callback: (token) => {
              e.detail.message.token = token;
              resolve();
            },
            'error-callback': () => reject(new Error('challenge')),
          });
        }),
    ),
  );
});
