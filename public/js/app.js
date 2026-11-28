import { api } from './api.js?v=19';
import { createEditorialDesk } from './editor.js?v=19';
import { createLinuxShell } from './shell.js?v=19';

const THEMES = [
  { id: 'warm', name: 'warm', label: 'WARM' },
  { id: 'paper', name: 'paper', label: 'PAPER' },
  { id: 'slate', name: 'slate', label: 'SLATE' }
];

const state = {
  profile: null,
  projects: [],
  experience: [],
  guestbook: [],
  feeds: { mode: 'cached', fetchedAt: null, items: [] },
  stats: { views: 0, totalClaps: 0, projectCount: 0, guestbookCount: 0 },
  themeIdx: 0
};

const savedTheme = localStorage.getItem('folio_editorial_theme');
if (savedTheme) {
  const idx = THEMES.findIndex((t) => t.id === savedTheme);
  if (idx !== -1) state.themeIdx = idx;
}

function applyTheme() {
  const t = THEMES[state.themeIdx];
  document.documentElement.setAttribute('data-theme', t.id);
  const label = document.getElementById('theme-label');
  if (label) label.textContent = t.label;
  localStorage.setItem('folio_editorial_theme', t.id);
  return t.label;
}

function cycleTheme() {
  state.themeIdx = (state.themeIdx + 1) % THEMES.length;
  return applyTheme();
}

function setThemeByName(name) {
  const idx = THEMES.findIndex((t) => t.name === name || t.id === name);
  if (idx === -1) return false;
  state.themeIdx = idx;
  applyTheme();
  return true;
}

const statusBar = document.getElementById('status-bar');
function toggleStatusBar() {
  const willShow = statusBar.hidden;
  statusBar.hidden = !willShow;
  document.body.classList.toggle('has-status-bar', willShow);
  return willShow;
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 2600);
}

function updateClock() {
  const el = document.getElementById('live-clock');
  if (el) el.textContent = new Date().toTimeString().slice(0, 8);
}

async function fetchPortfolio(noCount = false) {
  const data = await api.getPortfolio(noCount);
  state.profile = data.profile;
  state.projects = data.projects;
  state.experience = data.experience;
  state.guestbook = data.guestbook;
  if (data.feeds) state.feeds = data.feeds;
  state.stats = data.stats;

  document.title = `${state.profile.publication_name} — ${state.profile.owner_name}`;
  document.getElementById('status-bar-brand').textContent = state.profile.publication_name;
}

const editorialDesk = createEditorialDesk({
  getState: () => state,
  onDataChanged: async () => {
    await fetchPortfolio(true);
  },
  onAuthChange: (authed) => {
    shell.setAdminState(authed);
  },
  showToast
});

const viewportEl = document.getElementById('tty-viewport');
const welcomeEl = document.getElementById('tty-welcome');
const cmdPaneEl = document.getElementById('tty-cmd-pane');
const outputEl = document.getElementById('tty-output');
const promptLabelEl = document.getElementById('tty-prompt-label');
const inputEl = document.getElementById('tty-input');
const formEl = document.getElementById('tty-form');

const shell = createLinuxShell({
  state,
  welcomeEl,
  outputEl,
  viewportEl: cmdPaneEl,
  promptLabelEl,
  inputEl,
  statusCwdEl: document.getElementById('status-cwd'),
  statusUserEl: document.getElementById('status-user'),
  onCycleTheme: cycleTheme,
  onSetTheme: setThemeByName,
  onToggleStatusBar: toggleStatusBar,
  onOpenSysopUi: (tab = 'profile', projectId = null) => editorialDesk.open(tab, projectId),
  onRefreshData: () => fetchPortfolio(true)
});

formEl.addEventListener('submit', async (e) => {
  e.preventDefault();
  const val = inputEl.value;
  inputEl.value = '';
  await shell.execute(val);
  inputEl.focus();
});

inputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    inputEl.value = shell.autocomplete(inputEl.value);
    return;
  }

  if (e.key === 'ArrowUp') {
    e.preventDefault();
    const prev = shell.navigateHistory('up');
    if (prev !== null) inputEl.value = prev;
    return;
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    const next = shell.navigateHistory('down');
    if (next !== null) inputEl.value = next;
    return;
  }

  if (e.key === 'PageUp') {
    e.preventDefault();
    cmdPaneEl.scrollTop -= Math.max(120, Math.floor(cmdPaneEl.clientHeight * 0.8));
    return;
  }

  if (e.key === 'PageDown') {
    e.preventDefault();
    cmdPaneEl.scrollTop += Math.max(120, Math.floor(cmdPaneEl.clientHeight * 0.8));
    return;
  }

  if (e.ctrlKey && e.key.toLowerCase() === 'l') {
    e.preventDefault();
    shell.execute('clear', { silentEcho: true });
    return;
  }

  if (e.ctrlKey && e.key.toLowerCase() === 'c') {
    e.preventDefault();
    inputEl.value = '';
    shell.cancelInteractive();
    return;
  }

  if (shell.isLiveMonitorActive?.() && e.key.toLowerCase() === 'q') {
    e.preventDefault();
    inputEl.value = '';
    shell.cancelInteractive();
  }
});

viewportEl.addEventListener('click', (e) => {
  if (e.target.closest('a')) return;
  if (window.getSelection()?.toString()) return;
  inputEl.focus({ preventScroll: true });
});

document.getElementById('close-editor-btn').addEventListener('click', () => {
  editorialDesk.close();
  shell.syncAuthStatus();
  inputEl.focus();
});

document.getElementById('editor-modal').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) {
    editorialDesk.close();
    shell.syncAuthStatus();
    inputEl.focus();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    editorialDesk.close();
    shell.syncAuthStatus();
    inputEl.focus();
  }
});

// Boot like a real Linux machine, then present the clean Welcome Page + CLI
applyTheme();
updateClock();
setInterval(updateClock, 1000);
formEl.hidden = true;

fetchPortfolio(false)
  .then(async () => {
    await shell.syncAuthStatus();
    await shell.runBootSequence(formEl);
    // Quietly refresh live HN & Reddit feeds in background for subsequent commands
    api.getFeeds({ source: 'all', refresh: false }).then((fresh) => {
      if (fresh?.items?.length) state.feeds = fresh;
    }).catch(() => {});
  })
  .catch((err) => {
    formEl.hidden = false;
    outputEl.innerHTML = `<div class="tty-out t-red">System mount failed: ${err.message}</div>`;
  });
