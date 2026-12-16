/* =========================================================
   Tangerine Notes — app logic
   Everything is stored in this browser (localStorage).
   ========================================================= */
'use strict';

/* ---------------- tiny helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const isMac = /Mac|iPhone|iPad|iPod/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent);
const MOD = isMac ? '\u2325' : 'Alt';

/* ---------------- icons (inline SVG, no emoji) ---------------- */
const ICONS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  plusCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  archive: '<rect x="3" y="4" width="18" height="4.5" rx="1.2"/><path d="M5 8.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8.5M10 12.5h4"/>',
  folder: '<path d="M3.5 18.5V6a1.5 1.5 0 0 1 1.5-1.5h4.3l2 2.5H19a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
  folderOpen: '<path d="M3.5 18V6a1.5 1.5 0 0 1 1.5-1.5h4.3l2 2.5H18a1.5 1.5 0 0 1 1.5 1.5V10"/><path d="M3.5 18l2.3-6.6A1.5 1.5 0 0 1 7.2 10.4H20.6a1 1 0 0 1 .95 1.3L19.6 18.9a1.5 1.5 0 0 1-1.42 1.1H5a1.5 1.5 0 0 1-1.5-2z"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17.5 5.5l3 3M15 8l2.2 2.2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  help: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.6"/><path d="m5.6 5.6 3.9 3.9M14.5 14.5l3.9 3.9M14.5 9.5l3.9-3.9M5.6 18.4l3.9-3.9"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  pencil: '<path d="M16.5 3.5a2.6 2.6 0 0 1 3.7 3.7L7.5 19.9 3 21l1.1-4.5z"/><path d="m14.5 5.5 4 4"/>',
  chevUp: '<path d="m6 15 6-6 6 6"/>',
  chevDown: '<path d="m6 9 6 6 6-6"/>',
  chevLeft: '<path d="m15 6-6 6 6 6"/>',
  chevRight: '<path d="m9 6 6 6-6 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M18 7l-.9 12.1a2 2 0 0 1-2 1.9H8.9a2 2 0 0 1-2-1.9L6 7M10 11v6M14 11v6"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.4 5.2A9.7 9.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 3.9M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  home: '<path d="M3.5 10.5 12 4l8.5 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z"/>',
  bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
  italic: '<path d="M19 4h-9M14 20H5M15 4 9 20"/>',
  underline: '<path d="M6 4v6a6 6 0 0 0 12 0V4M4 21h16"/>',
  strike: '<path d="M16 5.5A4 4 0 0 0 12.5 4h-1A3.5 3.5 0 0 0 8 7.5c0 1.6 1 2.6 2.5 3.2M4 12h16M14.5 14.5c1.3.6 2 1.6 2 3a3.5 3.5 0 0 1-3.5 3.5h-1.5A4.5 4.5 0 0 1 7.5 18.5"/>',
  heading: '<path d="M6 4v16M18 4v16M6 12h12"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 19V7.5A1.5 1.5 0 0 1 5.5 6H10"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  refresh: '<path d="M20.5 12a8.5 8.5 0 0 1-14.6 5.9L3.5 15.5M3.5 20.5v-5h5M3.5 12A8.5 8.5 0 0 1 18.1 6.1l2.4 2.4M20.5 3.5v5h-5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>',
  upload: '<path d="M12 20V9M7 13.5l5-5 5 5M4.5 4h15"/>',
  type: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.5-4-8.2-9-8.2z"/><circle cx="7.5" cy="11.5" r="1.2"/><circle cx="10.5" cy="7.5" r="1.2"/><circle cx="15" cy="8" r="1.2"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.5-3.8 4.6-5.5 8-5.5s6.5 1.7 8 5.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M7.5 14h9"/>',
  unlink: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/><path d="M3 3l18 18"/>',
};
const icon = (name, cls = '') =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------------- fonts & theme options ---------------- */
const UI_FONTS = [
  { id: 'nunito', name: 'Nunito', family: 'Nunito', q: 'Nunito:wght@400;500;600;700;800;900', desc: 'Rounded & friendly' },
  { id: 'quicksand', name: 'Quicksand', family: 'Quicksand', q: 'Quicksand:wght@400;500;600;700', desc: 'Light & airy' },
  { id: 'fredoka', name: 'Fredoka', family: 'Fredoka', q: 'Fredoka:wght@400;500;600;700', desc: 'Bubbly & bold' },
  { id: 'baloo', name: 'Baloo 2', family: 'Baloo 2', q: 'Baloo+2:wght@400;500;600;700;800', desc: 'Bouncy & warm' },
  { id: 'varela', name: 'Varela Round', family: 'Varela Round', q: 'Varela+Round', desc: 'Clean & soft' },
  { id: 'comfortaa', name: 'Comfortaa', family: 'Comfortaa', q: 'Comfortaa:wght@400;500;600;700', desc: 'Geometric & playful' },
];
const NOTE_FONTS = [
  { id: 'ui', name: 'Match interface', family: null, scale: 1, desc: 'Same as the app font' },
  { id: 'patrick', name: 'Patrick Hand', family: 'Patrick Hand', q: 'Patrick+Hand', scale: 1.08, desc: 'Neat handwriting' },
  { id: 'caveat', name: 'Caveat', family: 'Caveat', q: 'Caveat:wght@400;600;700', scale: 1.28, desc: 'Quick pen notes' },
  { id: 'kalam', name: 'Kalam', family: 'Kalam', q: 'Kalam:wght@400;700', scale: 1, desc: 'Felt-tip marker' },
  { id: 'gaegu', name: 'Gaegu', family: 'Gaegu', q: 'Gaegu:wght@400;700', scale: 1.2, desc: 'Cute crayon' },
  { id: 'delius', name: 'Delius', family: 'Delius', q: 'Delius', scale: 1, desc: 'Soft & chunky' },
  { id: 'comicneue', name: 'Comic Neue', family: 'Comic Neue', q: 'Comic+Neue:wght@400;700', scale: 1.05, desc: 'Comic, but grown-up' },
  { id: 'shortstack', name: 'Short Stack', family: 'Short Stack', q: 'Short+Stack', scale: .94, desc: 'Playful print' },
  { id: 'sniglet', name: 'Sniglet', family: 'Sniglet', q: 'Sniglet:wght@400;800', scale: 1.02, desc: 'Puffy & round' },
];
const ACCENTS = [
  { id: 'tangerine', name: 'Tangerine', color: '#FF8A1F' },
  { id: 'apricot', name: 'Apricot', color: '#FFA33A' },
  { id: 'burnt', name: 'Burnt orange', color: '#E8681A' },
  { id: 'coral', name: 'Coral', color: '#FF7148' },
];
const FOLDER_COLORS = ['#FF8A1F', '#FFB020', '#F2C94C', '#FF6B4A', '#F25C7A', '#B57BFF', '#6C8CFF', '#3FB5E8', '#2EC4A6', '#6BCB5A', '#A0826D', '#5B6170'];
const NOTE_COLORS = ['#FFE2C4', '#FFD7CC', '#FDE1EC', '#E8DCFF', '#DCE8FF', '#D6F1E8', '#EEF5C9', '#F1EBE3'];

