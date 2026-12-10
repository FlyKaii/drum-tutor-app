// DrumVis desktop app (Electron). Wraps the same web app in its own window:
// MIDI access is granted automatically, the display never sleeps, and the
// window opens on your projector (second display) when one is connected.
const { app, BrowserWindow, Menu, desktopCapturer, powerSaveBlocker, screen, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');

// Keep animating at full speed even when the window isn't focused
// (e.g. you're clicking around on the laptop screen while it projects).
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

if (!app.requestSingleInstanceLock()) app.quit();

// 'media' / 'display-capture': listening to music (audio input / the PC's own sound) for the UFO in Area 51.
const ALLOWED = new Set(['midi', 'midiSysex', 'fullscreen', 'screen-wake-lock', 'wake-lock', 'media', 'display-capture']);
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
const coachFile = () => path.join(app.getPath('userData'), 'coach-window.json');
const INDEX = path.join(__dirname, '..', 'index.html');
const ICON = path.join(__dirname, '..', 'build', 'icon.png');
const WEB_PREFS = { contextIsolation: true, sandbox: true, backgroundThrottling: false };
let win = null, coachWin = null;

function loadState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return null; }
}
function saveState() {
  if (!win) return;
  try {
    fs.writeFileSync(stateFile(), JSON.stringify({ bounds: win.getNormalBounds(), fullscreen: win.isFullScreen() }));
  } catch (e) { /* ignore */ }
}

const onAnyDisplay = (b) => screen.getAllDisplays().some((d) => {
  const a = d.bounds;
  return b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y;
});

function centeredOn(display, frac = 0.8) {
  const wa = display.workArea;
  const width = Math.round(wa.width * frac), height = Math.round(wa.height * frac);
  return { x: wa.x + Math.round((wa.width - width) / 2), y: wa.y + Math.round((wa.height - height) / 2), width, height };
}

// Last position if that display is still connected; otherwise prefer a
// non-primary display (the projector), falling back to the main screen.
function initialPlacement() {
  const saved = loadState();
  const displays = screen.getAllDisplays();
  if (saved && saved.bounds && onAnyDisplay(saved.bounds)) return saved;
  const primary = screen.getPrimaryDisplay();
  const external = displays.find((d) => d.id !== primary.id);
  return { bounds: centeredOn(external || primary), fullscreen: false };
}

// The Rudiment Coach's own window ("⧉ Pop out"): where you last put it, otherwise on a
// different display from the visuals (e.g. the laptop screen while the projector shows the visuals).
function coachPlacement() {
  try {
    const b = JSON.parse(fs.readFileSync(coachFile(), 'utf8')).bounds;
    if (b && onAnyDisplay(b)) return b;
  } catch (e) { /* first time */ }
  const displays = screen.getAllDisplays();
  const cur = win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
  return centeredOn(displays.find((d) => d.id !== cur.id) || cur, 0.85);
}
const isCoachUrl = (url) => {
  try {
    const u = new URL(url);
    const norm = (f) => (process.platform === 'win32' ? path.resolve(f).toLowerCase() : path.resolve(f));
    return u.protocol === 'file:' && norm(decodeURIComponent(u.pathname.replace(/^\/([a-zA-Z]:)/, '$1'))) === norm(INDEX) && u.searchParams.get('coach') === 'window';
  } catch (e) { return false; }
};

// F9: hop a window to the next display (and go fullscreen there).
function moveToNextDisplay(w) {
  const displays = screen.getAllDisplays();
  if (displays.length < 2) return;
  const cur = screen.getDisplayMatching(w.getBounds());
  const next = displays[(displays.findIndex((d) => d.id === cur.id) + 1) % displays.length];
  const wasFs = w.isFullScreen();
  const go = () => { w.setBounds(centeredOn(next)); w.setFullScreen(true); };
  if (wasFs) { w.once('leave-full-screen', () => setTimeout(go, 50)); w.setFullScreen(false); } else go();
}

// F11 fullscreen, F9 next display, F12 developer tools; the page can't navigate away
// (the coach window may only load the coach itself).
function bindWindow(w, allow = () => false) {
  w.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); }
    else if (input.key === 'F9') { moveToNextDisplay(w); e.preventDefault(); }
    else if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      w.webContents.toggleDevTools(); e.preventDefault();
    }
  });
  w.webContents.on('will-navigate', (e, url) => { if (!allow(url)) e.preventDefault(); });
}

function createWindow() {
  const place = initialPlacement();
  win = new BrowserWindow({
    ...place.bounds,
    title: 'DrumVis',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    icon: ICON,
    webPreferences: WEB_PREFS,
  });
  if (place.fullscreen) win.setFullScreen(true);
  win.loadFile(INDEX);
  bindWindow(win);
  // The coach's pop-out window is the only window the page may open; other links go to the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isCoachUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          ...coachPlacement(), title: 'DrumVis – Rudiment Coach', backgroundColor: '#0b0916', autoHideMenuBar: true, icon: ICON, webPreferences: WEB_PREFS,
        },
      };
    }
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('did-create-window', (child) => {
    coachWin = child;
    child.setMenu(null);
    bindWindow(child, isCoachUrl);
    child.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    child.on('close', () => { try { fs.writeFileSync(coachFile(), JSON.stringify({ bounds: child.getNormalBounds() })); } catch (e) { /* ignore */ } });
    child.on('closed', () => { if (coachWin === child) coachWin = null; });
  });
  win.on('close', saveState);
  // closing the visuals closes the coach window too
  win.on('closed', () => { win = null; if (coachWin && !coachWin.isDestroyed()) coachWin.close(); });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(ALLOWED.has(permission)));
  session.defaultSession.setPermissionCheckHandler((wc, permission) => ALLOWED.has(permission));
  // "System audio": answer the page's screen-share request ourselves with the PC's own sound output
  // (Windows loopback), so there is no picker. The page throws the video away and only analyses the sound.
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] })
      .then((sources) => cb(sources.length ? { video: sources[0], audio: 'loopback' } : {}))
      .catch(() => cb({}));
  }, { useSystemPicker: false });
  powerSaveBlocker.start('prevent-display-sleep');
  createWindow();
});

app.on('window-all-closed', () => app.quit());
