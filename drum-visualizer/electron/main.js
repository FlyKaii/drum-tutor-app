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
let win = null;

function loadState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return null; }
}
function saveState() {
  if (!win) return;
  try {
    fs.writeFileSync(stateFile(), JSON.stringify({ bounds: win.getNormalBounds(), fullscreen: win.isFullScreen() }));
  } catch (e) { /* ignore */ }
}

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
  if (saved && saved.bounds) {
    const b = saved.bounds;
    const onScreen = displays.some((d) => {
      const a = d.bounds;
      return b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y;
    });
    if (onScreen) return saved;
  }
  const primary = screen.getPrimaryDisplay();
  const external = displays.find((d) => d.id !== primary.id);
  return { bounds: centeredOn(external || primary), fullscreen: false };
}

// F9: hop the window to the next display (and go fullscreen there).
function moveToNextDisplay() {
  const displays = screen.getAllDisplays();
  if (displays.length < 2) return;
  const cur = screen.getDisplayMatching(win.getBounds());
  const next = displays[(displays.findIndex((d) => d.id === cur.id) + 1) % displays.length];
  const wasFs = win.isFullScreen();
  const go = () => { win.setBounds(centeredOn(next)); win.setFullScreen(true); };
  if (wasFs) { win.once('leave-full-screen', () => setTimeout(go, 50)); win.setFullScreen(false); } else go();
}

function createWindow() {
  const place = initialPlacement();
  win = new BrowserWindow({
    ...place.bounds,
    title: 'DrumVis',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  if (place.fullscreen) win.setFullScreen(true);
  win.loadFile(path.join(__dirname, '..', 'index.html'));

  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.key === 'F9') { moveToNextDisplay(); e.preventDefault(); }
    else if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      win.webContents.toggleDevTools(); e.preventDefault();
    }
  });
  // Links (e.g. in the README) open in the normal browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('close', saveState);
  win.on('closed', () => (win = null));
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