const loadedFonts = new Set();
function loadFont(f) {
  if (!f || !f.q || loadedFonts.has(f.q)) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?family=${f.q}&display=swap`;
  l.onload = () => requestAnimationFrame(() => $$('.seg').forEach(placePill));
  document.head.appendChild(l);
  loadedFonts.add(f.q);
}

/* ---------------- document types ---------------- */
const DOC_TYPES = {
  excel: { label: 'Excel', color: '#1E9E5A', exts: ['xls', 'xlsx', 'xlsm', 'xlsb', 'xltx', 'csv'], scheme: 'ms-excel' },
  word: { label: 'Word', color: '#2F6FE4', exts: ['doc', 'docx', 'docm', 'dotx', 'rtf', 'odt'], scheme: 'ms-word' },
  powerpoint: { label: 'PowerPoint', color: '#E2622D', exts: ['ppt', 'pptx', 'pptm', 'ppsx', 'potx'], scheme: 'ms-powerpoint' },
  pdf: { label: 'PDF', color: '#E5484D', exts: ['pdf'] },
  image: { label: 'Image', color: '#9B6BF2', exts: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'heic', 'bmp'] },
  text: { label: 'Text', color: '#5B7083', exts: ['txt', 'md', 'json', 'xml', 'log'] },
  app: { label: 'App', color: '#4B443D', exts: ['exe', 'app', 'lnk', 'bat', 'cmd', 'msi', 'dmg', 'url'] },
  folder: { label: 'Folder', color: '#F5A623', exts: [] },
  web: { label: 'Web link', color: '#3FB5E8', exts: [] },
  other: { label: 'File', color: '#8F877E', exts: [] },
};
const cleanPath = p => String(p || '').trim().replace(/^["']+|["']+$/g, '').trim();
const isWebUrl = p => /^https?:\/\//i.test(cleanPath(p));
function fileName(p) {
  const s = cleanPath(p).replace(/[\\/]+$/, '');
  if (isWebUrl(s)) {
    try { const u = new URL(s); return decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || u.hostname); } catch (e) { /* fall through */ }
  }
  return s.split(/[\\/]/).pop() || s;
}
function extOf(p) { const m = fileName(p).match(/\.([a-z0-9]{1,6})$/i); return m ? m[1].toLowerCase() : ''; }
function docType(p) {
  const e = extOf(p);
  for (const [id, t] of Object.entries(DOC_TYPES)) if (t.exts.includes(e)) return { id, ...t, ext: e };
  if (isWebUrl(p)) return { id: 'web', ...DOC_TYPES.web, ext: 'url' };
  if (!e || /[\\/]$/.test(cleanPath(p))) return { id: 'folder', ...DOC_TYPES.folder, ext: 'dir' };
  return { id: 'other', ...DOC_TYPES.other, ext: e };
}
function toFileUrl(p) {
  p = cleanPath(p);
  if (/^[a-z][a-z0-9+.-]+:\/\//i.test(p)) return p; // already a URL (http, https, file)
  let s = p.replace(/\\/g, '/');
  const enc = x => x.split('/').map(seg => encodeURIComponent(seg).replace(/%3A/gi, ':')).join('/');
  if (s.startsWith('//')) return 'file:' + enc(s);                 // \\server\share\file
  if (/^[a-zA-Z]:\//.test(s)) return 'file:///' + enc(s);          // C:\Users\...
  if (!s.startsWith('/')) s = '/' + s;
  return 'file://' + enc(s);                                       // /Users/...
}
function parentPath(p) {
  const s = cleanPath(p).replace(/[\\/]+$/, '');
  const i = Math.max(s.lastIndexOf('/'), s.lastIndexOf('\\'));
  return i > 0 ? s.slice(0, i + 1) : s;
}
const prefKey = p => cleanPath(p).toLowerCase();

/* ---------------- state ---------------- */
const STORE_KEY = 'tangerine-notes:v1';
let storageOk = true;

function defaultSettings() {
  return { name: 'Your Name', workspace: 'Tangerine', uiFont: 'nunito', noteFont: 'patrick', noteSize: 17, accent: 'tangerine', blurPw: false, reduceMotion: false, autoLock: 15 };
}
function seedState() {
  const now = Date.now(), min = 60e3, h = 60 * min, d = 24 * h;
  const F = (name, color, ago) => ({ id: uid(), name, color, createdAt: now - ago, openedAt: now - ago });
  const folders = [
    F('Bucket List', '#FF8A1F', 9 * d), F('Finances', '#FFB020', 8 * d), F('Travel Plans', '#3FB5E8', 7 * d),
    F('Shopping', '#F25C7A', 6 * d), F('Personal', '#B57BFF', 5 * d), F('Work', '#2EC4A6', 4 * d), F('Projects', '#6C8CFF', 3 * d),
  ];
  const [bucket, finances, travel, shopping, personal, work, projects] = folders;
  const pwId = uid();
  const N = (title, folder, body, ago, color = null) => ({ id: uid(), title, folderId: folder.id, body, color, createdAt: now - ago - h, updatedAt: now - ago, archived: false });
  const notes = [
    N('Home Wi-Fi', personal,
      `<div>Network name: Orange-Grove-5G</div><div>Password: <span class="pw-chip" data-pw="${pwId}" contenteditable="false">sunny-Orange-42!</span></div><div><br></div><div>Router lives behind the TV. Reset button is on the back.</div><div>Try deleting the highlighted password above and check the Passwords page.</div>`,
      25 * min, '#FFE2C4'),
    N('Reminders', work, '<div>Dentist appointment on Tuesday</div><div>Submit report by end of the day</div><div>Send email to boss</div>', 2 * h, '#E8DCFF'),
    N('Random Thoughts', personal, '<div>"Success is a journey, not a destination."</div><div>"Try a new recipe this weekend!"</div><div>"Don\'t forget to water the plants."</div>', 3 * h, '#EEF5C9'),
    N('Weekly groceries', shopping, '<ul><li>Oat milk</li><li>Tangerines (obviously)</li><li>Sourdough</li><li>Coffee beans</li></ul>', 5 * h),
    N('Books to Read', bucket, '<ul><li>The Power of Habit by Charles Duhigg</li><li>Atomic Habits by James Clear</li><li>The Alchemist by Paulo Coelho</li></ul>', 2 * d, '#FFD7CC'),
    N('Q1 budget review', finances, '<div>Compare actuals against the forecast.</div><div>Link the spreadsheet here with the <b>Link file</b> button.</div>', 4 * d),
    N('Japan trip ideas', travel, '<div>Kyoto in early April for the blossoms.</div><div>Book the ryokan before February.</div>', 11 * d),
    N('Launch checklist', projects, '<ul><li>Final copy review</li><li>Screenshots</li><li>Press kit</li></ul>', 20 * d),
  ];
  const passwords = [{ id: pwId, title: 'Home Wi-Fi', value: 'sunny-Orange-42!', username: 'Orange-Grove-5G', url: '', origin: 'note', createdAt: now - 25 * min, updatedAt: now - 25 * min }];
  return { v: 1, folders, notes, passwords, docs: [], openPrefs: {}, settings: defaultSettings(), prefs: { noteFilter: 'all', folderFilter: 'all', foldersCollapsed: false } };
}
function migrate(s) {
  const base = seedState();
  s.folders = Array.isArray(s.folders) ? s.folders : [];
  s.notes = Array.isArray(s.notes) ? s.notes : [];
  s.passwords = Array.isArray(s.passwords) ? s.passwords : [];
  s.docs = Array.isArray(s.docs) ? s.docs : [];
  s.openPrefs = s.openPrefs && typeof s.openPrefs === 'object' ? s.openPrefs : {};
  s.settings = { ...defaultSettings(), ...(s.settings || {}) };
  s.prefs = { ...base.prefs, ...(s.prefs || {}) };
  s.notes.forEach(n => { n.title = n.title || ''; n.body = n.body || ''; n.updatedAt = n.updatedAt || Date.now(); n.createdAt = n.createdAt || n.updatedAt; });
  return s;
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) { const d = JSON.parse(raw); if (d && d.enc !== 1) return migrate(d); }
  } catch (e) { storageOk = false; }
  return null;
}

/* ----- master password: AES-256-GCM, key from PBKDF2-SHA256 ----- */
const cryptoOk = !!(window.crypto && crypto.subtle && window.isSecureContext !== false);
const KDF_ITER = 310000;
const vault = { key: null, salt: null, iter: KDF_ITER, hint: '', locked: false };
const te = new TextEncoder(), td = new TextDecoder();
function b64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const unb64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
async function deriveKey(pw, salt, iter) {
  const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function buildEnvelope(json) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, vault.key, te.encode(json));
  const st = state && state.settings ? state.settings : {};
  return { enc: 1, v: 1, kdf: 'PBKDF2-SHA256', iter: vault.iter, salt: b64(vault.salt), iv: b64(iv), ct: b64(ct), hint: vault.hint || '',
    look: { accent: st.accent, uiFont: st.uiFont, workspace: st.workspace } };
}
/* Throws if the password is wrong (AES-GCM refuses to decrypt). */
async function openEnvelope(env, pw) {
  const salt = unb64(env.salt);
  const key = await deriveKey(pw, salt, env.iter || KDF_ITER);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(env.iv) }, key, unb64(env.ct));
  return { data: JSON.parse(td.decode(pt)), key, salt, iter: env.iter || KDF_ITER };
}
function readEnvelope() {
  try { const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); return d && d.enc === 1 ? d : null; } catch (e) { return null; }
}

let writeChain = Promise.resolve();
function persist() {
  if (!state || vault.locked) return writeChain;
  const json = JSON.stringify(state);
  const key = vault.key;
  writeChain = writeChain.then(async () => {
    const out = key ? JSON.stringify(await buildEnvelope(json)) : json;
    localStorage.setItem(STORE_KEY, out);
    storageOk = true;
  }).catch(() => { storageOk = false; });
  return writeChain;
}
let saveTimer = null;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 120); }
window.addEventListener('beforeunload', persist);
window.addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });

let state = null;
const ui = { view: 'home', folderId: null, search: '', pwQuery: '', pwFilter: 'all', docFilter: 'all', docQuery: '', revealed: new Set(), flashPw: null };
const trash = new Map(); // passwords removed this session (so undo can bring them back)

/* ---------------- lookups ---------------- */
const noteById = id => state.notes.find(n => n.id === id);
const folderById = id => state.folders.find(f => f.id === id);
const pwById = id => state.passwords.find(p => p.id === id);
const docById = id => state.docs.find(d => d.id === id);
const activeNotes = () => state.notes.filter(n => !n.archived);
const byUpdated = (a, b) => b.updatedAt - a.updatedAt;
const folderColor = n => (folderById(n.folderId) || {}).color || '#FF8A1F';
const tileColor = n => n.color || `color-mix(in srgb, ${folderColor(n)} 20%, #fff)`;
const initials = name => {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  if (w.length === 1) return w[0].slice(0, 2).replace(/^./, c => c.toUpperCase());
  return (w[0][0] + w[1][0]).toUpperCase();
};
const tpl = document.createElement('template');
function htmlToText(html) {
  tpl.innerHTML = String(html || '').replace(/<(br|\/div|\/p|\/li|\/h\d|\/blockquote)[^>]*>/gi, '$&\n');
  return tpl.content.textContent;
}
const countPw = n => (n.body.match(/data-pw="/g) || []).length;
const countFiles = n => (n.body.match(/class="file-chip"/g) || []).length;
const mask = s => '\u2022'.repeat(Math.max(6, Math.min(String(s).length, 14)));

/* ---------------- time formatting ---------------- */
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
function fmtTime(ts) {
  const d = new Date(ts), now = new Date();
  if (sameDay(d, now)) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if ((now - d) / 864e5 < 6) return d.toLocaleDateString([], { weekday: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
function fmtRel(ts) {
  const s = (Date.now() - ts) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 172800) return 'yesterday';
  return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
}
function inRange(ts, f) {
  const d = new Date(ts), now = new Date();
  if (f === 'today') return sameDay(d, now);
  if (f === 'week') {
    const start = new Date(now); start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((now.getDay() + 6) % 7)); // Monday
    return d >= start;
  }
  if (f === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  return true;
}

/* ---------------- settings ---------------- */
function applySettings() {
  const s = state.settings, root = document.documentElement.style;
  const uf = UI_FONTS.find(f => f.id === s.uiFont) || UI_FONTS[0];
  loadFont(uf);
  root.setProperty('--font-ui', `'${uf.family}', ui-rounded, system-ui, -apple-system, 'Segoe UI', sans-serif`);
  const nf = NOTE_FONTS.find(f => f.id === s.noteFont) || NOTE_FONTS[0];
  if (nf.family) { loadFont(nf); root.setProperty('--font-note', `'${nf.family}', var(--font-ui)`); }
  else root.setProperty('--font-note', 'var(--font-ui)');
  root.setProperty('--note-scale', nf.scale || 1);
  root.setProperty('--note-size', (s.noteSize || 17) + 'px');
  const ac = ACCENTS.find(a => a.id === s.accent) || ACCENTS[0];
  root.setProperty('--accent', ac.color);
  document.body.classList.toggle('blur-pw', !!s.blurPw);
  document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
  $('#brand-workspace').textContent = s.workspace || 'Tangerine';
  $('#brand-name').textContent = s.name || '';
  document.title = `${s.workspace || 'Tangerine'} Notes`;
}

/* =========================================================
   Password <-> note linking
   ========================================================= */
function collectRefs() {
  const refs = new Map();
  for (const n of state.notes) {
    for (const m of n.body.matchAll(/data-pw="([\w-]+)"/g)) {
      if (!refs.has(m[1])) refs.set(m[1], new Set());
      refs.get(m[1]).add(n.id);
    }
  }
  return refs;
}
/* Removes vault entries whose highlighted text no longer exists in any note,
   and restores entries whose highlight came back (undo / paste). */
function reconcile() {
  const refs = collectRefs();
  const removed = [], restored = [];
  state.passwords = state.passwords.filter(p => {
    if (p.origin === 'note' && !refs.has(p.id)) { trash.set(p.id, { ...p }); removed.push(p); return false; }
    return true;
  });
  for (const id of refs.keys()) {
    if (!pwById(id) && trash.has(id)) { const p = trash.get(id); trash.delete(id); state.passwords.push(p); restored.push(p); }
  }
  if (removed.length || restored.length) save();
  return { removed, restored };
}
/* Apply fn to the parsed body of every note; fn returns true if it changed something. */
const serialize = frag => Array.from(frag.childNodes).map(n => n.nodeType === 1 ? n.outerHTML : n.nodeType === 3 ? esc(n.nodeValue) : '').join('');
function rewriteNotes(fn) {
  for (const n of state.notes) {
    if (ed.note === n) {
      const b = $('#ed-body');
      if (fn(b, n)) n.body = b.innerHTML;
      continue;
    }
    if (!/data-pw=|file-chip/.test(n.body)) continue;
    const t = document.createElement('template');
    t.innerHTML = n.body;
    if (fn(t.content, n)) n.body = serialize(t.content);
  }
}
function unwrapChips(pwId) {
  rewriteNotes(root => {
    const cs = root.querySelectorAll(`.pw-chip[data-pw="${pwId}"]`);
    cs.forEach(c => c.replaceWith(document.createTextNode(c.textContent)));
    return cs.length > 0;
  });
}
function setChipValues(pwId, value) {
  rewriteNotes(root => {
    let changed = false;
    root.querySelectorAll(`.pw-chip[data-pw="${pwId}"]`).forEach(c => { if (c.textContent !== value) { c.textContent = value; changed = true; } });
    return changed;
  });
}
/* Unwrap highlights that have no saved entry at all (e.g. after an import). */
function cleanupOrphans() {
  rewriteNotes(root => {
    let changed = false;
    root.querySelectorAll('.pw-chip').forEach(c => { if (!pwById(c.dataset.pw)) { c.replaceWith(document.createTextNode(c.textContent)); changed = true; } });
    return changed;
  });
}
function fileChipHtml(title, path) {
  const t = docType(path);
  return `<a class="file-chip" contenteditable="false" href="#" data-path="${esc(cleanPath(path))}" data-title="${esc(title)}" data-label="${esc(fileName(path))}" style="--dc:${t.color}">${esc(title)}</a>`;
}
/* Keep chips tidy after the browser edits the DOM. Only touches what differs (keeps undo happy). */
function normalizeChips(root) {
  root.querySelectorAll('.pw-chip').forEach(c => {
    if (c.getAttribute('style')) c.removeAttribute('style');
    if (c.getAttribute('contenteditable') !== 'false') c.setAttribute('contenteditable', 'false');
    const p = pwById(c.dataset.pw) || trash.get(c.dataset.pw);
    if (p) {
      const label = p.title;
      if (c.dataset.label !== label) c.dataset.label = label;
      if (c.textContent !== p.value) c.textContent = p.value;
    }
  });
  root.querySelectorAll('.file-chip').forEach(c => {
    const want = `--dc:${docType(c.dataset.path).color}`;
    if (c.getAttribute('style') !== want) c.setAttribute('style', want);
    if (c.getAttribute('contenteditable') !== 'false') c.setAttribute('contenteditable', 'false');
  });
  // browser sometimes nests font/span wrappers inside chips
  root.querySelectorAll('.pw-chip *, .file-chip *').forEach(x => x.replaceWith(document.createTextNode(x.textContent)));
}

/* =========================================================
   Rendering
   ========================================================= */
function segmented(name, options, value) {
  return `<div class="seg no-anim" data-seg="${name}" role="tablist">${options.map(([v, l]) =>
    `<button class="seg-btn ${v === value ? 'on' : ''}" data-action="seg" data-value="${v}" role="tab">${l}</button>`).join('')}<span class="seg-pill"></span></div>`;
}
function placePill(seg) {
  const on = $('.seg-btn.on', seg), pill = $('.seg-pill', seg);
  if (!on || !pill) return;
  pill.style.width = on.offsetWidth + 'px';
  pill.style.transform = `translateX(${on.offsetLeft - 5}px)`;
  pill.style.left = '5px';
}
function initCarousel(c) {
  const t = $('.track', c);
  if (!t) return;
  const upd = () => {
    const max = t.scrollWidth - t.clientWidth;
    c.classList.toggle('can-prev', t.scrollLeft > 4);
    c.classList.toggle('can-next', t.scrollLeft < max - 4);
  };
  if (!t.dataset.bound) { t.addEventListener('scroll', upd, { passive: true }); t.dataset.bound = '1'; }
  upd();
}

function folderSvg(name) {
  return `<svg viewBox="0 0 88 74" aria-hidden="true">
    <path class="f-back" d="M6 8a6 6 0 0 1 6-6h17.5a6 6 0 0 1 4.4 1.9L39 9.5h37a6 6 0 0 1 6 6V34H6z"/>
    <rect class="f-paper2" x="15" y="12" width="58" height="30" rx="4"/>
    <rect class="f-paper" x="10" y="17" width="68" height="30" rx="4"/>
    <g class="f-front"><rect class="f-body" x="2" y="22" width="84" height="52" rx="12"/><rect class="f-shine" x="10" y="27" width="68" height="3" rx="1.5"/>
    <text class="f-text" x="44" y="58" text-anchor="middle">${esc(name)}</text></g></svg>`;
}
const folderIcon = (name, color, size = '') => `<span class="folder-ico ${size}" style="--fc:${color}">${folderSvg(initials(name))}</span>`;

function docIcon(path, size = '') {
  const t = docType(path);
  const ext = (t.ext || '').slice(0, 4).toUpperCase();
  return `<span class="doc-ico ${size}" style="--dc:${t.color}"><svg viewBox="0 0 70 84" aria-hidden="true">
    <path class="doc-page" d="M10 0h36l24 24v50a10 10 0 0 1-10 10H10A10 10 0 0 1 0 74V10A10 10 0 0 1 10 0z"/>
    <path class="doc-fold" d="M46 0l24 24H54a8 8 0 0 1-8-8z"/>
    <path class="doc-lines" d="M14 30h26M14 40h40"/></svg><span class="doc-ext">${esc(ext)}</span></span>`;
}

function noteCard(n, i = 0) {
  const f = folderById(n.folderId);
  const pw = countPw(n), files = countFiles(n);
  return `<article class="note-card" style="--i:${i};--tile:${tileColor(n)};--fc:${folderColor(n)}" data-action="open-note" data-id="${n.id}" tabindex="0" aria-label="${esc(n.title || 'Untitled note')}">
    <div class="note-tile">
      <div class="tile-top"><span class="tile-folder"><i></i>${esc(f ? f.name : 'Unfiled')}</span><span class="tile-time">${fmtTime(n.updatedAt)}</span></div>
      <h3 class="tile-title ${n.title ? '' : 'untitled'}">${esc(n.title || 'Untitled note')}</h3>
      <div class="tile-bottom">
        <div class="tile-badges">${pw ? `<span class="badge" title="Saved passwords">${icon('lock')}${pw}</span>` : ''}${files ? `<span class="badge" title="Linked files">${icon('link')}${files}</span>` : ''}</div>
        <span class="tile-edit">${icon('pencil')}</span>
      </div>
    </div>
  </article>`;
}
function emptyState(ic, title, text, btn = '') {
  return `<div class="empty"><div class="empty-ico">${icon(ic)}</div><h3>${title}</h3><p>${text}</p>${btn}</div>`;
}

/* ----- Home ----- */
function notesTrackHtml() {
  const f = state.prefs.noteFilter;
  const list = activeNotes().filter(n => inRange(n.updatedAt, f)).sort(byUpdated);
  if (!list.length) {
    const label = { today: 'today', week: 'this week', month: 'this month' }[f];
    return emptyState('pencil', label ? `Nothing edited ${label}` : 'No notes yet', label ? 'Notes you write or edit will show up here.' : 'Create your first note to get started.',
      `<button class="btn primary" data-action="new-note">${icon('plus')}Create note</button>`);
  }
  return list.map(noteCard).join('') + `<button class="add-card" style="--i:${list.length}" data-action="new-note"><span class="plus">${icon('plus')}</span>New note</button>`;
}
function folderStats(f) {
  const ns = activeNotes().filter(n => n.folderId === f.id);
  return { count: ns.length, last: ns.reduce((m, n) => Math.max(m, n.updatedAt), 0) };
}
function foldersTrackHtml() {
  let list = state.folders.slice();
  const ff = state.prefs.folderFilter;
  if (ff === 'recent') list.sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));
  if (ff === 'modified') list.sort((a, b) => folderStats(b).last - folderStats(a).last);
  return list.map((f, i) => {
    const c = folderStats(f).count;
    return `<button class="folder-tile" style="--fc:${f.color};--i:${i}" data-action="open-folder" data-id="${f.id}">
      ${folderIcon(f.name, f.color)}<span class="folder-name">${esc(f.name)}</span><span class="folder-count">${plural(c, 'note')}</span></button>`;
  }).join('') + `<button class="folder-tile add" style="--fc:#ccc;--i:${list.length}" data-action="new-folder">
      <span class="folder-ico">${folderSvg('+')}</span><span class="folder-name">New folder</span><span class="folder-count">Pick a colour</span></button>`;
}
function viewHome() {
  return `<section>
      <div class="sec-head"><h1>My Notes</h1>${segmented('noteFilter', [['today', 'Today'], ['week', 'This Week'], ['month', 'This Month'], ['all', 'All']], state.prefs.noteFilter)}</div>
      <div class="carousel" id="notes-car">
        <button class="car-btn prev" data-action="car" data-dir="-1" aria-label="Scroll left">${icon('chevLeft')}</button>
        <div class="track" id="notes-track">${notesTrackHtml()}</div>
        <button class="car-btn next" data-action="car" data-dir="1" aria-label="Scroll right">${icon('chevRight')}</button>
      </div>
    </section>
    <div class="section-divider"></div>
    <section>
      <div class="sec-head"><h1>Recent Folders</h1>${segmented('folderFilter', [['all', 'All'], ['recent', 'Recent'], ['modified', 'Last modified']], state.prefs.folderFilter)}</div>
      <div class="carousel" id="folders-car">
        <button class="car-btn prev" data-action="car" data-dir="-1" aria-label="Scroll left">${icon('chevLeft')}</button>
        <div class="track folder-track" id="folders-track">${foldersTrackHtml()}</div>
        <button class="car-btn next" data-action="car" data-dir="1" aria-label="Scroll right">${icon('chevRight')}</button>
      </div>
    </section>`;
}

/* ----- Folder ----- */
function viewFolder() {
  const unfiled = ui.folderId === 'unfiled';
  const f = unfiled ? null : folderById(ui.folderId);
  if (!unfiled && !f) { ui.view = 'home'; return viewHome(); }
  const notes = activeNotes().filter(n => unfiled ? !folderById(n.folderId) : n.folderId === f.id).sort(byUpdated);
  const last = notes[0] ? notes[0].updatedAt : 0;
  return `<div class="page-head">
      <div class="ph-left">
        <button class="back-btn" data-action="go" data-view="home" aria-label="Back">${icon('chevLeft')}</button>
        ${f ? folderIcon(f.name, f.color, 'lg') : ''}
        <div><h1>${esc(f ? f.name : 'Unfiled')}</h1><p class="sub">${plural(notes.length, 'note')}${last ? ' \u00b7 updated ' + fmtRel(last) : ''}</p></div>
      </div>
      <div class="ph-actions">
        ${f ? `<button class="btn ghost" data-action="edit-folder" data-id="${f.id}">${icon('palette')}Edit folder</button>` : ''}
        <button class="btn primary" data-action="new-note" data-folder="${f ? f.id : ''}">${icon('plus')}New note</button>
      </div>
    </div>
    <div class="note-grid">${notes.length ? notes.map(noteCard).join('') : ''}</div>
    ${notes.length ? '' : emptyState('folder', 'This folder is empty', 'Notes you add to this folder will appear here.', `<button class="btn primary" data-action="new-note" data-folder="${f ? f.id : ''}">${icon('plus')}New note</button>`)}`;
}

/* ----- Search ----- */
function hl(text, q) {
  const t = esc(text);
  if (!q) return t;
  const re = new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
  return t.replace(re, m => `<mark>${m}</mark>`);
}
function searchResultsHtml() {
  const q = ui.search.trim().toLowerCase();
  if (!q) {
    const recent = activeNotes().sort(byUpdated).slice(0, 8);
    return `<div class="result-group"><h2>Recently edited</h2><div class="note-grid">${recent.map(noteCard).join('')}</div></div>`;
  }
  const notes = state.notes.filter(n => !n.archived && (n.title.toLowerCase().includes(q) || htmlToText(n.body).toLowerCase().includes(q))).sort(byUpdated);
  const pws = state.passwords.filter(p => (p.title + ' ' + (p.username || '') + ' ' + (p.url || '')).toLowerCase().includes(q));
  const docs = state.docs.filter(d => (d.title + ' ' + d.path).toLowerCase().includes(q));
  const folders = state.folders.filter(f => f.name.toLowerCase().includes(q));
  if (!notes.length && !pws.length && !docs.length && !folders.length) {
    return emptyState('search', 'No matches', `Nothing found for \u201c${esc(ui.search.trim())}\u201d. Try a different word.`);
  }
  let out = '';
  if (notes.length) out += `<div class="result-group"><h2>Notes \u00b7 ${notes.length}</h2><div class="note-grid">${notes.map(noteCard).join('')}</div></div>`;
  if (folders.length) out += `<div class="result-group"><h2>Folders</h2><div class="mini-list">${folders.map((f, i) =>
    `<button class="mini-item" style="--i:${i}" data-action="open-folder" data-id="${f.id}">${folderIcon(f.name, f.color, 'lg')}<span class="mi-text"><strong>${hl(f.name, q)}</strong><small>${plural(folderStats(f).count, 'note')}</small></span></button>`).join('')}</div></div>`;
  if (pws.length) out += `<div class="result-group"><h2>Passwords</h2><div class="mini-list">${pws.map((p, i) =>
    `<button class="mini-item" style="--i:${i}" data-action="goto-pw" data-id="${p.id}"><span class="pw-avatar">${esc(initials(p.title).slice(0, 1))}</span><span class="mi-text"><strong>${hl(p.title, q)}</strong><small>${esc(p.username || 'No username')}</small></span></button>`).join('')}</div></div>`;
  if (docs.length) out += `<div class="result-group"><h2>Documents</h2><div class="mini-list">${docs.map((d, i) =>
    `<button class="mini-item" style="--i:${i}" data-action="open-doc" data-id="${d.id}">${docIcon(d.path, 'sm')}<span class="mi-text"><strong>${hl(d.title, q)}</strong><small>${esc(fileName(d.path))}</small></span></button>`).join('')}</div></div>`;
  return out;
}
function viewSearch() {
  return `<div class="page-head"><div><h1>Search</h1><p class="sub">Find notes, folders, passwords and documents</p></div></div>
    <div class="search-hero">${icon('search')}<input id="search-input" placeholder="Search everything\u2026" value="${esc(ui.search)}" autocomplete="off" spellcheck="false"></div>
    <div id="search-results">${searchResultsHtml()}</div>`;
}

/* ----- Archives ----- */
function viewArchives() {
  const list = state.notes.filter(n => n.archived).sort(byUpdated);
  return `<div class="page-head"><div><h1>Archives</h1><p class="sub">${plural(list.length, 'archived note')}. Archived notes keep their saved passwords.</p></div></div>
    ${list.length ? `<div class="note-grid">${list.map((n, i) => `<div class="arch-item">${noteCard(n, i)}
      <div class="arch-actions"><button class="btn ghost" data-action="unarchive" data-id="${n.id}">${icon('restore')}Restore</button><button class="btn danger" data-action="delete-note" data-id="${n.id}">${icon('trash')}Delete</button></div></div>`).join('')}</div>`
    : emptyState('archive', 'Nothing archived', 'Archive notes you want to keep but don\u2019t need every day. Open a note and press the archive button.')}`;
}

/* ----- Passwords ----- */
function pwListHtml() {
  const q = ui.pwQuery.trim().toLowerCase();
  const refs = collectRefs();
  let list = state.passwords.slice().sort((a, b) => a.title.localeCompare(b.title));
  if (ui.pwFilter !== 'all') list = list.filter(p => p.origin === ui.pwFilter);
  if (q) list = list.filter(p => (p.title + ' ' + (p.username || '') + ' ' + (p.url || '')).toLowerCase().includes(q));
  if (!list.length) {
    return state.passwords.length
      ? emptyState('search', 'No matching passwords', 'Try another search or filter.')
      : emptyState('key', 'No passwords yet', 'Highlight a password inside any note and press the key button, or add one here.', `<button class="btn primary" data-action="pw-add">${icon('plus')}Add password</button>`);
  }
  return list.map((p, i) => {
    const noteIds = [...(refs.get(p.id) || [])].map(noteById).filter(Boolean);
    const shown = ui.revealed.has(p.id);
    return `<div class="pw-row" id="pw-${p.id}" style="--i:${i}">
      <div class="pw-avatar">${esc(initials(p.title).slice(0, 1) || '?')}</div>
      <div class="pw-main">
        <div class="pw-title"><span>${esc(p.title)}</span><span class="tag ${p.origin}">${p.origin === 'note' ? 'From note' : 'Manual'}</span></div>
        <div class="pw-user">${p.username ? esc(p.username) : '<span class="faint">No username</span>'}${p.url ? ' \u00b7 ' + esc(p.url) : ''}</div>
      </div>
      <div class="pw-secret">
        <code class="pw-value">${shown ? esc(p.value) : mask(p.value)}</code>
        <button class="icon-btn" data-action="pw-reveal" data-id="${p.id}" title="${shown ? 'Hide' : 'Show'}">${icon(shown ? 'eyeOff' : 'eye')}</button>
        <button class="icon-btn" data-action="pw-copy" data-id="${p.id}" title="Copy">${icon('copy')}</button>
      </div>
      <div class="pw-refs">${noteIds.length ? `<span class="lbl">In</span>` + noteIds.map(n =>
        `<button class="ref-chip" style="--fc:${folderColor(n)}" data-action="pw-goto-note" data-note="${n.id}" data-pw="${p.id}" title="Open note"><i></i><span>${esc(n.title || 'Untitled note')}</span></button>`).join('')
        : `<span class="ref-none">Not in any note</span>`}</div>
      <div class="pw-actions">
        <button class="icon-btn" data-action="pw-edit" data-id="${p.id}" title="Edit">${icon('pencil')}</button>
        <button class="icon-btn danger" data-action="pw-delete" data-id="${p.id}" title="Delete">${icon('trash')}</button>
      </div>
    </div>`;
  }).join('');
}
function viewPasswords() {
  const n = state.passwords.length, fromNotes = state.passwords.filter(p => p.origin === 'note').length;
  return `<div class="page-head">
      <div><h1>Passwords</h1><p class="sub">${plural(n, 'password')} \u00b7 ${fromNotes} linked to notes \u00b7 kept in this browser only</p></div>
      <div class="ph-actions">
        <div class="search-field">${icon('search')}<input id="pw-search" placeholder="Search passwords" value="${esc(ui.pwQuery)}" autocomplete="off"></div>
        <button class="btn primary" data-action="pw-add">${icon('plus')}Add password</button>
      </div>
    </div>
    <div class="pw-intro">${segmented('pwFilter', [['all', 'All'], ['note', 'From notes'], ['manual', 'Added manually']], ui.pwFilter)}</div>
    <div class="pw-list" id="pw-list">${pwListHtml()}</div>`;
}

/* ----- Documents ----- */
const DOC_FILTERS = [['all', 'All'], ['excel', 'Excel'], ['word', 'Word'], ['powerpoint', 'PowerPoint'], ['pdf', 'PDF'], ['other', 'Other']];
function docGridHtml() {
  const q = ui.docQuery.trim().toLowerCase();
  let list = state.docs.slice().sort((a, b) => a.title.localeCompare(b.title));
  if (ui.docFilter !== 'all') list = list.filter(d => {
    const t = docType(d.path).id;
    return ui.docFilter === 'other' ? !['excel', 'word', 'powerpoint', 'pdf'].includes(t) : t === ui.docFilter;
  });
  if (q) list = list.filter(d => (d.title + ' ' + d.path).toLowerCase().includes(q));
  const tiles = list.map((d, i) => {
    const pref = state.openPrefs[prefKey(d.path)];
    const t = docType(d.path);
    return `<div class="doc-tile" style="--i:${i};--dc:${t.color}" data-action="open-doc" data-id="${d.id}" tabindex="0" title="${esc(d.path)}">
      ${pref ? `<span class="doc-pref">${pref === 'app' ? 'Opens in app' : 'Opens location'}</span>` : ''}
      <button class="icon-btn sm doc-more" data-action="doc-menu" data-id="${d.id}" aria-label="More">${icon('more')}</button>
      ${docIcon(d.path)}
      <div class="doc-title">${esc(d.title)}</div>
      <div class="doc-path">${esc(t.label)} \u00b7 ${esc(fileName(d.path))}</div>
    </div>`;
  }).join('');
  if (!list.length && (q || ui.docFilter !== 'all')) return emptyState('search', 'No matching documents', 'Try another search or filter.');
  return `<div class="doc-grid">${tiles}<button class="doc-tile doc-add" style="--i:${list.length}" data-action="doc-add"><span class="plus">${icon('plus')}</span>Link a document</button></div>`;
}
function viewDocuments() {
  const hosted = location.protocol !== 'file:';
  return `<div class="page-head">
      <div><h1>Documents</h1><p class="sub">Your portal to files on this computer. Click a tile to open it.</p></div>
      <div class="ph-actions">
        <div class="search-field">${icon('search')}<input id="doc-search" placeholder="Search documents" value="${esc(ui.docQuery)}" autocomplete="off"></div>
        <button class="btn primary" data-action="doc-add">${icon('link')}Link document</button>
      </div>
    </div>
    ${hosted ? `<div class="notice">${icon('info')}<div><b>Tip:</b> browsers only let a page open files on your computer when the page itself was opened from your computer. Keep this folder on your machine and double-click <b>index.html</b> for the smoothest file opening. Excel, Word and PowerPoint links open in their apps either way.</div></div>` : ''}
    <div class="pw-intro">${segmented('docFilter', DOC_FILTERS, ui.docFilter)}</div>
    <div id="doc-grid-wrap">${docGridHtml()}</div>`;
}

/* ----- Settings ----- */
function viewSettings() {
  const s = state.settings;
  const prefs = Object.entries(state.openPrefs);
  const pickName = k => { const d = state.docs.find(x => prefKey(x.path) === k); return d ? d.title : fileName(k); };
  return `<div class="page-head"><div><h1>Settings</h1><p class="sub">Make it yours. Changes save automatically.</p></div></div>
  <div class="settings">
    <div class="set-card">
      <h2>Profile</h2><p>Shown at the top of the sidebar.</p>
      <div class="set-grid">
        <div class="set-row"><div class="sr-text"><strong>Workspace name</strong><small>The big name in the sidebar</small></div><input class="input" data-setting="workspace" value="${esc(s.workspace)}" maxlength="30"></div>
        <div class="set-row"><div class="sr-text"><strong>Your name</strong><small>Shown under the workspace</small></div><input class="input" data-setting="name" value="${esc(s.name)}" maxlength="40"></div>
      </div>
    </div>

    ${masterCardHtml()}

    <div class="set-card">
      <h2>Interface font</h2><p>Bubbly and bouncy, but still easy to read. Used for menus, buttons and headings.</p>
      <div class="font-grid">${UI_FONTS.map(f => { loadFont(f); return `
        <button class="font-opt ${s.uiFont === f.id ? 'on' : ''}" data-action="set-ui-font" data-id="${f.id}">
          <div class="font-sample" style="font-family:'${f.family}'">Aa Bb Cc<small style="font-family:'${f.family}'">My Notes \u00b7 Recent Folders</small></div>
          <div class="font-meta"><span>${esc(f.name)} \u00b7 ${esc(f.desc)}</span><span class="on-dot">${icon('check')}</span></div>
        </button>`; }).join('')}</div>
    </div>

    <div class="set-card">
      <h2>Note font</h2><p>The fun one. Used for note titles and everything you write inside notes.</p>
      <div class="font-grid">${NOTE_FONTS.map(f => { loadFont(f); const fam = f.family ? `'${f.family}'` : 'var(--font-ui)'; return `
        <button class="font-opt ${s.noteFont === f.id ? 'on' : ''}" data-action="set-note-font" data-id="${f.id}">
          <div class="font-sample" style="font-family:${fam};font-size:${Math.round(30 * (f.scale || 1))}px">Hello!<small style="font-family:${fam};font-size:${Math.round(15 * (f.scale || 1))}px">Pick up tangerines on the way home</small></div>
          <div class="font-meta"><span>${esc(f.name)} \u00b7 ${esc(f.desc)}</span><span class="on-dot">${icon('check')}</span></div>
        </button>`; }).join('')}</div>
      <div class="set-row" style="margin-top:12px"><div class="sr-text"><strong>Note text size</strong><small>Currently <span id="size-val">${s.noteSize}px</span></small></div><input type="range" min="14" max="24" step="1" value="${s.noteSize}" data-setting="noteSize"></div>
    </div>

    <div class="set-card">
      <h2>Look & feel</h2>
      <div class="set-row"><div class="sr-text"><strong>Orange shade</strong><small>The accent colour used across the app</small></div>
        <div class="accent-row">${ACCENTS.map(a => `<button class="accent-opt ${s.accent === a.id ? 'on' : ''}" style="--c:${a.color}" data-action="set-accent" data-id="${a.id}"><i></i>${esc(a.name)}</button>`).join('')}</div></div>
      <div class="set-row"><div class="sr-text"><strong>Blur passwords inside notes</strong><small>Saved passwords stay blurred until you hover over them</small></div>
        <label class="switch"><input type="checkbox" data-setting="blurPw" ${s.blurPw ? 'checked' : ''}><span></span></label></div>
      <div class="set-row"><div class="sr-text"><strong>Reduce motion</strong><small>Turn off the bouncy animations</small></div>
        <label class="switch"><input type="checkbox" data-setting="reduceMotion" ${s.reduceMotion ? 'checked' : ''}><span></span></label></div>
    </div>

    <div class="set-card">
      <h2>Opening files</h2><p>Files you\u2019ve told to \u201calways\u201d open a certain way. Reset one to get the choice pop-up again.</p>
      ${prefs.length ? `<div class="pref-list">${prefs.map(([k, v]) => `<div class="pref-item">${docIcon(k, 'sm')}<div class="pi-text"><strong>${esc(pickName(k))}</strong><small>Always ${v === 'app' ? 'opens in its app' : 'opens the file location'}</small></div><button class="btn ghost" data-action="reset-pref" data-key="${esc(k)}">Ask every time</button></div>`).join('')}</div>
        <div class="btn-row"><button class="btn ghost" data-action="reset-all-prefs">${icon('refresh')}Reset all</button></div>`
      : `<p class="hint">No remembered choices yet. Tick \u201cAlways do this\u201d in the open pop-up to add one.</p>`}
    </div>

    <div class="set-card">
      <h2>Your data</h2><p>Everything lives in this browser on this computer${storageOk ? '' : ' (storage is currently unavailable, so changes won\u2019t survive a reload)'}. Back it up now and then. ${vault.key ? 'Backups are encrypted with your master password, so you\u2019ll need it to restore one.' : 'Backups include your passwords in plain text, so keep the file somewhere safe, or turn on a master password to encrypt them.'}</p>
      <div class="btn-row">
        <button class="btn ghost" data-action="export">${icon('download')}Download backup</button>
        <button class="btn ghost" data-action="import">${icon('upload')}Restore from backup</button>
        <button class="btn danger" data-action="reset-all">${icon('trash')}Erase everything</button>
      </div>
    </div>
  </div>`;
}

function masterCardHtml() {
  const on = !!vault.key;
  const mins = [[0, 'Never'], [1, 'After 1 minute'], [5, 'After 5 minutes'], [15, 'After 15 minutes'], [30, 'After 30 minutes'], [60, 'After 1 hour']];
  return `<div class="set-card">
      <div class="set-title"><h2>Master password</h2><span class="tag ${on ? 'note' : ''}">${on ? 'On' : 'Off'}</span></div>
      <p>${on
        ? 'Your notes, passwords and document links are encrypted on this computer (AES-256). Tangerine asks for your master password every time it opens.'
        : 'Lock Tangerine with a master password. Everything is encrypted on this computer (AES-256), so nobody can read your notes or passwords without it.'}</p>
      ${!cryptoOk ? '<p class="hint">This browser can\u2019t encrypt here. Open index.html straight from your computer in Chrome, Edge, Firefox or Safari.</p>'
      : on ? `
        <div class="set-row"><div class="sr-text"><strong>Lock automatically</strong><small>When you haven\u2019t used Tangerine for a while</small></div>
          <select class="input select" data-setting="autoLock">${mins.map(([v, l]) => `<option value="${v}" ${Number(state.settings.autoLock) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="btn-row">
          <button class="btn primary" data-action="lock-now">${icon('lock')}Lock now</button>
          <button class="btn ghost" data-action="change-master">${icon('key')}Change password</button>
          <button class="btn ghost" data-action="remove-master">${icon('unlink')}Turn off</button>
        </div>`
      : `<div class="btn-row"><button class="btn primary" data-action="set-master">${icon('lock')}Set a master password</button></div>`}
    </div>`;
}

/* ----- Help ----- */
function viewHelp() {
  const k = l => `<kbd class="kbd">${MOD} ${l}</kbd>`;
  const cards = [
    ['pencil', 'Notes', 'Every note has a title and a body. The cards on My Notes show just the title, so they stay tidy. Click a card to open it; everything saves as you type.'],
    ['key', 'Saving a password from a note', 'Highlight the password text inside a note, then press the orange <b>Save password</b> button that pops up (or the Password button in the toolbar). Give it a title and it lands in Passwords.'],
    ['lock', 'Highlighted passwords', 'Saved passwords stay highlighted in the note. If the highlighted text is deleted from the note, the matching entry is deleted from Passwords too. The pop-up gives you an Undo, and Ctrl+Z / Cmd+Z in the note brings it back.'],
    ['link', 'Linking files in notes', 'Press <b>Link file</b> in the note toolbar to drop in a link to a spreadsheet, document or app. If you highlight some text first, that text becomes the link.'],
    ['grid', 'Documents portal', 'Add files with a title and their location on your computer. Excel, Word and PowerPoint open straight in their app. To copy a location: on Windows, Shift + right-click the file and choose <b>Copy as path</b>. On a Mac, right-click, hold Option and choose <b>Copy as Pathname</b>.'],
    ['folderOpen', 'Open in app or open location', 'Clicking a file asks how to open it. Tick <b>Always do this</b> to skip the question next time; you can undo that in Settings or from the tile menu. \u201cOpen file location\u201d opens the folder and copies its path, so you can paste it into File Explorer or Finder.'],
    ['palette', 'Folders & colours', 'Make folders with the + next to Folders. Pick any colour, including a custom one. Notes take a soft tint of their folder colour unless you choose a card colour in the note.'],
    ['keyboard', 'Shortcuts', `${k('N')} new note &nbsp; ${k('S')} search &nbsp; ${k('P')} passwords &nbsp; ${k('R')} archives &nbsp; ${k('L')} lock &nbsp; <kbd class="kbd">Esc</kbd> close`],
    ['shield', 'Privacy & master password', 'Notes, passwords and links are stored only in this browser on this computer. Nothing is uploaded. Turn on a master password in Settings to encrypt everything; there is no way to recover it if you forget it, so download a backup first.'],
  ];
  return `<div class="page-head"><div><h1>Help</h1><p class="sub">A quick tour of everything Tangerine can do.</p></div></div>
    <div class="help-grid">${cards.map(([ic, t, p], i) => `<div class="help-card" style="--i:${i}"><div class="hc-ico">${icon(ic)}</div><h3>${t}</h3><p>${p}</p></div>`).join('')}</div>`;
}

const VIEWS = { home: viewHome, folder: viewFolder, search: viewSearch, archives: viewArchives, passwords: viewPasswords, documents: viewDocuments, settings: viewSettings, help: viewHelp };

function renderSidebar() {
  $$('.nav-btn[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === ui.view));
  const html = state.folders.map(f => {
    const c = folderStats(f).count;
    return `<button class="folder-link ${ui.view === 'folder' && ui.folderId === f.id ? 'active' : ''}" style="--fc:${f.color}" data-action="open-folder" data-id="${f.id}">
      <span class="dot"></span><span class="fl-name">${esc(f.name)}</span><span class="fl-count">${c || ''}</span></button>`;
  }).join('');
  const unfiled = activeNotes().filter(n => !folderById(n.folderId)).length;
  $('#folder-list').innerHTML = html + (unfiled ? `<button class="folder-link unfiled ${ui.view === 'folder' && ui.folderId === 'unfiled' ? 'active' : ''}" style="--fc:#C9C0B5" data-action="open-folder" data-id="unfiled"><span class="dot"></span><span class="fl-name">Unfiled</span><span class="fl-count">${unfiled}</span></button>` : '');
  $('#folders-block').classList.toggle('collapsed', !!state.prefs.foldersCollapsed);
}

function render(animate = true) {
  renderSidebar();
  const v = $('#view');
  v.innerHTML = (VIEWS[ui.view] || viewHome)();
  if (animate) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); }
  else v.classList.remove('enter');
  afterRender();
}
function afterRender() {
  $$('.seg').forEach(seg => { placePill(seg); requestAnimationFrame(() => requestAnimationFrame(() => seg.classList.remove('no-anim'))); });
  $$('.carousel').forEach(initCarousel);
  if (ui.view === 'search') {
    const inp = $('#search-input');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }
  if (ui.view === 'passwords' && ui.flashPw) {
    const row = $('#pw-' + ui.flashPw);
    ui.flashPw = null;
    if (row) setTimeout(() => { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); row.classList.add('flash'); }, 250);
  }
}
function go(view, extra = {}) {
  if (ed.note) closeEditor();
  Object.assign(ui, { view }, extra);
  document.body.classList.remove('menu-open');
  render();
  $('#view').scrollTop = 0;
}
const refreshPasswordsIfOpen = () => { if (ui.view === 'passwords') { const l = $('#pw-list'); if (l) l.innerHTML = pwListHtml(); } };

/* =========================================================
   Toasts, menus, modals
   ========================================================= */
function toast(msg, opts = {}) {
  const { action, onAction, ico = 'check', ms = 3800 } = opts;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="t-ico">${icon(ico)}</span><span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  $('#toasts').appendChild(el);
  const kill = () => { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 320); };
  if (action) el.querySelector('button').addEventListener('click', () => { kill(); onAction(); });
  setTimeout(kill, action ? 7000 : ms);
  const live = $$('.toast:not(.out)');
  if (live.length > 3) live[0].classList.add('out');
}

let menuEl = null;
function openMenu(anchor, html, onPick) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'menu';
  m.innerHTML = html;
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  const mw = m.offsetWidth, mh = m.offsetHeight;
  let left = r.left, top = r.bottom + 6;
  if (left + mw > innerWidth - 10) { left = r.right - mw; m.style.transformOrigin = 'top right'; }
  if (top + mh > innerHeight - 10) { top = r.top - mh - 6; m.style.transformOrigin = 'bottom left'; }
  m.style.left = Math.max(10, left) + 'px';
  m.style.top = Math.max(10, top) + 'px';
  m.addEventListener('mousedown', e => e.preventDefault()); // keep editor selection
  m.addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; closeMenu(); onPick(b.dataset.m); });
  menuEl = m;
}
function closeMenu() {
  if (!menuEl) return false;
  const m = menuEl; menuEl = null;
  m.classList.add('closing');
  setTimeout(() => m.remove(), 150);
  return true;
}
document.addEventListener('mousedown', e => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }, true);

const modalStack = [];
function macBar(title) {
  return `<div class="mac-bar"><div class="traffic"><button class="tl red" data-close aria-label="Close"><svg viewBox="0 0 12 12"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5"/></svg></button><span class="tl yellow"></span><span class="tl green"></span></div><div class="mac-bar-title">${esc(title)}</div></div>`;
}
function openModal(inner, { cls = '', onClose } = {}) {
  closeMenu();
  hideSelTb();
  const ov = document.createElement('div');
  ov.className = 'modal-overlay';
  ov.innerHTML = `<div class="mac ${cls}" role="dialog" aria-modal="true">${inner}</div>`;
  document.body.appendChild(ov);
  const win = ov.firstElementChild;
  const m = {
    ov, win, closed: false,
    close(val) {
      if (m.closed) return;
      m.closed = true;
      ov.classList.add('closing'); win.classList.add('closing');
      setTimeout(() => ov.remove(), 220);
      modalStack.splice(modalStack.indexOf(m), 1);
      if (onClose) onClose(val);
    },
    shake() { win.classList.remove('shake'); void win.offsetWidth; win.classList.add('shake'); },
  };
  ov.addEventListener('mousedown', e => { if (e.target === ov) m.close(); });
  $$('[data-close]', win).forEach(b => b.addEventListener('click', () => m.close()));
  win.addEventListener('animationend', e => { if (e.animationName === 'shake') win.classList.remove('shake'); });
  modalStack.push(m);
  setTimeout(() => { const a = $('[autofocus]', win); if (a) { a.focus(); if (a.select) a.select(); } }, 60);
  return m;
}
function confirmBox({ title, message, ok = 'Delete', danger = true, ico = 'trash' }) {
  return new Promise(res => {
    const m = openModal(`${macBar('')}<div class="mac-body center">
      <div class="app-icon ${danger ? 'danger' : ''}">${icon(ico)}</div>
      <h3>${esc(title)}</h3><p class="mac-text">${message}</p>
      <div class="mac-actions"><button class="mbtn" data-close>Cancel</button><button class="mbtn ${danger ? 'danger' : 'primary'}" data-ok autofocus>${esc(ok)}</button></div></div>`,
      { cls: 'sm', onClose: v => res(!!v) });
    $('[data-ok]', m.win).addEventListener('click', () => m.close(true));
  });
}
async function copyText(text, label = 'Copied') {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e2) { /* ignore */ }
    ta.remove();
  }
  toast(label, { ico: 'copy' });
}
const onEnter = (inputs, fn) => inputs.forEach(i => i && i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && i.tagName !== 'TEXTAREA') { e.preventDefault(); fn(); } }));

/* =========================================================
   Note editor
   ========================================================= */
const ed = { note: null, seq: 0, statusTimer: null };
const edBody = () => $('#ed-body');

function fillEditor() {
  const n = ed.note;
  $('#ed-title').value = n.title;
  const body = edBody();
  body.innerHTML = n.body;
  normalizeChips(body);
  const sel = $('#ed-folder');
  sel.innerHTML = `<option value="">Unfiled</option>` + state.folders.map(f => `<option value="${f.id}" ${f.id === n.folderId ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
  if (!folderById(n.folderId)) sel.value = '';
  renderEditorColors();
  $('#editor').classList.toggle('is-archived', !!n.archived);
  $('#ed-archive').title = n.archived ? 'Move back to notes' : 'Archive note';
  setStatus(false);
  updateFooter();
}
function renderEditorColors() {
  const n = ed.note;
  const fc = folderColor(n);
  $('#ed-colors').innerHTML = `<button class="ed-color auto ${!n.color ? 'on' : ''}" style="--c:${fc}" data-action="ed-color" data-color="" title="Match folder"></button>` +
    NOTE_COLORS.map(c => `<button class="ed-color ${n.color === c ? 'on' : ''}" style="--c:${c}" data-action="ed-color" data-color="${c}" title="Card colour"></button>`).join('');
  $('#editor').style.setProperty('--tile', tileColor(n));
}
function updateFooter() {
  const n = ed.note;
  if (!n) return;
  const words = htmlToText(n.body).split(/\s+/).filter(Boolean).length;
  const pw = countPw(n), files = countFiles(n);
  $('#ed-foot').innerHTML = `<span>${icon('type')}${plural(words, 'word')}</span><span>${icon('lock')}${plural(pw, 'saved password')}</span><span>${icon('link')}${plural(files, 'linked file')}</span><span style="margin-left:auto">Created ${new Date(n.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>`;
}
function setStatus(saving) {
  const s = $('#ed-status');
  s.classList.toggle('saving', saving);
  s.textContent = saving ? 'Saving' : 'Saved';
}
function touch(n) {
  n.updatedAt = Date.now();
  setStatus(true);
  save();
  clearTimeout(ed.statusTimer);
  ed.statusTimer = setTimeout(() => setStatus(false), 650);
}

function openNote(id, fromEl) {
  const n = noteById(id);
  if (!n) return;
  if (ed.note && ed.note !== n) closeEditor(true);
  ed.note = n; ed.seq = 0;
  fillEditor();
  const ov = $('#editor-overlay'), box = $('#editor');
  ov.classList.remove('closing');
  // grow the editor out of the card that was clicked
  if (fromEl) {
    const r = fromEl.getBoundingClientRect();
    const ew = Math.min(940, innerWidth - 56), eh = Math.min(innerHeight * 0.88, 880);
    const ex = (innerWidth - ew) / 2, ey = (innerHeight - eh) / 2;
    box.style.transformOrigin = `${r.left + r.width / 2 - ex}px ${r.top + r.height / 2 - ey}px`;
  } else box.style.transformOrigin = '50% 50%';
  ov.classList.add('open');
  ov.setAttribute('aria-hidden', 'false');
  if (!n.title) setTimeout(() => $('#ed-title').focus(), 80);
  edBody().scrollTop = 0;
}
function isNoteEmpty(n) { return !n.title.trim() && !htmlToText(n.body).trim() && !/data-pw=|file-chip/.test(n.body); }
function closeEditor(silent = false) {
  if (!ed.note) return;
  const n = ed.note;
  ed.note = null;
  hideSelTb(); closeMenu();
  const ov = $('#editor-overlay');
  ov.classList.add('closing'); ov.classList.remove('open');
  ov.setAttribute('aria-hidden', 'true');
  setTimeout(() => ov.classList.remove('closing'), 450);
  if (isNoteEmpty(n)) state.notes = state.notes.filter(x => x !== n);
  persist();
  if (!silent) render(false);
}
function newNote(folderId) {
  if (ed.note) closeEditor(true);
  let fid = folderId;
  if (fid === undefined) fid = ui.view === 'folder' && ui.folderId !== 'unfiled' ? ui.folderId : null;
  const now = Date.now();
  const n = { id: uid(), title: '', body: '', folderId: fid || null, color: null, createdAt: now, updatedAt: now, archived: false };
  state.notes.push(n);
  openNote(n.id);
}
function commitBody() {
  const n = ed.note, body = edBody();
  if (!n) return;
  if (body.innerHTML === '<br>') body.innerHTML = '';
  const html = body.innerHTML.replace(/ class="(pw-chip|file-chip) flash"/g, ' class="$1"').replace(/ style=""/g, '');
  if (html === n.body) { updateFooter(); return; }
  n.body = html;
  touch(n);
  const { removed, restored } = reconcile();
  if (removed.length) {
    const seq = ed.seq, noteId = n.id;
    const names = removed.map(p => `\u201c${p.title}\u201d`).join(', ');
    toast(`Removed ${names} from Passwords`, { ico: 'key', action: 'Undo', onAction: () => undoPwRemoval(removed, seq, noteId) });
  }
  if (restored.length) toast(`\u201c${restored[0].title}\u201d is back in Passwords`, { ico: 'key' });
  updateFooter();
}
function undoPwRemoval(removed, seq, noteId) {
  // If nothing was typed since, a real undo puts the highlight back in the note too.
  if (ed.note && ed.note.id === noteId && ed.seq === seq) {
    edBody().focus();
    document.execCommand('undo');
  }
  setTimeout(() => {
    let manual = 0;
    for (const p of removed) {
      if (!pwById(p.id)) {
        const t = trash.get(p.id) || p;
        trash.delete(p.id);
        state.passwords.push({ ...t, origin: 'manual' });
        manual++;
      }
    }
    save();
    refreshPasswordsIfOpen();
    if (manual) toast('Restored to Passwords (no longer highlighted in the note)', { ico: 'key' });
  }, 80);
}

/* ----- selection helpers ----- */
function bodySelectionRange() {
  const sel = getSelection(), body = edBody();
  if (!sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  return body.contains(r.commonAncestorContainer) ? r : null;
}
/* Shrink a selection to its non-blank text and make sure it is on one line. */
function tightenRange(r) {
  const common = r.commonAncestorContainer;
  const nodes = [];
  if (common.nodeType === 3) nodes.push(common);
  else {
    const w = document.createTreeWalker(common, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) if (r.intersectsNode(n)) nodes.push(n);
  }
  const segs = nodes.map(node => {
    let s = 0, e = node.length;
    if (node === r.startContainer) s = r.startOffset;
    if (node === r.endContainer) e = r.endOffset;
    return { node, s, e };
  }).filter(x => x.e > x.s && x.node.data.slice(x.s, x.e).trim());
  if (!segs.length) return null;
  if (segs.some(sg => sg.node.parentElement.closest('.pw-chip, .file-chip'))) return { chip: true };
  const blockOf = node => node.parentElement.closest('div, p, li, h1, h2, h3, blockquote, .ed-body');
  const b0 = blockOf(segs[0].node);
  if (segs.some(sg => blockOf(sg.node) !== b0)) return { multi: true };
  const first = segs[0], last = segs[segs.length - 1];
  while (first.s < first.e && /\s/.test(first.node.data[first.s])) first.s++;
  while (last.e > last.s && /\s/.test(last.node.data[last.e - 1])) last.e--;
  const nr = document.createRange();
  nr.setStart(first.node, first.s);
  nr.setEnd(last.node, last.e);
  const frag = nr.cloneContents();
  if (frag.querySelector && frag.querySelector('br, div, p, li')) return { multi: true };
  if (frag.querySelector && frag.querySelector('.pw-chip, .file-chip')) return { chip: true };
  return { range: nr, text: nr.toString() };
}

/* ----- Save password from highlighted text ----- */
function startSavePassword() {
  if (!ed.note) return;
  const r = bodySelectionRange();
  if (!r || r.collapsed) { toast('Highlight the password text in your note first', { ico: 'key' }); return; }
  const t = tightenRange(r);
  if (!t) { toast('There\u2019s no text in that selection', { ico: 'info' }); return; }
  if (t.chip) { toast('That selection includes something that\u2019s already saved', { ico: 'info' }); return; }
  if (t.multi) { toast('Passwords need to be on one line. Try highlighting less.', { ico: 'info' }); return; }
  if (t.text.length > 256) { toast('That\u2019s a bit long for a password (256 characters max)', { ico: 'info' }); return; }
  savePasswordModal(t.text, ({ title, username }) => insertPasswordChip(t.range, t.text, title, username));
}
function savePasswordModal(secret, onSave) {
  let shown = false;
  const m = openModal(`${macBar('Passwords')}
    <div class="mac-body center">
      <div class="app-icon">${icon('key')}</div>
      <h3>Save this password?</h3>
      <p class="mac-text">Give it a title so you know what it\u2019s for. It stays highlighted in your note.</p>
      <div class="secret-preview"><span id="sp-val">${mask(secret)}</span><button class="icon-btn" id="sp-eye" type="button" title="Show">${icon('eye')}</button></div>
      <label class="field"><span>Title</span><input id="sp-title" placeholder="e.g. Work email, Netflix, Bank PIN" maxlength="80" autocomplete="off" autofocus></label>
      <label class="field"><span>Username or email <em>optional</em></span><input id="sp-user" maxlength="120" autocomplete="off"></label>
      <div class="mac-actions"><button class="mbtn" data-close>Cancel</button><button class="mbtn primary" id="sp-save">Save password</button></div>
    </div>`, { onClose: () => setTimeout(() => { if (ed.note && !modalStack.length) edBody().focus(); }, 0) });
  $('#sp-eye', m.win).addEventListener('click', () => {
    shown = !shown;
    $('#sp-val', m.win).textContent = shown ? secret : mask(secret);
    $('#sp-eye', m.win).innerHTML = icon(shown ? 'eyeOff' : 'eye');
  });
  const submit = () => {
    const title = $('#sp-title', m.win).value.trim();
    if (!title) { m.shake(); $('#sp-title', m.win).focus(); return; }
    const username = $('#sp-user', m.win).value.trim();
    m.close(true);
    onSave({ title, username });
  };
  $('#sp-save', m.win).addEventListener('click', submit);
  onEnter([$('#sp-title', m.win), $('#sp-user', m.win)], submit);
}
function insertPasswordChip(range, text, title, username) {
  const body = edBody();
  if (!ed.note || !body.contains(range.commonAncestorContainer)) { toast('The note changed, so nothing was saved. Try again.', { ico: 'info' }); return; }
  const id = uid(), now = Date.now();
  // Entry first, so the input event that follows finds it.
  state.passwords.push({ id, title, value: text, username: username || '', url: '', origin: 'note', createdAt: now, updatedAt: now });
  const chip0 = document.createElement('span');
  chip0.className = 'pw-chip';
  chip0.dataset.pw = id;
  chip0.dataset.label = title;
  chip0.contentEditable = 'false';
  chip0.textContent = text;
  body.focus();
  const sel = getSelection();
  insertChipAt(range, chip0);
  normalizeChips(body);
  const chip = body.querySelector(`.pw-chip[data-pw="${id}"]`);
  if (chip) {
    const after = document.createRange();
    after.setStartAfter(chip); after.collapse(true);
    sel.removeAllRanges(); sel.addRange(after);
    chip.classList.add('flash');
    setTimeout(() => chip.classList.remove('flash'), 1700);
  }
  commitBody();
  save();
  toast(`Saved \u201c${title}\u201d to Passwords`, { ico: 'key', action: 'View', onAction: () => go('passwords', { flashPw: id }) });
}
/* Put a chip where the range is (replacing any selected text) and park the caret after it. */
function insertChipAt(range, node, trailingSpace = false) {
  range.deleteContents();
  range.insertNode(node);
  let after = node;
  const next = node.nextSibling;
  const nextStartsBlank = next && next.nodeType === 3 && /^[\s\u00a0]/.test(next.data);
  if (trailingSpace && !nextStartsBlank) { const sp = document.createTextNode('\u00a0'); node.after(sp); after = sp; }
  // drop empty text nodes left behind by deleteContents
  [node.previousSibling, after.nextSibling].forEach(t => { if (t && t.nodeType === 3 && !t.data.length) t.remove(); });
  const r = document.createRange();
  if (after === node) r.setStartAfter(node); else r.setStart(after, after.data.length);
  r.collapse(true);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
}

/* ----- Clicking chips inside a note ----- */
function chipMenu(chip) {
  const p = pwById(chip.dataset.pw);
  if (!p) return;
  openMenu(chip, `<div class="menu-head">${esc(p.title)}</div>
    <button data-m="copy">${icon('copy')}Copy password</button>
    ${p.username ? `<button data-m="user">${icon('user')}Copy username</button>` : ''}
    <button data-m="view">${icon('key')}Show in Passwords</button>
    <hr>
    <button data-m="unlink">${icon('unlink')}Remove highlight, keep password</button>
    <button data-m="delete" class="danger">${icon('trash')}Delete password</button>`, async action => {
    if (action === 'copy') copyText(p.value, 'Password copied');
    if (action === 'user') copyText(p.username, 'Username copied');
    if (action === 'view') go('passwords', { flashPw: p.id });
    if (action === 'unlink') {
      p.origin = 'manual';
      unwrapChips(p.id);
      commitBody(); save();
      toast(`Highlight removed. \u201c${p.title}\u201d is still in Passwords.`, { ico: 'key' });
    }
    if (action === 'delete') deletePassword(p.id);
  });
}

/* ----- Selection toolbar ----- */
let selRaf = 0;
function hideSelTb() { $('#sel-tb').classList.remove('show'); }
function updateSelTb() {
  cancelAnimationFrame(selRaf);
  selRaf = requestAnimationFrame(() => {
    const tb = $('#sel-tb');
    if (!ed.note || modalStack.length) return hideSelTb();
    const r = bodySelectionRange();
    updateToolbarState();
    if (!r || r.collapsed) return hideSelTb();
    const rect = r.getBoundingClientRect();
    if (!rect.width && !rect.height) return hideSelTb();
    tb.classList.add('show');
    const w = tb.offsetWidth, h = tb.offsetHeight;
    const left = Math.max(10, Math.min(innerWidth - w - 10, rect.left + rect.width / 2 - w / 2));
    let top = rect.top - h - 10;
    if (top < 10) top = rect.bottom + 10;
    tb.style.left = left + 'px';
    tb.style.top = top + 'px';
  });
}
function updateToolbarState() {
  if (!ed.note) return;
  const map = { bold: 'bold', italic: 'italic', underline: 'underline', strikeThrough: 'strikeThrough', insertUnorderedList: 'insertUnorderedList' };
  $$('#ed-toolbar .tb[data-cmd]').forEach(b => {
    const c = b.dataset.cmd;
    let on = false;
    try {
      if (c === 'heading') on = /h2/i.test(document.queryCommandValue('formatBlock') || '');
      else if (map[c]) on = document.queryCommandState(map[c]);
    } catch (e) { on = false; }
    b.classList.toggle('on', !!on && !!bodySelectionRange());
  });
}

/* ----- Paste / drop: keep it clean ----- */
const ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'DIV', 'P', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE']);
function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = node => {
    let out = '';
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) { out += esc(ch.nodeValue); continue; }
      if (ch.nodeType !== 1) continue;
      const tag = ch.tagName;
      if (tag === 'SPAN' && ch.classList.contains('pw-chip') && ch.dataset.pw && (pwById(ch.dataset.pw) || trash.has(ch.dataset.pw))) {
        out += `<span class="pw-chip" data-pw="${esc(ch.dataset.pw)}" contenteditable="false">${esc(ch.textContent)}</span>`;
      } else if (tag === 'A' && ch.classList.contains('file-chip') && ch.dataset.path) {
        out += fileChipHtml(ch.dataset.title || ch.textContent, ch.dataset.path);
      } else if (['SCRIPT', 'STYLE', 'META', 'LINK', 'TITLE', 'HEAD', 'IFRAME', 'OBJECT', 'SVG', 'IMG', 'VIDEO', 'AUDIO', 'TEMPLATE'].includes(tag)) {
        /* skip */
      } else if (ALLOWED_TAGS.has(tag)) {
        const t = tag === 'STRONG' ? 'b' : tag === 'EM' ? 'i' : tag === 'H1' ? 'h2' : tag.toLowerCase();
        out += tag === 'BR' ? '<br>' : `<${t}>${walk(ch)}</${t}>`;
      } else out += walk(ch);
    }
    return out;
  };
  return walk(doc.body);
}
const plainToHtml = t => esc(t).replace(/\r?\n/g, '<br>');

/* ----- Link a file inside a note ----- */
function linkFileModal() {
  if (!ed.note) return;
  const r = bodySelectionRange();
  const saved = r ? r.cloneRange() : null;
  const selectedText = saved && !saved.collapsed ? saved.toString().trim().slice(0, 80) : '';
  let tab = state.docs.length ? 'library' : 'new';
  let picked = null;
  const m = openModal(`${macBar('Link a file')}
    <div class="mac-body">
      <div style="text-align:center"><div class="app-icon">${icon('link')}</div><h3>Link a document or app</h3>
      <p class="mac-text">It will open on your computer with a click.</p></div>
      <div class="tabs" style="margin-top:16px"><button data-tab="library">From Documents</button><button data-tab="new">New link</button></div>
      <div id="lf-pane"></div>
      <div class="mac-actions"><span class="spacer"></span><button class="mbtn" data-close>Cancel</button><button class="mbtn primary" id="lf-ok">Insert link</button></div>
    </div>`, { cls: 'md', onClose: () => setTimeout(() => { if (ed.note && !modalStack.length) edBody().focus(); }, 0) });
  const pane = $('#lf-pane', m.win);
  const draw = () => {
    $$('.tabs button', m.win).forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    if (tab === 'library') {
      pane.innerHTML = state.docs.length
        ? `<div class="pick-list">${state.docs.map(d => `<button class="pick-item ${picked === d.id ? 'on' : ''}" data-pick="${d.id}">${docIcon(d.path, 'sm')}<span class="pi-text"><strong>${esc(d.title)}</strong><small>${esc(d.path)}</small></span></button>`).join('')}</div>`
        : `<p class="hint" style="text-align:center;margin-top:18px">Your Documents portal is empty. Use <b>New link</b> to add one.</p>`;
      $$('[data-pick]', pane).forEach(b => b.addEventListener('click', () => { picked = b.dataset.pick; draw(); }));
      $$('[data-pick]', pane).forEach(b => b.addEventListener('dblclick', submit));
    } else {
      pane.innerHTML = `
        <label class="field"><span>Title</span><input id="lf-title" value="${esc(selectedText)}" placeholder="e.g. Budget 2026" maxlength="80" autocomplete="off"></label>
        <label class="field"><span>File location</span><textarea id="lf-path" rows="2" placeholder="C:\\Users\\you\\Documents\\Budget 2026.xlsx" spellcheck="false"></textarea></label>
        <p class="hint">Windows: Shift + right-click the file \u2192 <b>Copy as path</b>. Mac: right-click, hold Option \u2192 <b>Copy as Pathname</b>. OneDrive / SharePoint links work too.</p>
        <label class="check"><input type="checkbox" id="lf-add" checked><span class="box"></span>Also add it to Documents</label>`;
      setTimeout(() => $(selectedText ? '#lf-path' : '#lf-title', pane).focus(), 30);
      onEnter([$('#lf-title', pane)], submit);
    }
  };
  function submit() {
    let title, path;
    if (tab === 'library') {
      const d = docById(picked);
      if (!d) { m.shake(); return; }
      title = selectedText || d.title; path = d.path;
    } else {
      path = cleanPath($('#lf-path', pane).value);
      title = $('#lf-title', pane).value.trim() || fileName(path);
      if (!path) { m.shake(); $('#lf-path', pane).focus(); return; }
      if ($('#lf-add', pane).checked && !state.docs.some(d => prefKey(d.path) === prefKey(path))) {
        state.docs.push({ id: uid(), title, path, createdAt: Date.now() });
      }
    }
    m.close(true);
    const body = edBody();
    body.focus();
    let target = saved && body.contains(saved.commonAncestorContainer) ? saved : null;
    if (!target) {
      target = document.createRange();
      const last = body.lastElementChild && /^(DIV|P|LI|H2|H3)$/.test(body.lastElementChild.tagName) ? body.lastElementChild : body;
      target.selectNodeContents(last); target.collapse(false);
    }
    const t = document.createElement('template');
    t.innerHTML = fileChipHtml(title, path);
    insertChipAt(target, t.content.firstChild, true);
    normalizeChips(body);
    commitBody(); save();
    toast(`Linked \u201c${title}\u201d`, { ico: 'link' });
  }
  $$('.tabs button', m.win).forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
  $('#lf-ok', m.win).addEventListener('click', submit);
  draw();
}

/* =========================================================
   Opening files
   ========================================================= */
function launch(url, newTab) {
  const a = document.createElement('a');
  a.href = url;
  if (newTab) { a.target = '_blank'; a.rel = 'noopener'; }
  document.body.appendChild(a);
  a.click();
  a.remove();
}
const blockedLocal = p => location.protocol !== 'file:' && !isWebUrl(p);
function openInApp(path) {
  const t = docType(path);
  const url = toFileUrl(path);
  if (t.scheme) {
    launch(`${t.scheme}:ofe|u|${url}`, false);
    toast(`Opening in ${t.label}\u2026`, { ico: 'external' });
  } else if (blockedLocal(path)) {
    copyText(cleanPath(path), 'Browsers block local files on websites, so the path was copied instead. Open this page from your computer to open files directly.');
  } else {
    launch(url, true);
    toast('Opening\u2026', { ico: 'external' });
  }
}
function openLocation(path) {
  const dir = parentPath(path);
  if (!blockedLocal(path)) launch(isWebUrl(path) ? dir : toFileUrl(dir), true);
  copyText(isWebUrl(path) ? dir : dir.replace(/[\\/]$/, '') || dir, 'Folder path copied. Paste it into File Explorer or Finder if it didn\u2019t open.');
}
function openFile({ title, path }, { ask = false } = {}) {
  path = cleanPath(path);
  if (!path) return;
  const pref = state.openPrefs[prefKey(path)];
  if (pref && !ask) { (pref === 'app' ? openInApp : openLocation)(path); return; }
  const t = docType(path);
  const m = openModal(`${macBar('Open')}
    <div class="mac-body center">
      ${docIcon(path, 'md')}
      <h3>${esc(title || fileName(path))}</h3>
      <p class="path-line">${esc(path)}</p>
      <div class="choice-grid">
        <button class="choice primary" data-how="app"><span class="ci">${icon('external')}</span><strong>Open in app</strong><small>${t.scheme ? esc(t.label) : t.id === 'folder' ? 'Open folder' : 'Default app'}</small></button>
        <button class="choice" data-how="location"><span class="ci">${icon('folderOpen')}</span><strong>Open file location</strong><small>Show the folder</small></button>
      </div>
      <label class="check"><input type="checkbox" id="of-always"><span class="box"></span>Always do this for this file</label>
    </div>`, { cls: 'sm' });
  $$('[data-how]', m.win).forEach(b => b.addEventListener('click', () => {
    const how = b.dataset.how;
    if ($('#of-always', m.win).checked) {
      state.openPrefs[prefKey(path)] = how; save();
      if (ui.view === 'documents') { const g = $('#doc-grid-wrap'); if (g) g.innerHTML = docGridHtml(); }
    }
    m.close(true);
    (how === 'app' ? openInApp : openLocation)(path);
  }));
}

/* =========================================================
   Folders, documents, passwords: dialogs
   ========================================================= */
function folderModal(folder) {
  const isNew = !folder;
  let color = folder ? folder.color : FOLDER_COLORS[(state.folders.length) % FOLDER_COLORS.length];
  const m = openModal(`${macBar(isNew ? 'New Folder' : 'Edit Folder')}
    <div class="mac-body">
      <div class="folder-preview" id="fm-prev"></div>
      <label class="field"><span>Name</span><input id="fm-name" value="${esc(folder ? folder.name : '')}" placeholder="e.g. Recipes" maxlength="40" autocomplete="off" autofocus></label>
      <div class="field"><span>Colour</span><div class="swatches" id="fm-sw"></div></div>
      <div class="mac-actions">${isNew ? '<span class="spacer"></span>' : '<button class="mbtn danger-ghost" id="fm-del">Delete folder</button><span class="spacer"></span>'}
        <button class="mbtn" data-close>Cancel</button><button class="mbtn primary" id="fm-ok">${isNew ? 'Create folder' : 'Save'}</button></div>
    </div>`, { cls: 'md' });
  const nameEl = $('#fm-name', m.win);
  const draw = () => {
    $('#fm-prev', m.win).innerHTML = folderIcon(nameEl.value || 'New', color, 'xl');
    const custom = !FOLDER_COLORS.includes(color);
    $('#fm-sw', m.win).innerHTML = FOLDER_COLORS.map(c => `<button type="button" class="swatch ${c === color ? 'on' : ''}" style="--c:${c}" data-c="${c}" aria-label="Colour ${c}"></button>`).join('') +
      `<label class="swatch custom ${custom ? 'on' : ''}" style="--c:${custom ? color : '#999'}" title="Pick any colour"><input type="color" value="${color}"></label>`;
    $$('[data-c]', m.win).forEach(b => b.addEventListener('click', () => { color = b.dataset.c; draw(); }));
    $('input[type=color]', m.win).addEventListener('input', e => { color = e.target.value; $('#fm-prev', m.win).innerHTML = folderIcon(nameEl.value || 'New', color, 'xl'); });
    $('input[type=color]', m.win).addEventListener('change', draw);
  };
  nameEl.addEventListener('input', () => { $('#fm-prev', m.win).innerHTML = folderIcon(nameEl.value || 'New', color, 'xl'); });
  const submit = () => {
    const name = nameEl.value.trim();
    if (!name) { m.shake(); nameEl.focus(); return; }
    if (isNew) {
      const f = { id: uid(), name, color, createdAt: Date.now(), openedAt: Date.now() };
      state.folders.push(f);
      toast(`Folder \u201c${name}\u201d created`, { ico: 'folder' });
    } else { folder.name = name; folder.color = color; }
    save(); m.close(true); render(false);
  };
  $('#fm-ok', m.win).addEventListener('click', submit);
  onEnter([nameEl], submit);
  if (!isNew) $('#fm-del', m.win).addEventListener('click', async () => {
    const count = state.notes.filter(n => n.folderId === folder.id).length;
    m.close();
    const ok = await confirmBox({ title: `Delete \u201c${folder.name}\u201d?`, message: count ? `The ${plural(count, 'note')} inside will move to Unfiled. Nothing else is deleted.` : 'This folder is empty.', ok: 'Delete folder' });
    if (!ok) return;
    state.notes.forEach(n => { if (n.folderId === folder.id) n.folderId = null; });
    state.folders = state.folders.filter(f => f !== folder);
    save();
    if (ui.view === 'folder' && ui.folderId === folder.id) go('home'); else render(false);
    toast('Folder deleted', { ico: 'trash' });
  });
  draw();
}

function docModal(doc) {
  const isNew = !doc;
  const m = openModal(`${macBar(isNew ? 'Link Document' : 'Edit Document')}
    <div class="mac-body">
      <div style="text-align:center" id="dm-ico">${docIcon(doc ? doc.path : 'file.xlsx', 'md')}</div>
      <label class="field"><span>Title</span><input id="dm-title" value="${esc(doc ? doc.title : '')}" placeholder="e.g. Monthly budget" maxlength="80" autocomplete="off" autofocus></label>
      <label class="field"><span>File location</span><textarea id="dm-path" rows="2" placeholder="C:\\Users\\you\\Documents\\Budget 2026.xlsx" spellcheck="false">${esc(doc ? doc.path : '')}</textarea></label>
      <div style="margin-top:10px" id="dm-type"></div>
      <p class="hint">Windows: Shift + right-click the file \u2192 <b>Copy as path</b>. Mac: right-click, hold Option \u2192 <b>Copy as Pathname</b>. OneDrive / SharePoint web links work too.</p>
      <div class="dropzone" id="dm-drop">Drop a file here to fill in its name</div>
      <div class="mac-actions"><span class="spacer"></span><button class="mbtn" data-close>Cancel</button><button class="mbtn primary" id="dm-ok">${isNew ? 'Add to Documents' : 'Save'}</button></div>
    </div>`, { cls: 'md' });
  const titleEl = $('#dm-title', m.win), pathEl = $('#dm-path', m.win);
  const upd = () => {
    const p = pathEl.value.trim();
    $('#dm-ico', m.win).innerHTML = docIcon(p || 'file.xlsx', 'md');
    const t = docType(p);
    $('#dm-type', m.win).innerHTML = p ? `<span class="type-pill" style="--dc:${t.color}"><i></i>${esc(t.label)}${t.scheme ? ' \u00b7 opens in ' + esc(t.label) : ''}</span>` : '';
  };
  pathEl.addEventListener('input', upd);
  const dz = $('#dm-drop', m.win);
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove('over')));
  dz.addEventListener('drop', e => {
    e.preventDefault();
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    if (!titleEl.value.trim()) titleEl.value = f.name.replace(/\.[^.]+$/, '');
    if (!pathEl.value.trim()) pathEl.value = f.name;
    pathEl.focus();
    const sep = isMac ? '/' : '\\';
    dz.innerHTML = `Got <b>${esc(f.name)}</b>. Browsers don\u2019t share the folder, so add it in front of the name above (e.g. ${isMac ? '/Users/you/Documents' : 'C:\\Users\\you\\Documents'}${sep}).`;
    upd();
  });
  const submit = () => {
    const path = cleanPath(pathEl.value);
    if (!path) { m.shake(); pathEl.focus(); return; }
    const title = titleEl.value.trim() || fileName(path).replace(/\.[^.]+$/, '');
    if (isNew) state.docs.push({ id: uid(), title, path, createdAt: Date.now() });
    else {
      if (prefKey(doc.path) !== prefKey(path) && state.openPrefs[prefKey(doc.path)]) {
        state.openPrefs[prefKey(path)] = state.openPrefs[prefKey(doc.path)];
        delete state.openPrefs[prefKey(doc.path)];
      }
      doc.title = title; doc.path = path;
    }
    save(); m.close(true);
    if (ui.view === 'documents') render(false);
    toast(isNew ? `\u201c${title}\u201d added to Documents` : 'Document updated', { ico: 'grid' });
  };
  $('#dm-ok', m.win).addEventListener('click', submit);
  onEnter([titleEl], submit);
  upd();
}

function genPassword(len = 16) {
  const sets = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%&*?-_'];
  const all = sets.join('');
  const rnd = new Uint32Array(len);
  crypto.getRandomValues(rnd);
  const out = Array.from(rnd, (v, i) => (i < sets.length ? sets[i] : all)[v % (i < sets.length ? sets[i] : all).length]);
  for (let i = out.length - 1; i > 0; i--) { const j = rnd[i] % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.join('');
}
function pwModal(p) {
  const isNew = !p;
  const refs = p ? ((collectRefs().get(p.id) || new Set()).size) : 0;
  let shown = isNew;
  const m = openModal(`${macBar(isNew ? 'New Password' : 'Edit Password')}
    <div class="mac-body">
      <div style="text-align:center"><div class="app-icon">${icon('key')}</div><h3>${isNew ? 'Add a password' : esc(p.title)}</h3></div>
      <label class="field"><span>Title</span><input id="pm-title" value="${esc(p ? p.title : '')}" placeholder="What is it for?" maxlength="80" autocomplete="off" autofocus></label>
      <label class="field"><span>Username or email <em>optional</em></span><input id="pm-user" value="${esc(p ? p.username : '')}" maxlength="120" autocomplete="off"></label>
      <div class="field"><span>Password</span><div class="input-row">
        <input class="input mono" id="pm-pass" type="${shown ? 'text' : 'password'}" value="${esc(p ? p.value : '')}" autocomplete="new-password" spellcheck="false">
        <button type="button" class="icon-btn" id="pm-eye" title="Show / hide">${icon(shown ? 'eyeOff' : 'eye')}</button>
        <button type="button" class="icon-btn" id="pm-gen" title="Generate a strong password">${icon('refresh')}</button>
      </div></div>
      <label class="field"><span>Website <em>optional</em></span><input id="pm-url" value="${esc(p ? p.url : '')}" placeholder="example.com" maxlength="200" autocomplete="off"></label>
      ${refs ? `<p class="hint">Highlighted in ${plural(refs, 'note')}. Changing the password here updates the highlighted text in ${refs === 1 ? 'that note' : 'those notes'} too.</p>` : ''}
      <div class="mac-actions">${isNew ? '<span class="spacer"></span>' : '<button class="mbtn danger-ghost" id="pm-del">Delete</button><span class="spacer"></span>'}
        <button class="mbtn" data-close>Cancel</button><button class="mbtn primary" id="pm-ok">${isNew ? 'Save password' : 'Save'}</button></div>
    </div>`, { cls: 'md' });
  const passEl = $('#pm-pass', m.win);
  $('#pm-eye', m.win).addEventListener('click', () => { shown = !shown; passEl.type = shown ? 'text' : 'password'; $('#pm-eye', m.win).innerHTML = icon(shown ? 'eyeOff' : 'eye'); });
  $('#pm-gen', m.win).addEventListener('click', () => { passEl.value = genPassword(); shown = true; passEl.type = 'text'; $('#pm-eye', m.win).innerHTML = icon('eyeOff'); });
  const submit = () => {
    const title = $('#pm-title', m.win).value.trim(), value = passEl.value;
    if (!title) { m.shake(); $('#pm-title', m.win).focus(); return; }
    if (!value) { m.shake(); passEl.focus(); return; }
    if (/[\r\n]/.test(value)) { m.shake(); return; }
    const username = $('#pm-user', m.win).value.trim(), url = $('#pm-url', m.win).value.trim();
    if (isNew) state.passwords.push({ id: uid(), title, value, username, url, origin: 'manual', createdAt: Date.now(), updatedAt: Date.now() });
    else {
      const valueChanged = p.value !== value;
      Object.assign(p, { title, value, username, url, updatedAt: Date.now() });
      if (valueChanged) setChipValues(p.id, value);
      if (ed.note) normalizeChips(edBody());
    }
    save(); m.close(true);
    if (ui.view === 'passwords') render(false);
    toast(isNew ? `\u201c${title}\u201d saved` : 'Password updated', { ico: 'key' });
  };
  $('#pm-ok', m.win).addEventListener('click', submit);
  onEnter([$('#pm-title', m.win), $('#pm-user', m.win), passEl, $('#pm-url', m.win)], submit);
  if (!isNew) $('#pm-del', m.win).addEventListener('click', () => { m.close(); deletePassword(p.id); });
}
async function deletePassword(id) {
  const p = pwById(id);
  if (!p) return;
  const n = (collectRefs().get(id) || new Set()).size;
  const ok = await confirmBox({
    title: `Delete \u201c${p.title}\u201d?`,
    message: n ? `It\u2019s highlighted in ${plural(n, 'note')}. The text stays in the note but won\u2019t be highlighted any more.` : 'It will be removed from Passwords.',
    ok: 'Delete password',
  });
  if (!ok) return;
  unwrapChips(id);
  state.passwords = state.passwords.filter(x => x.id !== id);
  trash.delete(id);
  if (ed.note) { commitBody(); updateFooter(); }
  save();
  refreshPasswordsIfOpen();
  if (ui.view === 'passwords') render(false);
  toast('Password deleted', { ico: 'trash' });
}

/* ----- notes: archive / delete ----- */
function setArchived(n, archived) {
  n.archived = archived;
  save();
  if (ed.note === n) closeEditor(); else render(false);
  toast(archived ? 'Note archived' : 'Note moved back to My Notes', {
    ico: 'archive', action: 'Undo', onAction: () => { n.archived = !archived; save(); render(false); },
  });
}
async function deleteNote(n) {
  const refs = collectRefs();
  const ids = [...new Set([...n.body.matchAll(/data-pw="([\w-]+)"/g)].map(m => m[1]))];
  const lost = ids.map(pwById).filter(p => p && p.origin === 'note' && (refs.get(p.id) || new Set()).size === 1);
  const msg = lost.length
    ? `This also deletes ${plural(lost.length, 'saved password')} (${lost.map(p => esc('\u201c' + p.title + '\u201d')).join(', ')}) from Passwords, because ${lost.length === 1 ? 'it only lives' : 'they only live'} in this note.`
    : 'You can undo this for a few seconds afterwards.';
  const ok = await confirmBox({ title: `Delete \u201c${n.title || 'Untitled note'}\u201d?`, message: msg, ok: 'Delete note' });
  if (!ok) return;
  if (ed.note === n) closeEditor(true);
  state.notes = state.notes.filter(x => x !== n);
  reconcile();
  save();
  render(false);
  toast('Note deleted', {
    ico: 'trash', action: 'Undo', onAction: () => { state.notes.push(n); reconcile(); save(); render(false); toast('Note restored'); },
  });
}

/* =========================================================
   Actions (event delegation)
   ========================================================= */
const SEG_HANDLERS = {
  noteFilter: () => { $('#notes-track').innerHTML = notesTrackHtml(); $('#notes-track').scrollLeft = 0; initCarousel($('#notes-car')); },
  folderFilter: () => { $('#folders-track').innerHTML = foldersTrackHtml(); $('#folders-track').scrollLeft = 0; initCarousel($('#folders-car')); },
  pwFilter: () => { $('#pw-list').classList.remove('quiet'); $('#pw-list').innerHTML = pwListHtml(); },
  docFilter: () => { $('#doc-grid-wrap').classList.remove('quiet'); $('#doc-grid-wrap').innerHTML = docGridHtml(); },
};
const actions = {
  go: el => go(el.dataset.view),
  'new-note': el => newNote('folder' in el.dataset ? (el.dataset.folder || null) : undefined),
  'open-note': el => openNote(el.dataset.id, el),
  'open-folder': el => {
    const f = folderById(el.dataset.id);
    if (f) { f.openedAt = Date.now(); save(); }
    go('folder', { folderId: el.dataset.id });
  },
  'new-folder': () => folderModal(),
  'edit-folder': el => folderModal(folderById(el.dataset.id)),
  'toggle-folders': () => { state.prefs.foldersCollapsed = !state.prefs.foldersCollapsed; save(); $('#folders-block').classList.toggle('collapsed', state.prefs.foldersCollapsed); },
  seg: el => {
    const seg = el.closest('.seg'), name = seg.dataset.seg, v = el.dataset.value;
    if (name in state.prefs) { state.prefs[name] = v; save(); } else ui[name] = v;
    $$('.seg-btn', seg).forEach(b => b.classList.toggle('on', b === el));
    placePill(seg);
    if (SEG_HANDLERS[name]) SEG_HANDLERS[name]();
  },
  car: el => { const t = $('.track', el.closest('.carousel')); t.scrollBy({ left: Number(el.dataset.dir) * t.clientWidth * 0.75, behavior: 'smooth' }); },
  'mobile-menu': () => document.body.classList.toggle('menu-open'),
  'brand-menu': el => openMenu(el, `<div class="menu-head">${esc(state.settings.workspace)}</div>
      <button data-m="profile">${icon('user')}Edit profile</button>
      <button data-m="export">${icon('download')}Download backup</button>
      <button data-m="import">${icon('upload')}Restore from backup</button>
      ${vault.key ? `<hr><button data-m="lock">${icon('lock')}Lock now</button>` : ''}`, a => {
    if (a === 'lock') lockApp();
    if (a === 'profile') go('settings');
    if (a === 'export') exportData();
    if (a === 'import') $('#import-file').click();
  }),

  // editor
  'close-editor': () => closeEditor(),
  'ed-cmd': el => {
    const body = edBody();
    if (!ed.note) return;
    if (document.activeElement !== body) body.focus();
    const cmd = el.dataset.cmd;
    if (cmd === 'heading') {
      const cur = (document.queryCommandValue('formatBlock') || '').toLowerCase();
      document.execCommand('formatBlock', false, /h2/.test(cur) ? 'div' : 'h2');
    } else document.execCommand(cmd, false, null);
    updateToolbarState();
  },
  'ed-pw': () => startSavePassword(),
  'ed-link': () => linkFileModal(),
  'ed-color': el => { if (!ed.note) return; ed.note.color = el.dataset.color || null; touch(ed.note); renderEditorColors(); },
  'ed-archive': () => { if (ed.note) setArchived(ed.note, !ed.note.archived); },
  'ed-delete': () => { if (ed.note) deleteNote(ed.note); },

  // archives
  unarchive: el => { const n = noteById(el.dataset.id); if (n) setArchived(n, false); },
  'delete-note': el => { const n = noteById(el.dataset.id); if (n) deleteNote(n); },

  // passwords
  'pw-add': () => pwModal(),
  'pw-edit': el => pwModal(pwById(el.dataset.id)),
  'pw-delete': el => deletePassword(el.dataset.id),
  'pw-reveal': el => { const id = el.dataset.id; if (ui.revealed.has(id)) ui.revealed.delete(id); else ui.revealed.add(id); refreshPasswordsIfOpen(); },
  'pw-copy': el => { const p = pwById(el.dataset.id); if (p) copyText(p.value, `\u201c${p.title}\u201d copied`); },
  'pw-goto-note': el => {
    const pwId = el.dataset.pw;
    openNote(el.dataset.note, el);
    setTimeout(() => {
      const chip = edBody().querySelector(`.pw-chip[data-pw="${pwId}"]`);
      if (!chip) return;
      chip.scrollIntoView({ behavior: 'smooth', block: 'center' });
      chip.classList.remove('flash'); void chip.offsetWidth; chip.classList.add('flash');
      setTimeout(() => chip.classList.remove('flash'), 1700);
    }, 380);
  },
  'goto-pw': el => go('passwords', { flashPw: el.dataset.id, pwFilter: 'all', pwQuery: '' }),

  // documents
  'doc-add': () => docModal(),
  'open-doc': el => { const d = docById(el.dataset.id); if (d) openFile(d); },
  'doc-menu': el => {
    const d = docById(el.dataset.id);
    if (!d) return;
    const pref = state.openPrefs[prefKey(d.path)];
    openMenu(el, `<div class="menu-head">${esc(d.title)}</div>
      <button data-m="app">${icon('external')}Open in app</button>
      <button data-m="loc">${icon('folderOpen')}Open file location</button>
      ${pref ? `<button data-m="ask">${icon('refresh')}Ask me every time</button>` : ''}
      <button data-m="copy">${icon('copy')}Copy path</button>
      <hr>
      <button data-m="edit">${icon('pencil')}Edit</button>
      <button data-m="remove" class="danger">${icon('trash')}Remove from Documents</button>`, async a => {
      if (a === 'app') openInApp(d.path);
      if (a === 'loc') openLocation(d.path);
      if (a === 'ask') { delete state.openPrefs[prefKey(d.path)]; save(); render(false); toast('It will ask next time', { ico: 'refresh' }); }
      if (a === 'copy') copyText(d.path, 'Path copied');
      if (a === 'edit') docModal(d);
      if (a === 'remove') {
        const ok = await confirmBox({ title: `Remove \u201c${d.title}\u201d?`, message: 'Only the link is removed. The file on your computer is not touched, and links already in notes keep working.', ok: 'Remove' });
        if (!ok) return;
        state.docs = state.docs.filter(x => x !== d); save(); render(false);
      }
    });
  },

  // settings
  'set-ui-font': el => { state.settings.uiFont = el.dataset.id; save(); applySettings(); $$('[data-action="set-ui-font"]').forEach(b => b.classList.toggle('on', b === el)); },
  'set-note-font': el => { state.settings.noteFont = el.dataset.id; save(); applySettings(); $$('[data-action="set-note-font"]').forEach(b => b.classList.toggle('on', b === el)); },
  'set-accent': el => { state.settings.accent = el.dataset.id; save(); applySettings(); $$('[data-action="set-accent"]').forEach(b => b.classList.toggle('on', b === el)); },
  'reset-pref': el => { delete state.openPrefs[el.dataset.key]; save(); render(false); },
  'reset-all-prefs': () => { state.openPrefs = {}; save(); render(false); toast('Every file will ask again', { ico: 'refresh' }); },
  export: () => exportData(),
  'set-master': () => masterModal('set'),
  'change-master': () => masterModal('change'),
  'remove-master': () => masterModal('remove'),
  'lock-now': () => lockApp(),
  import: () => $('#import-file').click(),
  'reset-all': async () => {
    const ok = await confirmBox({ title: 'Erase everything?', message: `All notes, folders, passwords and document links in this browser will be deleted and the sample notes put back${vault.key ? ', and the master password is removed' : ''}. Download a backup first if you might want them.`, ok: 'Erase everything' });
    if (!ok) return;
    vault.key = null; vault.salt = null; vault.hint = '';
    state = seedState(); trash.clear(); persist(); applySettings(); go('home');
    toast('Fresh start');
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = actions[el.dataset.action];
  if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  fn(el, e);
});

/* ----- view-level inputs ----- */
$('#view').addEventListener('input', e => {
  const t = e.target;
  const quietly = (sel, html) => { const el = $(sel); el.classList.add('quiet'); el.innerHTML = html; };
  if (t.id === 'search-input') { ui.search = t.value; quietly('#search-results', searchResultsHtml()); return; }
  if (t.id === 'pw-search') { ui.pwQuery = t.value; quietly('#pw-list', pwListHtml()); return; }
  if (t.id === 'doc-search') { ui.docQuery = t.value; quietly('#doc-grid-wrap', docGridHtml()); return; }
  const key = t.dataset.setting;
  if (!key) return;
  if (t.type === 'checkbox') state.settings[key] = t.checked;
  else if (t.type === 'range') { state.settings[key] = Number(t.value); const sv = $('#size-val'); if (sv) sv.textContent = t.value + 'px'; }
  else state.settings[key] = key === 'autoLock' ? Number(t.value) : t.value;
  save(); applySettings();
});

/* ----- export / import ----- */
async function exportData() {
  await persist();
  const text = vault.key ? JSON.stringify(await buildEnvelope(JSON.stringify(state))) : JSON.stringify(state, null, 2);
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tangerine-notes-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(vault.key ? 'Encrypted backup downloaded. You\u2019ll need your master password to restore it.' : 'Backup downloaded', { ico: 'download', ms: 5000 });
}
$('#import-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    let data = JSON.parse(await f.text());
    if (data && data.enc === 1) {
      const pw = await askPassword('Encrypted backup', 'Enter the master password this backup was made with.');
      if (pw == null) return;
      try { data = (await openEnvelope(data, pw)).data; } catch (err) { toast('That password doesn\u2019t open this backup', { ico: 'lock' }); return; }
    }
    if (!data || !Array.isArray(data.notes) || !Array.isArray(data.folders)) throw new Error('bad');
    const ok = await confirmBox({ title: 'Restore this backup?', message: `It has ${plural(data.notes.length, 'note')}, ${plural(data.folders.length, 'folder')} and ${plural((data.passwords || []).length, 'password')}. Everything currently here will be replaced.`, ok: 'Restore', danger: false, ico: 'upload' });
    if (!ok) return;
    if (ed.note) closeEditor(true);
    state = migrate(data); trash.clear(); cleanupOrphans(); persist(); applySettings(); go('home');
    toast('Backup restored', { ico: 'upload' });
  } catch (err) { toast('That file isn\u2019t a Tangerine backup', { ico: 'info' }); }
});

/* =========================================================
   Editor wiring
   ========================================================= */
(function wireEditor() {
  const body = edBody(), title = $('#ed-title');
  title.addEventListener('input', () => { if (!ed.note) return; ed.note.title = title.value; touch(ed.note); });
  title.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault(); body.focus();
      const r = document.createRange(); r.selectNodeContents(body); r.collapse(true);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    }
  });
  $('#ed-folder').addEventListener('change', e => { if (!ed.note) return; ed.note.folderId = e.target.value || null; touch(ed.note); renderEditorColors(); });

  body.addEventListener('input', () => { ed.seq++; normalizeChips(body); commitBody(); });
  body.addEventListener('paste', e => {
    e.preventDefault();
    const cd = e.clipboardData;
    const html = cd.getData('text/html');
    const out = html ? sanitizeHtml(html) : plainToHtml(cd.getData('text/plain'));
    if (out) document.execCommand('insertHTML', false, out);
  });
  let internalDrag = false;
  body.addEventListener('dragstart', () => { internalDrag = true; });
  document.addEventListener('dragend', () => { internalDrag = false; });
  document.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', e => { if (!body.contains(e.target) && !e.target.closest('.dropzone')) e.preventDefault(); });
  body.addEventListener('drop', e => {
    const dt = e.dataTransfer;
    if (!dt || internalDrag) return; // moving text inside the note: let the browser do it
    e.preventDefault();
    const html = dt.getData('text/html'), text = dt.getData('text/plain');
    if (!html && !text) { toast('Use Link file in the toolbar to link files from your computer', { ico: 'link' }); return; }
    let r = null;
    if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(e.clientX, e.clientY);
    else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(e.clientX, e.clientY); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); } }
    if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    document.execCommand('insertHTML', false, html ? sanitizeHtml(html) : plainToHtml(text));
  });
  body.addEventListener('click', e => {
    const fc = e.target.closest('.file-chip');
    if (fc) { e.preventDefault(); openFile({ title: fc.dataset.title, path: fc.dataset.path }); return; }
    const pc = e.target.closest('.pw-chip');
    if (pc) { e.preventDefault(); chipMenu(pc); }
  });
  body.addEventListener('scroll', () => { if ($('#sel-tb').classList.contains('show')) updateSelTb(); }, { passive: true });
  ['#ed-toolbar', '#sel-tb'].forEach(s => $(s).addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); }));
  document.addEventListener('selectionchange', updateSelTb);

  const ov = $('#editor-overlay');
  ov.addEventListener('mousedown', e => { if (e.target === ov) closeEditor(); });
})();

/* ----- keyboard ----- */
document.addEventListener('keydown', e => {
  if (vault.locked && !modalStack.length) return;
  if (e.key === 'Escape') {
    if (closeMenu()) return;
    if (modalStack.length) { modalStack[modalStack.length - 1].close(); return; }
    if (ed.note) { closeEditor(); return; }
    document.body.classList.remove('menu-open');
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.note-card, .doc-tile')) { e.preventDefault(); e.target.click(); return; }
  if (e.altKey && !e.ctrlKey && !e.metaKey && !modalStack.length) {
    const editing = e.target.closest && e.target.closest('input, textarea, [contenteditable="true"]');
    if (isMac && editing) return; // Option+letter types special characters on a Mac
    const map = { KeyN: () => newNote(), KeyS: () => go('search'), KeyP: () => go('passwords'), KeyR: () => go('archives') };
    if (vault.key) map.KeyL = () => lockApp();
    if (map[e.code]) { e.preventDefault(); map[e.code](); }
  }
});

/* =========================================================
   Master password: dialogs, lock screen, auto-lock
   ========================================================= */
function strength(pw) {
  if (pw.length < 8) return 0;
  let s = 1;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}
const STRENGTH = ['Too short (8+ characters)', 'Weak', 'Okay', 'Good', 'Strong'];
function askPassword(title, message) {
  return new Promise(res => {
    const m = openModal(`${macBar('')}<div class="mac-body center">
      <div class="app-icon">${icon('lock')}</div><h3>${esc(title)}</h3><p class="mac-text">${esc(message)}</p>
      <label class="field"><span>Password</span><input type="password" id="ap-pw" autocomplete="current-password" autofocus></label>
      <div class="mac-actions"><button class="mbtn" data-close>Cancel</button><button class="mbtn primary" id="ap-ok">Continue</button></div></div>`,
      { cls: 'sm', onClose: v => res(typeof v === 'string' ? v : null) });
    const go2 = () => { const v = $('#ap-pw', m.win).value; if (!v) { m.shake(); return; } m.close(v); };
    $('#ap-ok', m.win).addEventListener('click', go2);
    onEnter([$('#ap-pw', m.win)], go2);
  });
}
async function checkMaster(pw) {
  await persist();
  const env = readEnvelope();
  if (!env) return false;
  try { await openEnvelope(env, pw); return true; } catch (e) { return false; }
}
function masterModal(mode) {
  if (!cryptoOk) { toast('This browser can\u2019t encrypt here', { ico: 'info' }); return; }
  const needCurrent = mode !== 'set', needNew = mode !== 'remove';
  const titles = { set: 'Set a master password', change: 'Change master password', remove: 'Turn off master password' };
  const m = openModal(`${macBar('Master Password')}
    <div class="mac-body">
      <div style="text-align:center"><div class="app-icon">${icon(mode === 'remove' ? 'unlink' : 'lock')}</div><h3>${titles[mode]}</h3>
      <p class="mac-text">${mode === 'set' ? 'Everything in Tangerine gets encrypted with this password.' : mode === 'change' ? 'Your data is re-encrypted with the new password.' : 'Your notes will be stored unencrypted in this browser again.'}</p></div>
      ${needCurrent ? `<label class="field"><span>Current password</span><input type="password" id="mm-cur" autocomplete="current-password" autofocus></label>` : ''}
      ${needNew ? `
        <label class="field"><span>New password</span><input type="password" id="mm-new" autocomplete="new-password" ${needCurrent ? '' : 'autofocus'}></label>
        <div class="meter" id="mm-meter" data-s="0"><i></i><i></i><i></i><i></i><small>${STRENGTH[0]}</small></div>
        <label class="field"><span>Type it again</span><input type="password" id="mm-again" autocomplete="new-password"></label>
        <label class="field"><span>Hint <em>optional, shown on the lock screen</em></span><input id="mm-hint" maxlength="80" autocomplete="off" value="${esc(mode === 'change' ? vault.hint : '')}"></label>
        <div class="warn">${icon('info')}<span><b>There\u2019s no way to recover this password.</b> If you forget it, your notes and passwords can\u2019t be opened. ${mode === 'set' ? 'Download a backup first if you like.' : ''}</span></div>` : ''}
      <p class="hint" id="mm-err" style="color:#D33F27;min-height:1.2em"></p>
      <div class="mac-actions"><span class="spacer"></span><button class="mbtn" data-close>Cancel</button><button class="mbtn ${mode === 'remove' ? 'danger' : 'primary'}" id="mm-ok">${mode === 'set' ? 'Turn on' : mode === 'change' ? 'Change password' : 'Turn off'}</button></div>
    </div>`, { cls: 'md' });
  const err = t => { $('#mm-err', m.win).textContent = t; m.shake(); };
  $$('input', m.win).forEach(i => i.addEventListener('input', () => { $('#mm-err', m.win).textContent = ''; }));
  if (needNew) $('#mm-new', m.win).addEventListener('input', e => {
    const sc = strength(e.target.value);
    const meter = $('#mm-meter', m.win);
    meter.dataset.s = sc; $('small', meter).textContent = STRENGTH[sc];
  });
  let busy = false;
  const submit = async () => {
    if (busy) return;
    const cur = needCurrent ? $('#mm-cur', m.win).value : '';
    const nw = needNew ? $('#mm-new', m.win).value : '';
    if (needCurrent && !cur) return err('Enter your current password.');
    if (needNew) {
      if (nw.length < 8) return err('Use at least 8 characters.');
      if (nw !== $('#mm-again', m.win).value) return err('The two passwords don\u2019t match.');
    }
    busy = true;
    const btn = $('#mm-ok', m.win); const label = btn.textContent; btn.textContent = 'Working\u2026';
    try {
      if (needCurrent && !(await checkMaster(cur))) { busy = false; btn.textContent = label; return err('That\u2019s not your current password.'); }
      if (needNew) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        vault.key = await deriveKey(nw, salt, KDF_ITER);
        vault.salt = salt; vault.iter = KDF_ITER; vault.hint = $('#mm-hint', m.win).value.trim();
      } else { vault.key = null; vault.salt = null; vault.hint = ''; }
      await persist();
      m.close(true);
      render(false);
      toast(mode === 'set' ? 'Master password on. Everything is now encrypted.' : mode === 'change' ? 'Master password changed' : 'Master password turned off', { ico: 'lock', ms: 4500 });
    } catch (e) { busy = false; btn.textContent = label; err('Something went wrong. Nothing was changed.'); }
  };
  $('#mm-ok', m.win).addEventListener('click', submit);
  onEnter($$('input', m.win), submit);
}

function applyLook(look) {
  const ac = ACCENTS.find(a => a.id === (look && look.accent)) || ACCENTS[0];
  document.documentElement.style.setProperty('--accent', ac.color);
  const uf = UI_FONTS.find(f => f.id === (look && look.uiFont)) || UI_FONTS[0];
  loadFont(uf);
  document.documentElement.style.setProperty('--font-ui', `'${uf.family}', ui-rounded, system-ui, -apple-system, 'Segoe UI', sans-serif`);
  const ws = (look && look.workspace) || 'Tangerine';
  $('#brand-workspace').textContent = ws;
  $('#brand-name').textContent = '';
  return ws;
}
function showLock() {
  const env = readEnvelope();
  const ws = applyLook(env && env.look);
  $('#lock-title').textContent = `${ws} is locked`;
  $('#lock-hint').textContent = env && env.hint ? `Hint: ${env.hint}` : '';
  $('#lock-pw').value = '';
  $('#lock-err').textContent = '';
  document.body.classList.add('locked');
  $('#lock').classList.add('show');
  $('#lock').setAttribute('aria-hidden', 'false');
  $('#app').setAttribute('aria-hidden', 'true');
  setTimeout(() => $('#lock-pw').focus(), 120);
}
function hideLock() {
  $('#lock').classList.remove('show');
  $('#lock').setAttribute('aria-hidden', 'true');
  $('#app').removeAttribute('aria-hidden');
  document.body.classList.remove('locked');
}
async function lockApp() {
  if (!vault.key || vault.locked) return;
  if (ed.note) closeEditor(true);
  while (modalStack.length) modalStack[modalStack.length - 1].close();
  closeMenu(); hideSelTb();
  clearTimeout(saveTimer);
  await persist();
  vault.locked = true; vault.key = null; vault.salt = null;
  state = null; trash.clear(); ui.revealed.clear();
  $('#view').innerHTML = ''; $('#folder-list').innerHTML = '';
  $$('.toast').forEach(t => t.remove());
  showLock();
}
async function unlock(pw) {
  const env = readEnvelope();
  if (!env) return true;
  const { data, key, salt, iter } = await openEnvelope(env, pw); // throws on a wrong password
  Object.assign(vault, { key, salt, iter, hint: env.hint || '', locked: false });
  state = migrate(data);
  return true;
}
(function wireLock() {
  const form = $('#lock-form'), card = $('#lock .mac');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('#lock-pw').value;
    const btn = $('#lock-btn');
    if (!pw) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); return; }
    btn.disabled = true; btn.textContent = 'Unlocking\u2026';
    try {
      await unlock(pw);
      hideLock();
      lastActive = Date.now();
      if (!booted) boot(); else { applySettings(); go('home'); }
    } catch (err) {
      $('#lock-err').textContent = 'That\u2019s not the right password.';
      card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      $('#lock-pw').select();
    }
    btn.disabled = false; btn.textContent = 'Unlock';
  });
  card.addEventListener('animationend', e => { if (e.animationName === 'shake') card.classList.remove('shake'); });
  $('#lock-forgot').addEventListener('click', async () => {
    const ok = await confirmBox({ title: 'Start over?', message: 'Without the master password your notes can\u2019t be opened. Starting over permanently erases everything stored in this browser. Backup files you downloaded aren\u2019t affected.', ok: 'Erase and start over' });
    if (!ok) return;
    Object.assign(vault, { key: null, salt: null, hint: '', locked: false });
    state = seedState(); trash.clear();
    await persist();
    hideLock();
    if (!booted) boot(); else { applySettings(); go('home'); }
  });
})();
let lastActive = Date.now();
['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true, capture: true }));
setInterval(() => {
  if (!vault.key || vault.locked || !state) return;
  const mins = Number(state.settings.autoLock) || 0;
  if (mins > 0 && Date.now() - lastActive > mins * 60e3) lockApp();
}, 10000);

/* ---------------- boot ---------------- */
let booted = false;
function hydrateStatic() {
  $$('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });
  $$('[data-kbd]').forEach(el => { el.textContent = `${MOD} ${el.dataset.kbd}`; });
}
function boot() {
  booted = true;
  applySettings();
  cleanupOrphans();
  reconcile();
  persist();
  render();
  window.addEventListener('resize', () => { $$('.seg').forEach(placePill); $$('.carousel').forEach(initCarousel); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { $$('.seg').forEach(placePill); $$('.carousel').forEach(initCarousel); });
}
function start() {
  hydrateStatic();
  if (readEnvelope()) { vault.locked = true; showLock(); return; }
  state = loadState() || seedState();
  boot();
}
start();
