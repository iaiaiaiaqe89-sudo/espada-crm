'use strict';
/* Эспада CRM — приложение для менеджеров. Без сборки и зависимостей. */

/* ============================== Утилиты ============================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = (n) => String(n).padStart(2, '0');
const dStr = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dtStr = (d) => `${dStr(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const parseD = (s) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  const [hh, mm] = s.length > 10 ? s.slice(11, 16).split(':').map(Number) : [0, 0];
  return new Date(y, m - 1, d, hh, mm);
};
/**
 * Время по Бишкеку (UTC+6, без перехода на летнее), где бы ни был телефон: у возвращённой даты «местные» часы и день —
 * бишкекские. Все «сегодня», «сейчас», «просрочено» считаются от неё, а не от пояса устройства.
 */
const bkAt = (ms) => new Date(ms + (new Date(ms).getTimezoneOffset() + 360) * 60000);
const bkNow = () => bkAt(Date.now());
const todayS = () => dStr(bkNow());
const nowS = () => dtStr(bkNow());
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dStr(d); };
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
/** ЗП с 30.11.2026 — раз в две недели (решение 6 декабря): период 14 дней с понедельника, выплата в воскресенье в конце. Раньше — неделя. */
const ZP2_FROM = '2026-11-30';
const zpEnd = (w) => addDays(w, w >= ZP2_FROM ? 13 : 6);
function zpPeriod(ds) {
  const mon = addDays(ds, -((parseD(ds).getDay() + 6) % 7));
  if (mon < ZP2_FROM) return mon;
  const n = Math.round((parseD(mon) - parseD(ZP2_FROM)) / 864e5);
  return addDays(ZP2_FROM, Math.floor(n / 14) * 14);
}
const MONF = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WDF = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

function dayLabel(s) {
  if (!s) return '';
  const t = todayS();
  if (s === t) return 'сегодня';
  if (s === addDays(t, 1)) return 'завтра';
  if (s === addDays(t, -1)) return 'вчера';
  const d = parseD(s);
  return `${WD[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
}
function dueLabel(due) {
  if (!due) return 'без срока';
  const day = due.slice(0, 10), time = due.slice(11, 16);
  return day === todayS() ? time : `${dayLabel(day)}, ${time}`;
}
function ago(dt) {
  if (!dt) return '';
  const m = Math.round((bkNow().getTime() - parseD(dt).getTime()) / 60000);
  if (m < 2) return 'только что';
  if (m < 60) return `${m} мин`;
  if (m < 60 * 24) return `${Math.round(m / 60)} ч`;
  return `${Math.round(m / 1440)} дн`;
}
/** «25.11.2026» → «25 ноября» */
function ruDate(s) {
  const m = String(s || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  return m ? `${Number(m[1])} ${MONF[Number(m[2]) - 1]}` : s || '';
}
function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2); // 00996… → 996…
  if (d.length === 13 && d.startsWith('0996')) d = d.slice(1); // 0996… → 996…
  if (d.length === 10 && d[0] === '0') d = '996' + d.slice(1);
  else if (d.length === 9) d = '996' + d;
  return d;
}
function prettyPhone(p) {
  const d = normPhone(p);
  if (d.length === 12 && d.startsWith('996')) {
    const l = '0' + d.slice(3);
    return `${l.slice(0, 4)}\u00a0${l.slice(4, 7)}\u00a0${l.slice(7)}`; // неразрывно: номер не рвётся переносом
  }
  return String(p || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim();
}
/** Класс для показа: «9» → «9 кл», «7кл» и «1 курс» — как есть. */
const gr = (g) => { g = String(g || '').trim(); return !g ? '' : /^\d+$/.test(g) ? g + ' кл' : g; };
const waUrl = (p, text) => {
  const d = normPhone(p);
  return d.length >= 11 ? `https://wa.me/${d}${text ? '?text=' + encodeURIComponent(text) : ''}` : '';
};
const telUrl = (p) => { const d = normPhone(p); return d.length >= 11 ? 'tel:+' + d : ''; };
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* приватный режим */ } };
/** Номер версии берётся из ссылки на этот файл (app.js?v=19). */
const APP_VERSION = ((document.currentScript && document.currentScript.src.match(/[?&]v=(\d+)/)) || [])[1] || '';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isWide = () => matchMedia('(min-width: 1000px)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const buzz = (ms = 8) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* без вибрации */ } };
/** Склонение: plural(5, ['задача', 'задачи', 'задач']) → «задач». */
function plural(n, forms) {
  const a = Math.abs(Number(n)) % 100, b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b > 1 && b < 5) return forms[1];
  return forms[2];
}
const NONAME = '<span class="noname">без имени</span>';

/* ============================== Иконки ============================== */

const ICONS = {
  today: '<rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.5h17M8.6 14.6l2.2 2.2 4.6-4.6"/>',
  board: '<rect x="3.5" y="4" width="5" height="16" rx="1.6"/><rect x="9.5" y="4" width="5" height="11" rx="1.6"/><rect x="15.5" y="4" width="5" height="7" rx="1.6"/>',
  tasks: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M3.6 6.2l1.4 1.4L7.6 5M3.6 12.2l1.4 1.4 2.6-2.6M3.6 18.2l1.4 1.4 2.6-2.6"/>',
  more: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.6 4.2v4.6H15"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  wa: '<path d="M4.2 19.8l1.2-3.6A8.2 8.2 0 1 1 8.2 19z"/><path d="M9.4 8.6c-.3 2.9 3 6.3 6 6l.7-1.6-1.8-.9-.9.8c-1-.4-1.9-1.3-2.3-2.3l.8-.9-.9-1.8z"/>',
  phone: '<path d="M5.2 4h3.2l1.6 4-2 1.3a10.5 10.5 0 0 0 6.7 6.7l1.3-2 4 1.6v3.2a1.6 1.6 0 0 1-1.7 1.6A16.2 16.2 0 0 1 3.6 5.7 1.6 1.6 0 0 1 5.2 4z"/>',
  task: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4.5V3h6v1.5M8.5 11h7M8.5 15h4"/>',
  trial: '<rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M8 2.8v3.4M16 2.8v3.4M3.5 9.5h17M12 12.5v5M9.5 15h5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  send: '<path d="M21 3.5L3 10.8l6.8 2.5L12.3 20z"/><path d="M9.8 13.3L21 3.5"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
  user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/>',
  chev: '<path d="M7 10l5 5 5-5"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7M10.2 11v6M13.8 11v6"/>',
  alert: '<path d="M12 8.5v4.5"/><path d="M12 16.6v.1"/><path d="M10.3 3.9L2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  wallet: '<rect x="3.5" y="6.5" width="17" height="13" rx="2.6"/><path d="M14.5 13h6"/><path d="M6.5 6.5l8.8-2.7a1.6 1.6 0 0 1 2 1.5v1.2"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M9.6 4.6L12 7l2.4-2.4M9.6 19.4L12 17l2.4 2.4"/>',
  chart: '<path d="M4 20h16"/><path d="M7 16.5v-5M12 16.5V7M17 16.5v-8.5"/>',
  users: '<circle cx="9" cy="8.5" r="3.4"/><path d="M2.8 19.5c1-3.2 3.4-5 6.2-5s5.2 1.8 6.2 5"/><path d="M15.2 5.4a3.4 3.4 0 0 1 0 6.3M17.6 14.8c1.7.7 2.9 2.3 3.6 4.7"/>',
};
/* Знак «Эспада» — векторы из брендбука (слайд 4), цвета задаются в tokens.css / brand.css */
const LOGO = `<svg viewBox="0 0 210.9 269" aria-hidden="true">
  <path class="lg-f" d="M6.5 223.3L6.5 105.4C6.5 50.9 50.9 6.5 105.4 6.5C160 6.5 204.3 50.9 204.3 105.4L204.3 223.3L105.5 262L6.5 223.3L6.5 223.3L6.5 223.3"/>
  <path class="lg-o" d="M105.4 0C77.3 0 50.8 11 30.9 30.9C11 50.8 0 77.3 0 105.4L0 227.8L8.3 231L100.7 267.2L105.5 269L110.2 267.2L202.6 231L210.9 227.8L210.9 105.4C210.9 77.3 199.9 50.8 180 30.9C160.1 11 133.6 0 105.4 0L105.4 0M105.4 13C156.5 13 197.8 54.4 197.8 105.4L197.8 218.9L105.5 255L13 218.9L13 105.4C13 54.4 54.4 13 105.4 13"/>
  <path class="lg-o" d="M105.4 119.4C111.2 119.4 115.2 117.9 118.8 115.2L118.8 13.9C114.5 13.3 110 13 105.4 13C100.9 13 96.4 13.3 92 13.9L92 115.2C95.7 117.9 99.6 119.4 105.4 119.4L105.4 119.4"/>
  <path class="lg-o" d="M105.4 147.4C100.4 147.4 96 146.8 92 145.7L92 253.4L105.4 259L118.8 253.4L118.8 145.7C114.8 146.8 110.4 147.4 105.4 147.4L105.4 147.4L105.4 147.4"/>
  <path class="lg-s" d="M197.7 112.8C197.8 111.5 197.8 110.2 197.8 108.8C197.8 108.5 197.8 108.2 197.8 108C190.6 102.4 181.1 97.7 167.7 97.7C146.6 97.7 135.3 109.1 127.1 117.4C124.1 120.5 121.5 123.1 118.8 125.1L118.8 155.1C131.6 151.6 139.7 143.4 145.9 137.1C153.2 129.7 157.6 125.3 167.7 125.3C177.7 125.3 182.1 129.7 189.4 137.1C191.8 139.6 194.6 142.4 197.8 145.1L197.8 112.8L197.7 112.8"/>
  <path class="lg-s" d="M43.2 125.3C53.2 125.3 57.6 129.7 64.9 137.1C71.2 143.4 79.2 151.6 92 155.1L92 125.1C89.3 123.1 86.8 120.5 83.7 117.4C75.5 109.1 64.2 97.7 43.2 97.7C29.7 97.7 20.3 102.4 13 107.9C13 108.2 13 108.5 13 108.8C13 110.2 13.1 111.5 13.1 112.8L13 112.8L13 145C16.2 142.3 19 139.6 21.5 137.1C28.7 129.7 33.1 125.3 43.2 125.3L43.2 125.3"/>
  <path class="lg-o" d="M197.7 101.2C197.8 99.9 197.8 98.5 197.8 97.2C197.8 96.9 197.8 96.6 197.8 96.3C190.6 90.8 181.1 86.1 167.7 86.1C146.6 86.1 135.3 97.5 127.1 105.8C124.1 108.9 121.5 111.5 118.8 113.4L118.8 143.4C131.6 139.9 139.7 131.8 145.9 125.4C153.2 118.1 157.6 113.7 167.7 113.7C177.7 113.7 182.1 118.1 189.4 125.4C191.8 128 194.6 130.7 197.8 133.4L197.8 101.2L197.7 101.2"/>
  <path class="lg-o" d="M43.2 113.7C53.2 113.7 57.6 118.1 64.9 125.5C71.2 131.8 79.2 139.9 92 143.4L92 113.5C89.3 111.5 86.8 108.9 83.7 105.8C75.5 97.5 64.2 86.1 43.2 86.1C29.7 86.1 20.3 90.8 13 96.3C13 96.6 13 96.9 13 97.2C13 98.5 13.1 99.9 13.1 101.2L13 101.2L13 133.4C16.2 130.7 19 127.9 21.5 125.4C28.7 118.1 33.1 113.7 43.2 113.7L43.2 113.7"/>
  <path class="lg-o" d="M92 110.6L92 146C96 147.2 100.4 148 105.4 148C110.4 148 114.8 147.2 118.8 146L118.8 110.5C115.2 113.7 111.2 115.5 105.4 115.5C99.6 115.5 95.7 113.7 92 110.6L92 110.6"/>
</svg>`;
const mark = (letter = 'Э') => `<span class="mk-letter">${letter}</span><span class="mk-logo">${LOGO}</span>`;

const SKINS = { brand: 'Фирменное «Эспада»', plain: 'Обычное' };
function applySkin(skin) {
  const s = skin === 'plain' ? 'plain' : 'brand'; // фирменное — по умолчанию
  if (s === 'brand') document.documentElement.dataset.skin = 'brand'; else delete document.documentElement.dataset.skin;
  // цвет строки состояния — фон страницы из tokens.css (светлая или тёмная тема)
  const color = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (color) document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', color));
  return s;
}

const ic = (n, sw = 1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

/* ============================== Константы ============================== */

const RESULTS = ['Записался', 'Думает', 'Перенос', 'Не пришёл', 'Отказ'];
const GRADES = ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const TASK_IDEAS = ['Позвонить', 'Написать в WhatsApp', 'Напомнить об оплате', 'Отправить расписание', 'Назначить пробный'];

/* ============================== Доступ ============================== */

/*
 * Несколько профилей на одном устройстве: например, Билал — менеджер и преподаватель,
 * Дмитрий — преподаватель и вход Алтынай. Профиль = личная ссылка (api + ключ); активный лежит в espada-auth.
 * У кого одна ссылка — ничего не меняется.
 */
const PROF_KEY = 'espada-profiles';
function profiles() {
  try { const l = JSON.parse(lsGet(PROF_KEY) || '[]'); return Array.isArray(l) ? l.filter((p) => p && p.api && p.key) : []; } catch { return []; }
}
function saveProfiles(l) { lsSet(PROF_KEY, l.length ? JSON.stringify(l) : null); }
function addProfile(p) {
  const l = profiles();
  const i = l.findIndex((x) => x.key === p.key);
  if (i >= 0) l[i] = { ...l[i], api: p.api, name: p.name || l[i].name || '', role: p.role || l[i].role || '' };
  else l.push({ api: p.api, key: p.key, name: p.name || '', role: p.role || '' });
  saveProfiles(l);
}
function dropProfile(key) { saveProfiles(profiles().filter((p) => p.key !== key)); }
/** Ссылка доступа → { api, key } или null. Подходит и целая ссылка, и кусок после «#». */
function parseAccess(v) {
  v = String(v || '').trim();
  const i = v.indexOf('#');
  const h = new URLSearchParams(i >= 0 ? v.slice(i + 1) : v);
  return h.get('api') && h.get('k') ? { api: h.get('api'), key: h.get('k') } : null;
}
const profRole = (p) => (p.role === 'teacher' ? 'преподаватель' : p.role === 'manager' ? 'менеджер' : '');
const profName = (p) => p.name || 'Профиль';

const CFG = (() => {
  const h = new URLSearchParams(location.hash.slice(1));
  let api = h.get('api'), key = h.get('k');
  if (h.has('demo')) lsSet('espada-demo', '1');
  if (h.get('skin')) lsSet('espada-skin', h.get('skin') === 'brand' ? 'brand' : 'plain');
  let saved = {};
  try { saved = JSON.parse(lsGet('espada-auth') || '{}') || {}; } catch { /* пусто */ }
  if (api && key) {
    addProfile({ api, key }); // новая ссылка — ещё один профиль, прежние остаются
    // Иконка на экране «Домой» всегда открывается с той ссылкой, с которой её добавили.
    // Если её уже применяли, а потом переключились на другой профиль — остаёмся в выбранном.
    const known = profiles().some((p) => p.key === saved.key);
    if (lsGet('espada-link') === key && saved.key && known) ({ api, key } = saved);
    else {
      lsSet('espada-auth', JSON.stringify({ api, key }));
      lsSet('espada-link', key);
      lsSet('espada-demo', null);
    }
  } else {
    ({ api, key } = saved);
    if (api && key) addProfile({ api, key });
  }
  return { api, key, demo: lsGet('espada-demo') === '1' };
})();

/** Действия, которые только читают. Остальные — правки: пока они идут, фоновое обновление не затирает экран. */
const READS = new Set(['bootstrap', 'tBootstrap', 'slots', 'grids', 'checkPhone', 'studentInfo', 'students', 'trialArchive', 'tCard', 'dir', 'baseMeta', 'myPay']);
let writes = 0, wroteAt = 0;

/* ---------- Скорость: последние запросы (Ещё → Скорость) ---------- */
const SPEED_KEY = 'espada-speed';
function speedLog() { try { const l = JSON.parse(lsGet(SPEED_KEY) || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }
function speedAdd(e) {
  const l = speedLog();
  l.push(e);
  lsSet(SPEED_KEY, JSON.stringify(l.slice(-60)));
}

/* ---------- Быстрое чтение через Cloudflare (cloudflare/fast.js) ----------
 * Apps Script выдаёт подписанный пропуск (bootstrap → fast). С ним чтение идёт в воркер, который сам читает таблицы
 * через Google Sheets API — примерно за секунду вместо 3–5. Любой сбой воркера — тот же запрос в Apps Script, как раньше.
 * Правки всегда идут в Apps Script.
 */
const FAST_ACTIONS = new Set(['bootstrap', 'tBootstrap', 'students', 'tCard', 'studentInfo', 'checkPhone', 'grids', 'slots', 'trialArchive', 'baseMeta', 'dir', 'myPay']);
const fastKey = () => 'espada-fast-' + (CFG.key || '').slice(0, 6);
const fullKey = () => 'espada-full-' + (CFG.key || '').slice(0, 6);
function fastGet() {
  try {
    const f = JSON.parse(lsGet(fastKey()) || 'null');
    return f && f.url && f.token && f.exp > Date.now() + 60000 ? f : null;
  } catch { return null; }
}
let fastPause = 0; // после сбоя воркера минуту читаем только через Apps Script
async function callFast(f, action, payload) {
  const t0 = performance.now();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(f.url, { method: 'POST', body: JSON.stringify({ ...payload, action, ft: f.token }), signal: ctl.signal });
    const j = await res.json();
    speedAdd({ a: action, at: Date.now(), rt: Math.round(performance.now() - t0), ms: j.ms, ok: !!j.ok, cf: 1 });
    if (j.ok && j.data && typeof j.data === 'object') {
      Object.defineProperty(j.data, '__fast', { value: true }); // не сохраняется в кеш
      // воркер отдал копию из кэша старше 8 с, а свежую уже берёт у Google — экран тихо обновится через секунду
      if (j.age > 8000) Object.defineProperty(j.data, '__stale', { value: true });
      return j.data;
    }
    if (j.error === 'FAST_AUTH') lsSet(fastKey(), null); // пропуск устарел — новый придёт со следующим ответом Apps Script
    else console.warn('Cloudflare:', j.error);
  } catch (e) {
    console.warn('Cloudflare недоступен:', e && e.message);
  } finally {
    clearTimeout(timer);
  }
  fastPause = Date.now() + 60000;
  return undefined;
}

/** opts.slow — только через Apps Script (нужны данные, которых нет в таблицах: Telegram, отметки входа, сверка финансов). */
async function call(action, payload = {}, opts = {}) {
  if (!CFG.demo && FAST_ACTIONS.has(action) && !opts.slow && !payload.fresh && Date.now() > fastPause) {
    const f = fastGet();
    if (f) {
      // только что сохраняли правку — кэш воркера мог её не застать, читаем напрямую из таблиц
      const d = await callFast(f, action, writes || Date.now() - wroteAt < 30000 ? { ...payload, nc: 1 } : payload);
      if (d !== undefined) return d;
    }
  }
  const w = !READS.has(action);
  if (w) writes++;
  try {
    return CFG.demo ? await Demo.call(action, payload) : await callRaw(action, payload);
  } finally {
    if (w) { writes--; wroteAt = Date.now(); }
  }
}
async function callRaw(action, payload) {
  let res;
  const t0 = performance.now();
  try {
    res = await fetch(CFG.api, { method: 'POST', body: JSON.stringify({ ...payload, action, token: CFG.key }) });
  } catch {
    throw new Error('Нет связи с сервером. Проверьте интернет.');
  }
  if (!res.ok) throw new Error(`Сервер ответил ошибкой (${res.status})`);
  const j = await res.json();
  speedAdd({ a: action, at: Date.now(), rt: Math.round(performance.now() - t0), ms: j.ms, lock: j.lock, open: j.open, ok: !!j.ok });
  if (j.ok && j.data && Object.prototype.hasOwnProperty.call(j.data, 'fast')) {
    lsSet(fastKey(), j.data.fast ? JSON.stringify(j.data.fast) : null); // пропуск для Cloudflare (null — выключено)
    if (!payload.as) lsSet(fullKey(), String(Date.now()));
  }
  if (!j.ok) {
    if (j.error === 'AUTH') { lsSet('espada-auth', null); dropProfile(CFG.key); throw new Error('Ссылка недействительна. Откройте свою персональную ссылку ещё раз.'); }
    if (/^Неизвестное действие/.test(j.error)) throw new Error('Сервер ещё старой версии: в Apps Script обновите код и выпустите новую версию развёртывания');
    throw new Error(j.error);
  }
  return j.data;
}

/* ============================== Состояние ============================== */

const S = {
  d: null,
  view: lsGet('espada-view') || 'today',
  allTasks: false,
  busy: 0,
  loadedAt: 0,
  slots: {},
  nums: {},
  expanded: {},
  as: null, // менеджер смотрит кабинет этого преподавателя
  mgr: null, // данные CRM, пока открыт кабинет
};
const cacheKey = () => 'espada-cache-' + (CFG.demo ? 'demo' : (CFG.key || '').slice(0, 6));

/** Временная запись: показана сразу, пока сервер её сохраняет (id/row вида tmp-…). */
const isTmp = (v) => String(v).startsWith('tmp-');
function upsert(list, item, k) {
  const i = list.findIndex((x) => x[k] === item[k]);
  if (i >= 0) list[i] = { ...list[i], ...item }; else list.push(item);
}
function merge(r) {
  if (!r || !S.d) return;
  if (r.removed) {
    const rm = r.removed;
    if (rm.tasks) S.d.tasks = S.d.tasks.filter((t) => !rm.tasks.includes(t.id));
    if (rm.trials) {
      S.d.trials = S.d.trials.filter((t) => !rm.trials.includes(t.row));
      if (typeof AR !== 'undefined' && AR.list) AR.list = AR.list.filter((t) => !rm.trials.includes(t.row));
    }
  }
  // временные строки (сохранение ещё шло) уступают место настоящим; для FLIP это та же строка
  S.d.tasks.filter((t) => isTmp(t.id)).forEach((tt) => {
    const real = (r.tasks || []).find((t) => t.title === tt.title && !FLIP_ALIAS.has(String(t.id)));
    if (real) FLIP_ALIAS.set(String(real.id), String(tt.id));
  });
  S.d.trials.filter((t) => isTmp(t.row)).forEach((tt) => {
    const real = (r.trials || []).find((t) => t.date === tt.date && t.time === tt.time && t.teacher === tt.teacher && !FLIP_ALIAS.has(String(t.row)));
    if (real) FLIP_ALIAS.set(String(real.row), String(tt.row));
  });
  (r.tasks || []).forEach((t) => upsert(S.d.tasks, t, 'id'));
  (r.trials || []).forEach((t) => {
    upsert(S.d.trials, t, 'row');
    if (typeof AR !== 'undefined' && AR.list) upsert(AR.list, t, 'row');
  });
  S.d.tasks = S.d.tasks.filter((t) => !isTmp(t.id));
  S.d.trials = S.d.trials.filter((t) => !isTmp(t.row));
  if (typeof AR !== 'undefined' && AR.list) AR.list = AR.list.filter((t) => !isTmp(t.row));
  lsSet(cacheKey(), JSON.stringify(S.d));
  flipRender(() => { render(); rerenderSheets(); });
}

async function load(silent, slow) {
  S.busy++; updBusy();
  const as = S.as;
  const t0 = Date.now();
  try {
    const d = as ? await call('tBootstrap', { as }, { slow }) : await call('bootstrap', {}, { slow });
    if (S.as !== as) return; // пока грузилось, менеджер открыл или закрыл кабинет преподавателя
    // пока данные шли, в фоне сохранялась правка — они могут быть до неё; берём свежие чуть позже
    if (S.d && (writes || wroteAt > t0)) { reloadSoon(); return; }
    if (d.__fast) {
      // Cloudflare отдаёт только данные таблиц; Telegram, ссылки кабинетов и пропуск — из прошлого ответа Apps Script
      ['telegram', 'teacherBot', 'fast'].forEach((k) => { if (!(k in d) && S.d && S.d[k] !== undefined) d[k] = S.d[k]; });
      // раз в полчаса — полный ответ Apps Script в фоне (Telegram, отметка входа, свежий пропуск)
      const f = fastGet();
      if (!as && (Date.now() - Number(lsGet(fullKey()) || 0) > 30 * 60000 || !f || f.exp - Date.now() < 2 * 3600000)) {
        setTimeout(() => load(true, true), 2000);
      }
    }
    const first = !S.d;
    S.d = d;
    S.loadedAt = Date.now();
    staleAgain('boot', d, () => load(true));
    if (!as) {
      lsSet(cacheKey(), JSON.stringify(d));
      // подпись профиля для переключателя: чей вход и в какой роли
      if (!CFG.demo && d.me) addProfile({ api: CFG.api, key: CFG.key, name: d.me, role: d.role === 'teacher' ? 'teacher' : 'manager' });
    }
    render(first ? { anim: 'fade' } : {});
    rerenderSheets();
    if (!as && !prefetched) { prefetched = true; setTimeout(prefetch, 1500); } // экран мог открыться из кэша — тогда first = false
  } catch (e) {
    if (!S.d) renderFatal(e.message);
    else if (!silent) toast(e.message, { err: true });
  } finally {
    S.busy--; updBusy();
  }
}

let prefetched = false;
/** После входа тихо подгружаем списки других вкладок, чтобы они открывались сразу, без ожидания. */
function prefetch() {
  if (!S.d || isTeacher() || S.as || document.hidden) return;
  smLoad(false, true);
  arLoad(false, true);
  // панель директора: из Cloudflare, только если уже есть прошлая копия (первая загрузка — полная, через Apps Script)
  if (isDirector()) { drRestore(); if (DR.data) drLoad(false, false, false, true); }
  if (isAdmin()) myPayLoad();
}

/** Данные пришли из кэша воркера и устарели — через секунду ещё раз (не чаще раза в 15 с на каждый список). */
const staleAt = {};
function staleAgain(k, d, fn) {
  if (!d || !d.__stale || Date.now() - (staleAt[k] || 0) < 15000) return;
  staleAt[k] = Date.now();
  setTimeout(fn, 1200);
}

let reloadTimer = 0;
function reloadSoon() {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => { if (writes) reloadSoon(); else load(true); }, 1500);
}

/** Изменение на сервере с мгновенным откликом в интерфейсе. */
async function run(action, payload, optimistic) {
  const snap = optimistic ? JSON.stringify(S.d) : null;
  const arSnap = optimistic && typeof AR !== 'undefined' && AR.list ? JSON.stringify(AR.list) : null;
  if (optimistic) flipRender(() => { optimistic(); render(); rerenderSheets(); });
  S.busy++; updBusy();
  try {
    const r = await call(action, payload);
    merge(r);
    if (['enroll', 'recordPayment', 'undoPayment', 'setTrialResult', 'deleteTrial', 'bookTrial', 'editTrial'].includes(action)) { stDirty(); gridsStale(); }
    return r;
  } catch (e) {
    if (snap) flipRender(() => { S.d = JSON.parse(snap); if (arSnap) AR.list = JSON.parse(arSnap); render(); rerenderSheets(); });
    toast(e.message, { err: true });
    throw e;
  } finally {
    S.busy--; updBusy();
  }
}

/* ---------- Удаление с отменой ---------- */
/**
 * Строка пропадает с экрана сразу, а запрос на сервер уходит через 6 с — пока висит уведомление с «Отменить».
 * «Отменить» возвращает строку на место, до сервера дело не доходит. Пока удаление ждёт, каждая перерисовка снова
 * прячет строку (даже если свежие данные пришли с ней). Если приложение свернули или закрыли — запрос уходит сразу,
 * чтобы удаление не потерялось. Ошибка сервера — строка возвращается, ошибка видна в уведомлении.
 */
const PENDING_DEL = new Set();
const UNDO_MS = 6000;
function deleteLater({ msg, apply, undo, commit }) {
  const job = { apply, state: '' };
  const finish = () => { PENDING_DEL.delete(job); clearTimeout(job.timer); if (job.toast) job.toast.hide(); };
  job.fire = () => {
    if (job.state) return;
    job.state = 'sent'; finish();
    commit().catch(() => { flipRender(() => { undo(); render(); }); });
  };
  PENDING_DEL.add(job);
  flipRender(() => { apply(); render(); });
  job.timer = setTimeout(job.fire, UNDO_MS);
  job.toast = toast(msg, {
    action: 'Отменить', ms: UNDO_MS,
    onAction: () => {
      if (job.state) return;
      job.state = 'undone'; finish();
      flipRender(() => { undo(); render(); });
      toast('Удаление отменено');
    },
  });
}
const flushDeletes = () => [...PENDING_DEL].forEach((j) => j.fire());
document.addEventListener('visibilitychange', () => { if (document.hidden) flushDeletes(); });
addEventListener('pagehide', flushDeletes);
/** Вернуть элемент в массив на прежнее место (если его там ещё нет). */
function putBack(arr, item, idx, key) {
  if (!arr || arr.some((x) => x[key] === item[key])) return;
  arr.splice(Math.min(Math.max(idx, 0), arr.length), 0, item);
}

/* ============================== Выборки ============================== */

const me = () => S.d.me;
const isMain = () => S.d.me === S.d.main;
const parseTrialRef = (ref) => {
  const m = String(ref || '').match(/^tr:(\d+)(?::(.*))?$/);
  return m ? { row: Number(m[1]), phone: m[2] || '' } : null;
};
const trialLabel = (t) => (t.name || prettyPhone(t.phone) || 'Без имени') + (t.grade ? `, ${gr(t.grade)}` : '');
/** Изменить пробный сразу везде, где он лежит: в данных «Сегодня» и в «Всех пробных». */
function patchTrial(row, f) {
  [S.d.trials, typeof AR !== 'undefined' ? AR.list : null].forEach((l) => (l || []).forEach((x) => { if (x.row === row) f(x); }));
}
const trialByRow = (row) => {
  const r = Number(row);
  return (typeof AR !== 'undefined' && AR.list && AR.list.find((x) => x.row === r))
    || (S.d && S.d.trials && S.d.trials.find((x) => x.row === r)) || null;
};
/** Пробный, к которому привязана задача. Телефон в ссылке должен совпасть — иначе строки в «Пробных» сдвинули. */
const refMatches = (ref, tr) => {
  if (!ref || !tr || ref.row !== tr.row) return false;
  const a = normPhone(ref.phone);
  return a.length < 9 || a === normPhone(tr.phone);
};
const trialOfRef = (ref) => {
  const tr = ref ? trialByRow(ref.row) : null;
  return refMatches(ref, tr) ? tr : null;
};
const byDue = (a, b) => ((a.due || '9') < (b.due || '9') ? -1 : 1);
/** Служебные записи — отменённые отметки «Напомнили» — в списках задач не показываем. */
const isJunk = (t) => String(t.key || '').startsWith('x|') || /^\(отменено\) /.test(t.title || '');
const openTasks = () => S.d.tasks.filter((t) => !t.done && !t.key && !isJunk(t));
const myTask = (t) => t.owner === me() || (!t.owner && isMain());
const trialTasks = (row) => {
  const tr = trialByRow(row);
  return tr ? openTasks().filter((t) => refMatches(parseTrialRef(t.leadId), tr)).sort(byDue) : [];
};
const trialKey = (t) => `trial|${t.date}|${t.time}|${normPhone(t.phone) || t.name}`;

/** Ключи «напомнили»: ключ → время. */
function dismissed() {
  const m = {};
  S.d.tasks.forEach((t) => { if (t.key && t.done && (!m[t.key] || m[t.key] < t.doneAt)) m[t.key] = t.doneAt || nowS(); });
  return m;
}
function paymentsDue() {
  const m = dismissed();
  const days = Number(S.d.settings['Снова напомнить об оплате через (дней)']) || 3;
  const limit = dtStr(bkAt(Date.now() - days * 86400000));
  return S.d.payments.filter((p) => !(m[p.key] && m[p.key] > limit));
}
function trialsToday() {
  const t = todayS(), m = dismissed();
  return S.d.trials.filter((x) => x.date === t && x.result !== 'Перенос' && x.result !== 'Отказ')
    .sort((a, b) => (a.time < b.time ? -1 : 1))
    .map((x) => ({ ...x, reminded: !!m[trialKey(x)] }));
}
function trialsYesterday() {
  const yd = addDays(todayS(), -1), m = dismissed();
  return S.d.trials.filter((x) => x.date === yd && x.result !== 'Перенос' && x.result !== 'Отказ' && x.result !== 'Записался')
    .sort((a, b) => (a.time < b.time ? -1 : 1))
    .map((x) => ({ ...x, asked: !!m['aft|' + trialKey(x)] }));
}
function trialsNoResult() {
  const t = todayS(), from = addDays(t, -14);
  return S.d.trials.filter((x) => x.date < t && x.date >= from && !x.result)
    .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
}
function tpl(name, v) {
  const s = S.d.settings['Шаблон: ' + name] || '';
  return s.replace(/\{(имя|дата|время|преподаватель|формат|долг)\}/g, (_, k) => v[k] ?? '');
}
function trialVars(x) {
  const d = parseD(x.date);
  const dl = dayLabel(x.date);
  return {
    'имя': x.name || '', 'время': x.time || '', 'преподаватель': x.teacher || '',
    'формат': (x.format || '').toLowerCase(),
    'дата': dl === 'сегодня' || dl === 'завтра' ? dl : `${d.getDate()} ${MONF[d.getMonth()]} (${WD[d.getDay()]})`,
  };
}

/* ============================== Каркас ============================== */

const TAB_ORDER = ['today', 'trials', 'students', 'tasks', 'more'];
const SIDE_ORDER = ['today', 'trials', 'students', 'tasks', 'more'];
const TITLES = { dir: 'Директор', today: 'Сегодня', trials: 'Пробные', students: 'Ученики', tasks: 'Задачи', more: 'Ещё' };
const M_TAB_IC = { students: 'users', trials: 'trial', dir: 'chart' };
const VIEWS = {
  today: () => viewToday(), tasks: () => viewTasks(), more: () => viewMore(),
  students: () => viewStudents(), trials: () => viewTrials(), // students.js
  dir: () => viewDir(), // director.js
  // кабинет преподавателя (teacher.js)
  tday: () => tViewDay(), ttrial: () => tViewTrials(), tstud: () => tViewStudents(), tzp: () => tViewZp(), tmore: () => tViewMore(),
};
/** Вкладки и заголовки зависят от того, кто открыл приложение: менеджер или преподаватель. */
// директору — ещё вкладка «Директор» (director.js), первой. В нижнем меню телефона не больше 5 пунктов,
// поэтому «Задачи» директора живут в «Ещё» (боковое меню компьютера — полное)
const tabList = () => (isTeacher() ? T_TABS : isDirector() ? ['dir', ...TAB_ORDER.filter((v) => v !== 'tasks')] : TAB_ORDER);
const sideList = () => (isTeacher() ? T_TABS : isDirector() ? ['dir', ...SIDE_ORDER] : SIDE_ORDER);
const tabTitle = (v) => (isTeacher() ? T_TITLES : TITLES)[v];
const tabIcon = (v) => T_TAB_IC[v] || M_TAB_IC[v] || v;

/** Широкие таблицы (.t-cards) на телефоне становятся карточками: каждой ячейке — подпись из шапки таблицы. */
function labelCells(root) {
  $$('.t-cards table', root).forEach((t) => {
    const heads = $$('thead th', t).map((th) => th.textContent.trim());
    $$('tbody tr, tfoot tr', t).forEach((tr) => [...tr.cells].forEach((td, i) => { if (heads[i]) td.dataset.l = heads[i]; }));
  });
}

/**
 * Каркас — меню слева, шапка, нижняя панель и «+» — рисуется один раз и дальше только обновляется.
 * Раньше он пересоздавался при каждой перерисовке, и на Android нижняя панель мигала и «дёргалась».
 */
function shell() {
  const teacher = isTeacher();
  return `
    <aside class="sidebar">
      <div class="brand"><span class="mark">${mark()}</span><span>${teacher ? 'Эспада' : 'Эспада CRM'}</span></div>
      ${teacher ? '' : `<button class="btn primary side-new" data-act="newTrial">${ic('plus', 2.4)}Новый пробный<kbd>N</kbd></button>`}
      <nav class="side-nav">${sideList().map((v) => `
        <button class="nav-item" data-act="tab" data-v="${v}">${ic(tabIcon(v))}<span>${tabTitle(v)}</span><span class="badge hidden"></span></button>`).join('')}</nav>
      <div class="side-foot" data-act="profPick">${ic('user', 2)}<span class="me-name"></span><span class="pill accent hidden me-main">главный</span></div>
    </aside>
    <div class="app-body">
      ${S.as ? `<div class="demo-bar preview-bar"><span>Кабинет преподавателя: ${esc(S.as)}</span><button data-act="exitCab">${ic('x', 2.6)}Вернуться в CRM</button></div>`
        : CFG.demo ? '<div class="demo-bar">Демо-режим: данные ненастоящие и хранятся только на этом устройстве</div>' : ''}
      <header class="topbar">
        <div class="tb-logo">${LOGO}</div>
        <div class="tb-text" style="flex:1;min-width:0"><h1 id="tbTitle"></h1><div class="sub" id="tbSub"></div></div>
        ${teacher ? '' : `<button class="icon-btn" data-act="gsearch" aria-label="Поиск по имени и телефону" title="Поиск (/ или Ctrl K)" aria-keyshortcuts="/ Control+K Meta+K">${ic('search')}</button>`}
        <button class="icon-btn" id="busy" data-act="refresh" aria-label="Обновить" title="Обновить">${ic('refresh')}</button>
      </header>
      <main id="view"></main>
    </div>
    ${teacher ? '' : `<button class="fab" data-act="fabNew" aria-label="Новый пробный">${ic('plus', 2.4)}</button>`}
    <nav class="tabbar">${tabList().map((v) => `
      <button class="tab" data-act="tab" data-v="${v}">${ic(tabIcon(v))}<span>${tabTitle(v)}</span><span class="badge hidden"></span></button>`).join('')}</nav>`;
}

/**
 * opts.anim: 'left' | 'right' — переход между вкладками, 'fade' — первый показ,
 * 'soft' — только мягкое появление списков (смена фильтра). Без anim — тихая перерисовка данных.
 */
function render(opts = {}) {
  if (!S.d) return;
  PENDING_DEL.forEach((j) => j.apply()); // удалённое, но ещё не отправленное, не возвращается со свежими данными
  const anim = opts.anim && !reduced() ? opts.anim : '';
  const teacher = isTeacher();
  const mode = (teacher ? 't:' : 'm:') + (S.as || '') + (isDirector() ? ':dir' : '');
  if (!$('#app .tabbar') || !$('#view') || $('#app').dataset.mode !== mode) {
    $('#app').innerHTML = shell();
    $('#app').dataset.mode = mode;
  }
  const tabs = sideList();
  if (!tabs.includes(S.view)) S.view = (teacher && !S.as && tabs.includes(lsGet('espada-tview')) && lsGet('espada-tview')) || tabs[0];
  const view = S.view;
  const d = parseD(todayS());
  let badges;
  if (teacher) badges = tBadges();
  else {
    const overdue = openTasks().filter((x) => myTask(x) && x.due && x.due < nowS()).length;
    badges = { today: overdue, trials: trialsNoResult().length, tasks: overdue };
    if (isDirector() && DR.data) badges.dir = drAlerts().filter((a) => a.lvl === 'red').length;
  }

  // вкладки, которых нет в нижнем меню (у директора — «Задачи»), открываются из «Ещё»:
  // «Ещё» подсвечено, пока открыта такая вкладка, и несёт её счётчик
  const inMore = tabs.filter((v) => !tabList().includes(v));
  const moreN = inMore.reduce((s, v) => s + (badges[v] || 0), 0);
  // каркас: только активный пункт, счётчики и подписи
  $$('#app .nav-item, #app .tab').forEach((b) => {
    const v = b.dataset.v, bar = b.classList.contains('tab');
    b.classList.toggle('on', v === view || (bar && v === 'more' && inMore.includes(view)));
    const n = bar && v === 'more' ? moreN : badges[v];
    const badge = $('.badge', b);
    badge.textContent = n || '';
    badge.classList.toggle('hidden', !n);
  });
  $('#tbTitle').textContent = tabTitle(view);
  $('#tbSub').textContent = view === 'today' || view === 'tday' ? `${WDF[d.getDay()]}, ${d.getDate()} ${MONF[d.getMonth()]}` : me();
  $('.me-name').textContent = me();
  const canSwitch = !CFG.demo && !S.as && (profiles().length > 1 || !teacher);
  $('.side-foot').classList.toggle('can-switch', canSwitch);
  $('.side-foot').title = canSwitch ? (profiles().length > 1 ? 'Сменить профиль' : 'Профили') : '';
  $('.me-main').classList.toggle('hidden', teacher || !isMain());
  const fab = $('.fab');
  if (fab) {
    fab.classList.toggle('fab-off', view === 'more');
    fab.setAttribute('aria-label', view === 'students' ? 'Новый ученик' : view === 'tasks' ? 'Новая задача' : view === 'dir' ? 'Новый расход' : 'Новый пробный');
  }
  $('.app-body').className = 'app-body view-' + view;
  $('#busy').classList.toggle('spin', S.busy > 0);

  // содержимое экрана
  const main = $('#view');
  const scroll = window.scrollY;
  const cls = ['left', 'right', 'fade'].includes(anim) ? 'enter-' + anim : '';
  main.className = '';
  if (cls) { void main.offsetWidth; main.className = cls; }
  main.innerHTML = VIEWS[view]();
  labelCells(main);
  window.scrollTo(0, scroll);
  if (cls || anim === 'vt') flash($('.tb-text'), 'title-in');
  bindSearch();
  afterRender(anim);
  fitStats(main);
}
/** Длинные числа в плитках («34 000») на узком экране уменьшаются, а не обрезаются. */
function fitStats(root) {
  root.querySelectorAll('.stat b').forEach((b) => {
    b.style.fontSize = '';
    if (!b.clientWidth) return;
    let fs = parseFloat(getComputedStyle(b).fontSize), n = 0;
    while (b.scrollWidth > b.clientWidth + 1 && fs > 13 && n++ < 10) { fs -= 1.5; b.style.fontSize = fs + 'px'; }
  });
}
let fitTimer = 0;
window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => { const m = document.getElementById('view'); if (m) fitStats(m); }, 150); });
let busyTimer = 0;
function updBusy() {
  const b = $('#busy');
  if (b) b.classList.toggle('spin', S.busy > 0);
  clearTimeout(busyTimer);
  // тонкая полоса сверху — только если ждать дольше четверти секунды
  if (S.busy > 0) busyTimer = setTimeout(() => document.body.classList.add('loading'), 250);
  else document.body.classList.remove('loading');
}
function renderFatal(msg) {
  $('#app').innerHTML = `<div class="login"><div class="logo">${mark()}</div><h1>Не удалось загрузить</h1><p>${esc(msg)}</p>
    <button class="btn primary lg" data-act="reload">Попробовать снова</button>
    <p style="margin-top:18px"><button class="btn ghost" data-act="logout">Ввести другую ссылку</button></p></div>`;
}
function renderLogin() {
  $('#app').innerHTML = `<div class="login">
    <div class="logo">${mark()}</div>
    <h1>Эспада CRM</h1>
    <p>Откройте свою персональную ссылку — её присылает администратор. Или вставьте её сюда:</p>
    <input class="input" id="loginLink" placeholder="https://…#api=…&k=…" autocomplete="off" autocapitalize="off">
    <button class="btn primary lg" data-act="login">Войти</button>
    <p style="margin-top:26px"><button class="btn" data-act="demo">Посмотреть демо</button></p>
  </div>`;
}

/* ============================== Движение ============================== */

/** Разовая анимация: класс снимается, когда она закончится. */
function flash(el, cls = 'bump') {
  if (!el || reduced()) return;
  el.classList.remove(cls);
  void el.getBoundingClientRect();
  el.classList.add(cls);
  const done = (e) => { if (e.target !== el) return; el.classList.remove(cls); el.removeEventListener('animationend', done); };
  el.addEventListener('animationend', done);
}

/** Появление «лесенкой»: каждый следующий элемент чуть позже. */
function staggerIn(root, sel, max = 14) {
  if (!root || reduced()) return;
  $$(sel, root).slice(0, max).forEach((el, i) => {
    el.style.setProperty('--i', i);
    el.classList.add('rise');
    const done = (e) => { if (e.target !== el) return; el.classList.remove('rise'); el.removeEventListener('animationend', done); };
    el.addEventListener('animationend', done);
  });
}

/** Строка гаснет и чуть уезжает (только opacity и transform). Место за ней закрывают соседи — см. flipRender. */
function collapseOut(el, ms = 220) {
  if (!el || reduced()) return Promise.resolve();
  el.classList.add('leaving');
  return wait(ms);
}

/**
 * Перерисовка, после которой разделы и строки доезжают на новые места, а не прыгают (FLIP):
 * запоминаем, где что было, перерисовываем, сдвигаем обратно через transform и отпускаем.
 * Новая строка в уже видимом разделе проявляется. Анимируются только transform и opacity.
 */
const FLIP_ATTRS = ['data-id', 'data-row', 'data-key', 'data-name', 'data-trial'];
const FLIP_ALIAS = new Map(); // настоящий id → временный, пока перерисовка после ответа сервера
function flipKey(el) {
  if (el.classList.contains('section')) {
    const h = el.querySelector('.section-h h2');
    const k = el.id || (h ? h.textContent.trim() : '');
    return k ? 's:' + k : '';
  }
  const sec = el.closest('.section');
  const head = sec ? flipKey(sec) : '';
  for (const a of FLIP_ATTRS) {
    const x = el.hasAttribute(a) ? el : el.querySelector(`[${a}]`);
    if (x) { const v = x.getAttribute(a); return head + '|' + a + '=' + (FLIP_ALIAS.get(v) || v); }
  }
  return '';
}
function flipRender(fn) {
  const view = $('#view');
  if (!view || reduced()) { fn(); FLIP_ALIAS.clear(); return; }
  const before = new Map();
  $$('.section, .row', view).forEach((el) => {
    const k = flipKey(el);
    if (k && !before.has(k)) before.set(k, { top: el.getBoundingClientRect().top, pend: el.classList.contains('pending') });
  });
  fn();
  const flipped = FLIP_ALIAS.size > 0;
  if (!before.size) { FLIP_ALIAS.clear(); return; }
  const shift = new Map(); // на сколько уже едет раздел — строки внутри него едут вместе с ним
  const vh = window.innerHeight;
  $$('.section, .row', $('#view')).forEach((el) => {
    const k = flipKey(el);
    if (!k) return;
    const r = el.getBoundingClientRect();
    const isRow = el.classList.contains('row');
    const sec = isRow ? el.closest('.section') : null;
    if (!before.has(k)) {
      // новая строка в разделе, который уже был на экране, — проявляется на месте
      if (isRow && sec && before.has(flipKey(sec)) && r.top < vh && r.bottom > 0) {
        // до своей прозрачности: временная строка (.pending) полупрозрачная и не должна «вспыхнуть»
        el.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: getComputedStyle(el).opacity, transform: 'none' }], { duration: 220, easing: 'ease-out' });
      }
      return;
    }
    const was = before.get(k);
    // сервер подтвердил временную строку — она плавно становится обычной
    if (flipped && was.pend && isRow && !el.classList.contains('pending')) el.animate([{ opacity: 0.62 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    let dy = was.top - r.top;
    const off = Math.abs(dy) < 1 || (r.top > vh && r.top + dy > vh) || (r.bottom < 0 && r.bottom + dy < 0);
    if (!isRow) shift.set(el, off ? 0 : dy);
    else if (sec) dy -= shift.get(sec) || 0;
    if (off || Math.abs(dy) < 2) return;
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  });
  FLIP_ALIAS.clear();
}

/** Ползунок под активным пунктом. Переезжает с прошлого места, даже если меню нарисовано заново. */
const IND = {};
function placeIndicator(key, box, active, color) {
  if (!box || !active) return;
  const br = box.getBoundingClientRect(), ar = active.getBoundingClientRect();
  if (!ar.width || !br.width) return;
  let ind = box.querySelector(':scope > .ind');
  const created = !ind;
  if (!ind) {
    ind = document.createElement('span');
    ind.className = 'ind';
    ind.setAttribute('aria-hidden', 'true');
    box.prepend(ind);
  }
  const now = {
    x: ar.left - br.left - box.clientLeft + box.scrollLeft,
    y: ar.top - br.top - box.clientTop + box.scrollTop,
    w: ar.width, h: ar.height, c: color || '',
  };
  const put = (b) => {
    ind.style.transform = `translate(${b.x}px, ${b.y}px)`;
    ind.style.width = b.w + 'px';
    ind.style.height = b.h + 'px';
    if (b.c) ind.style.backgroundColor = b.c;
  };
  const prev = IND[key];
  // Постоянный ползунок сам плавно едет из текущего места; заново нарисованный ставим на прошлое место и ведём оттуда
  if (prev && created && !reduced()) {
    ind.style.transition = 'none';
    put(prev);
    void ind.getBoundingClientRect();
    ind.style.transition = '';
  }
  put(now);
  IND[key] = now;
  return !!(prev && (Math.abs(prev.x - now.x) > 1 || Math.abs(prev.y - now.y) > 1));
}
/** Поставить ползунки на место без анимации (шрифт догрузился, сменился размер экрана). */
function relayoutIndicators() {
  if (!S.d) return;
  Object.keys(IND).forEach((k) => delete IND[k]);
  const inds = $$('.ind');
  inds.forEach((i) => { i.style.transition = 'none'; });
  placeIndicator('tabbar', $('.tabbar'), $('.tab.on'));
  placeIndicator('side', $('.side-nav'), $('.nav-item.on'));
  placeIndicator('tasks-seg', $('.seg-btns'), $('.seg-btns .chip.on'));
  requestAnimationFrame(() => requestAnimationFrame(() => $$('.ind').forEach((i) => { i.style.transition = ''; })));
}

/** После каждой перерисовки: ползунки, появление, подпрыгивание изменившихся чисел, непрерывные волны. */
function afterRender(anim) {
  // линза нижнего меню на ходу чуть растягивается, как капля (motion.css, lens-stretch)
  if (placeIndicator('tabbar', $('.tabbar'), $('.tab.on'))) flash($('.tabbar > .ind'), 'stretch');
  placeIndicator('side', $('.side-nav'), $('.nav-item.on'));
  placeIndicator('tasks-seg', $('.seg-btns'), $('.seg-btns .chip.on'));
  const view = $('#view');
  if (anim === 'soft') staggerIn(view, '.section', 16);
  else if (anim && anim !== 'vt') staggerIn(view, '.hello, .toolbar, .section', 8);
  const nums = [];
  $$('.stat', view).forEach((el, i) => nums.push(['s' + i, $('b', el).textContent, el]));
  sideList().forEach((v) => {
    [['t', '.tab'], ['n', '.nav-item']].forEach(([p, sel]) => {
      const b = $(`${sel}[data-v="${v}"] .badge`);
      nums.push([p + v, b ? b.textContent : '', b]);
    });
  });
  nums.forEach(([k, val, el]) => {
    if (!anim && k in S.nums && S.nums[k] !== val && el) flash(el);
    S.nums[k] = val;
  });
  // волны продолжают движение с того же места, а не начинают заново после перерисовки
  const t = performance.now() / 1000;
  const hero = $('.hello');
  if (hero) hero.style.setProperty('--wave-t', `-${(t % 18).toFixed(2)}s`);
  const side = $('.sidebar');
  if (side) side.style.setProperty('--wave-t', `-${(t % 36).toFixed(2)}s`);
}

/** Пока данные грузятся в первый раз — силуэт интерфейса вместо пустого экрана. */
function renderSkeleton() {
  $('#app').innerHTML = `
    <aside class="sidebar"><div class="brand"><span class="mark">${mark()}</span><span>Эспада CRM</span></div>
      <div class="sk sk-nav"></div><div class="sk sk-nav"></div><div class="sk sk-nav"></div></aside>
    <div class="app-body" aria-busy="true">
      <header class="topbar"><div class="tb-logo">${LOGO}</div>
        <div style="flex:1;min-width:0"><div class="sk sk-h1"></div><div class="sk sk-sub"></div></div></header>
      <main><div class="sk sk-hero"></div>
        <div class="sk sk-sec"></div><div class="sk sk-list"></div>
        <div class="sk sk-sec"></div><div class="sk sk-list"></div></main>
    </div>`;
}

/** Вышла новая версия на сайте — предложить обновиться (телефон мог держать старую в памяти). */
let updateOffered = false, updateCheckedAt = 0;
async function checkUpdate() {
  if (updateOffered || !APP_VERSION || Date.now() - updateCheckedAt < 5 * 60000) return;
  updateCheckedAt = Date.now();
  try {
    const html = await (await fetch('index.html', { cache: 'no-store' })).text();
    const v = (html.match(/app\.js\?v=(\d+)/) || [])[1];
    if (v && v !== APP_VERSION) {
      updateOffered = true;
      toast('Вышла новая версия приложения', { action: 'Обновить', onAction: () => location.reload() });
    }
  } catch { /* нет сети — проверим позже */ }
}

/** Полоса загрузки сверху и кружок «потяните, чтобы обновить». */
function addChrome() {
  if (!$('#progress')) document.body.insertAdjacentHTML('beforeend', '<div id="progress" aria-hidden="true"></div>');
  if (!$('#ptr')) document.body.insertAdjacentHTML('beforeend', `<div id="ptr" aria-hidden="true"><span>${ic('refresh', 2.2)}</span></div>`);
}

/** Жесты на телефоне: тень у шапки, «потяните, чтобы обновить». */
function initGestures() {
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { document.body.classList.toggle('scrolled', window.scrollY > 4); ticking = false; });
  }, { passive: true });

  // Потянуть вниз вверху страницы — обновить данные
  const ptr = $('#ptr');
  const icon = ptr.firstElementChild;
  let pl = null;
  const show = (d) => {
    ptr.style.transform = `translateY(${d - 50}px)`;
    ptr.style.opacity = String(Math.min(1, d / 34));
    icon.style.transform = `rotate(${d * 3.2}deg)`;
    const ready = d >= 64;
    ptr.classList.toggle('ready', ready);
  };
  const hide = () => {
    ptr.classList.remove('drag', 'ready', 'spin');
    ptr.style.transform = '';
    ptr.style.opacity = '';
    icon.style.transform = '';
  };
  document.addEventListener('touchstart', (e) => {
    pl = null;
    if (!S.d || stack.length || isWide() || window.scrollY > 0 || e.touches.length > 1 || ptr.classList.contains('spin')) return;
    if (e.target.closest && e.target.closest('.chips.nowrap, input, textarea, select')) return;
    pl = { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0, on: false };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!pl) return;
    const y = e.touches[0].clientY, dy = y - pl.y, dx = e.touches[0].clientX - pl.x;
    if (!pl.on) {
      if (dy > 10 && dy > Math.abs(dx) * 1.4 && window.scrollY <= 0) { pl.on = true; pl.y += 10; ptr.classList.add('drag'); }
      else if (dy < -4 || Math.abs(dx) > 16) { pl = null; return; } else return;
    }
    pl.d = Math.min(120, Math.max(0, (y - pl.y) * 0.55));
    show(pl.d);
  }, { passive: true });
  const end = () => {
    if (!pl || !pl.on) { pl = null; return; }
    const go = pl.d >= 64;
    pl = null;
    ptr.classList.remove('drag');
    if (!go) { hide(); return; }
    ptr.classList.remove('ready');
    ptr.classList.add('spin');
    ptr.style.transform = 'translateY(16px)';
    ptr.style.opacity = '1';
    icon.style.transform = '';
    Promise.resolve(load()).finally(() => setTimeout(hide, 260));
  };
  document.addEventListener('touchend', end, { passive: true });
  document.addEventListener('touchcancel', end, { passive: true });
}

/* ============================== Экран «Сегодня» ============================== */

function viewToday() {
  const t = todayS(), now = nowS();
  const mine = openTasks().filter(myTask);
  const overdue = mine.filter((x) => x.due && x.due < now).sort(byDue);
  const todays = mine.filter((x) => x.due && x.due >= now && x.due.slice(0, 10) === t).sort(byDue);
  const trials = trialsToday();
  const yesterday = trialsYesterday();
  // вчерашние без итога уже в блоке «Пробные вчера» — там же и кнопки итога
  const noRes = trialsNoResult().filter((x) => !yesterday.some((y) => y.row === x.row));
  const pays = paymentsDue();
  const tLeft = trials.filter((x) => !x.reminded);

  const stat = (n, forms, to, warn) => `<button type="button" class="stat ${warn ? 'warn' : ''}" data-act="jump" data-to="${to}">
      <b>${n}</b><span>${plural(n, forms)}</span></button>`;
  const stats = `<div class="hello">
    ${stat(overdue.length, ['просрочено', 'просрочено', 'просрочено'], overdue.length ? 'sec-overdue' : 'sec-tasks', overdue.length)}
    ${stat(todays.length, ['задача', 'задачи', 'задач'], 'sec-tasks')}
    ${stat(tLeft.length, ['пробный', 'пробных', 'пробных'], 'sec-trials')}
    ${stat(pays.length, ['оплата', 'оплаты', 'оплат'], 'sec-pays')}
  </div>`;

  const sec = (id, title, count, body) =>
    `<section class="section" id="${id}"><div class="section-h"><h2>${title}</h2>${count != null ? `<span class="count">${count}</span>` : ''}</div>${body}</section>`;
  // Длинные списки показываем по 5 строк, остальное — по кнопке «Показать все»
  const LIMIT = 5;
  const list = (k, items, row) => {
    const all = S.expanded[k] || items.length <= LIMIT + 1;
    return `<div class="list" data-list="${k}">${(all ? items : items.slice(0, LIMIT)).map(row).join('')}${all ? ''
      : `<button type="button" class="more-btn" data-act="expand" data-k="${k}">Показать все · ${items.length}${ic('chev', 2.4)}</button>`}</div>`;
  };

  let left = '', right = '', pay = '';
  if (overdue.length) left += sec('sec-overdue', 'Просрочено', overdue.length, list('overdue', overdue, taskRow));
  left += sec('sec-tasks', 'Задачи на сегодня', todays.length || null,
    todays.length ? list('todays', todays, taskRow)
      : `<div class="list">${emptyState(overdue.length ? 'Остальное на сегодня сделано' : 'На сегодня задач нет')}</div>`);
  right += sec('sec-trials', 'Пробные сегодня', trials.length ? `${trials.length - tLeft.length}/${trials.length} напомнили` : null,
    trials.length ? list('trials', trials, (x) => trialRow(x)) : `<div class="list">${emptyState('Сегодня пробных нет', 'trial')}</div>`);
  if (yesterday.length) {
    const leftY = yesterday.filter((x) => !x.asked).length;
    right += sec('sec-yesterday', 'Пробные вчера', `${yesterday.length - leftY}/${yesterday.length} спросили`,
      list('yesterday', yesterday, (x) => yesterdayRow(x)));
  }
  if (noRes.length) right += sec('sec-nores', 'Заполните итог пробного', noRes.length, list('nores', noRes, noResRow));
  right += `<button type="button" class="link-btn ar-link" data-act="allTrials">${ic('trial', 2)}Все пробные и конверсия</button>`;
  if (isMain() || pays.length) {
    pay += sec('sec-pays', 'Напомнить об оплате', pays.length || null,
      pays.length ? list('pays', pays, payRow) : `<div class="list">${emptyState('Всем напомнили')}</div>`);
  }
  pay += freeSection(sec);
  return stats + `<div class="today-grid"><div class="g1">${left}</div><div class="g2">${right}</div><div class="g3">${pay}</div></div>`;
}

function taskRow(t, o = {}) {
  const ref = parseTrialRef(t.leadId);
  const tr = trialOfRef(ref);
  const phone = (tr && tr.phone) || (ref && ref.phone) || '';
  const late = t.due && t.due < nowS();
  const meta = [];
  if ((tr || t.leadName) && !o.inTrial) {
    meta.push(tr ? `<a data-act="arOpen" data-row="${tr.row}">${esc(t.leadName || trialLabel(tr))}</a>` : esc(t.leadName));
  }
  meta.push(`<span class="pill ${late ? 'red' : ''}">${ic('clock', 2)}${esc(dueLabel(t.due))}</span>`);
  if (t.owner && t.owner !== me()) meta.push(esc(t.owner));
  let acts = '';
  if (!t.done) {
    if (/Базу учеников/.test(t.title)) {
      acts = `<div class="actions"><button class="btn primary" data-act="enroll" data-trial="${tr ? tr.row : ''}" data-task="${esc(t.id)}">Добавить в Базу</button>${waBtn(phone)}${telBtn(phone)}</div>`;
    } else if (/назнач|новую дату/i.test(t.title) && tr) {
      acts = `<div class="actions"><button class="btn primary" data-act="rebookTrial" data-row="${tr.row}">Записать</button>${waBtn(phone)}${telBtn(phone)}</div>`;
    } else if (phone) {
      acts = `<div class="actions">${waBtn(phone)}${telBtn(phone)}</div>`;
    }
  }
  return `<div class="row ${t.done ? 'done' : ''} ${isTmp(t.id) ? 'pending' : ''}">
    <button class="check ${t.done ? 'on' : ''}" data-act="taskDone" data-id="${esc(t.id)}" aria-label="Готово">${ic('check', 3)}</button>
    <div class="main tap" data-act="task" data-id="${esc(t.id)}">
      <div class="title">${esc(t.title)}</div>
      <div class="meta">${meta.join(' · ')}</div>
      ${acts}
    </div></div>`;
}
function trialRow(x) {
  const key = trialKey(x);
  return `<div class="row has-menu ${x.reminded ? 'done' : ''} ${isTmp(x.row) ? 'pending' : ''}">
    <button class="row-menu" data-act="trialMenu" data-row="${x.row}" aria-label="Ещё">${ic('more', 2.4)}</button>
    <div class="time-col">${esc(x.time)}</div>
    <div class="main">
      <div class="title"><span class="t-inline">${esc(x.time)}</span><a data-act="arOpen" data-row="${x.row}">${x.name ? esc(x.name) : NONAME}</a>
        ${x.grade ? `<span class="pill">${esc(gr(x.grade))}</span>` : ''}</div>
      <div class="meta">${[x.teacher, x.format, prettyPhone(x.phone)].filter(Boolean).map(esc).join(' · ')}</div>
      <div class="actions">
        ${x.reminded
          ? `<span class="pill green">${ic('check', 3)} напомнили</span><button class="btn ghost" data-act="undismiss" data-key="${esc(key)}">Отменить</button>`
          : `${waBtn(x.phone, tpl('напоминание о пробном', trialVars(x)), 'Напомнить')}${telBtn(x.phone)}
             <button class="btn ok" data-act="dismiss" data-key="${esc(key)}" data-title="${esc('Напомнили о пробном: ' + (x.name || prettyPhone(x.phone)))}" >${ic('check', 2.6)}Напомнили</button>`}
      </div>
    </div></div>`;
}
function yesterdayRow(x) {
  const key = 'aft|' + trialKey(x);
  const ask = x.asked
    ? `<span class="pill green">${ic('check', 3)} спросили</span><button class="btn ghost" data-act="undismiss" data-key="${esc(key)}">Отменить</button>`
    : `${waBtn(x.phone, tpl('после пробного', trialVars(x)), 'Спросить')}${telBtn(x.phone)}
       <button class="btn ok" data-act="dismiss" data-key="${esc(key)}" data-title="${esc('Спросили после пробного: ' + (x.name || prettyPhone(x.phone)))}" >${ic('check', 2.6)}Спросили</button>`;
  // Итога ещё нет — кнопки итога прямо здесь, чтобы ребёнок не висел ещё и в «Заполните итог»
  const acts = x.result ? `<div class="actions">${ask}</div>`
    : `<div class="acts"><div class="actions">${ask}</div><div class="actions">${resultBtns(x)}</div></div>`;
  return `<div class="row has-menu ${x.result ? '' : 'stack'} ${x.asked && x.result ? 'done' : ''}">
    <button class="row-menu" data-act="trialMenu" data-row="${x.row}" aria-label="Ещё">${ic('more', 2.4)}</button>
    <div class="time-col">${esc(x.time)}</div>
    <div class="main">
      <div class="title"><span class="t-inline">${esc(x.time)}</span><a data-act="arOpen" data-row="${x.row}">${x.name ? esc(x.name) : NONAME}</a>
        ${x.grade ? `<span class="pill">${esc(gr(x.grade))}</span>` : ''}
        ${x.result ? `<span class="pill ${RES_CLS[x.result] || ''}">${esc(x.result)}</span>` : ''}</div>
      <div class="meta">${[x.teacher, x.format, prettyPhone(x.phone)].filter(Boolean).map(esc).join(' · ')}</div>
      ${acts}
    </div></div>`;
}
function noResRow(x) {
  return `<div class="row stack has-menu">
    <button class="row-menu" data-act="trialMenu" data-row="${x.row}" aria-label="Ещё">${ic('more', 2.4)}</button>
    <div class="main">
      <div class="title"><a data-act="arOpen" data-row="${x.row}">${x.name ? esc(x.name) : NONAME}</a> ${x.grade ? `<span class="pill">${esc(gr(x.grade))}</span>` : ''}</div>
      <div class="meta">${esc(dayLabel(x.date))}, ${esc(x.time)} · ${esc(x.teacher)}${x.phone ? ' · ' + esc(prettyPhone(x.phone)) : ''}</div>
      <div class="acts">
        ${waUrl(x.phone) ? `<div class="actions">${waBtn(x.phone, '', 'Написать')}${telBtn(x.phone)}</div>` : ''}
        <div class="actions">${resultBtns(x)}</div>
      </div>
    </div></div>`;
}
function resultBtns(x) {
  return RESULTS.map((r) => `<button class="btn ${r === 'Записался' ? 'ok' : r === 'Отказ' ? 'danger' : ''}" data-act="trialRes"
    data-row="${x.row}" data-phone="${esc(x.phone)}" data-v="${esc(r)}">${esc(r)}</button>`).join('');
}
function payRow(p) {
  const debt = p.status === 'Долг';
  const text = debt ? tpl('долг', { 'имя': p.name, 'долг': p.debt }) : tpl('продление', { 'имя': p.name, 'дата': ruDate(p.nextDate) });
  return `<div class="row">
    <div class="main">
      <div class="title"><a data-act="stOpen" data-teacher="${esc(p.teacher)}" data-name="${esc(p.name)}">${esc(p.name)}</a> <span class="pill ${debt ? 'red' : 'amber'}">${esc(p.status)}${debt && p.debt ? ' ' + esc(moneyTxt(p.debt)) : ''}</span></div>
      <div class="meta">${[p.teacher, p.nextDate ? 'оплата ' + ruDate(p.nextDate) : '', prettyPhone(p.phone)].filter(Boolean).map(esc).join(' · ')}</div>
      <div class="acts"><div class="actions">
        ${p.phone ? waBtn(p.phone, text, 'Напомнить') + telBtn(p.phone) : '<span class="pill">нет телефона в базе</span>'}
      </div>
      <div class="actions">
        <button class="btn ok" data-act="dismiss" data-key="${esc(p.key)}" data-title="${esc('Напомнили об оплате: ' + p.name + ' (' + p.teacher + ')')}">${ic('check', 2.6)}Напомнили</button>
        <button class="btn primary" data-act="pay" data-key="${esc(p.key)}">Оплатил</button>
      </div></div>
    </div></div>`;
}
function waBtn(phone, text, label = 'WhatsApp') {
  const u = waUrl(phone, text);
  return u ? `<a class="btn wa" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(label)} в WhatsApp">${ic('wa', 2)}<span class="wa-l">${esc(label)}</span></a>` : '';
}
function telBtn(phone) {
  const u = telUrl(phone);
  return u ? `<a class="btn" href="${esc(u)}" aria-label="Позвонить">${ic('phone', 2)}</a>` : '';
}
/** Число в плитке, пока данные не пришли: силуэт, а не «0». */
const SK_NUM = '<span class="sk sk-num" aria-hidden="true"></span>';
const emptyState = (text, icon = 'check') => `<div class="empty"><span class="empty-ic">${ic(icon, 2.2)}</span><span>${esc(text)}</span></div>`;
/**
 * Пока список грузится — силуэт трёх строк вместо крутилки. Текст слышит экранный диктор;
 * o.text — показать его и глазами (долгая загрузка, где важно объяснить, почему ждём).
 */
const loadingState = (text, o = {}) => `<div class="sk-rows" role="status" aria-busy="true">${
  '<div class="sk-row" aria-hidden="true"><span class="sk sk-line"></span><span class="sk sk-line sm"></span></div>'.repeat(3)
}<span class="${o.text ? 'sk-note' : 'sr-only'}">${esc(text)}</span></div>`;

function bindSearch() {
  const sq = $('#sq');
  if (sq) sq.oninput = () => { SM.q = sq.value; redrawStudents(); };
  const tsq = $('#tsq');
  if (tsq) tsq.oninput = () => { TS.q = tsq.value; const w = $('#tsWrap'); if (w) w.innerHTML = tStudList(); };
  const aq = $('#aq');
  if (aq) aq.oninput = () => { AR.q = aq.value; AR.shown = 60; redrawArchive(); };
}

/* ============================== Задачи ============================== */

function viewTasks() {
  const t = todayS(), tm = addDays(t, 1), now = nowS();
  const list = openTasks().filter((x) => S.allTasks || myTask(x));
  const groups = [
    ['Просрочено', list.filter((x) => x.due && x.due < now)],
    ['Сегодня', list.filter((x) => x.due && x.due >= now && x.due.slice(0, 10) === t)],
    ['Завтра', list.filter((x) => x.due && x.due.slice(0, 10) === tm)],
    ['Позже', list.filter((x) => x.due && x.due.slice(0, 10) > tm)],
    ['Без срока', list.filter((x) => !x.due)],
  ];
  const done = S.d.tasks.filter((x) => x.done && !x.key && !isJunk(x) && (S.allTasks || myTask(x)))
    .sort((a, b) => (a.doneAt < b.doneAt ? 1 : -1)).slice(0, 15);
  return `<div class="toolbar">
      <div class="seg seg-btns" style="flex:1">
        <button type="button" class="chip ${!S.allTasks ? 'on' : ''}" data-act="allTasks" data-v="0"><span>Мои</span></button>
        <button type="button" class="chip ${S.allTasks ? 'on' : ''}" data-act="allTasks" data-v="1"><span>Все</span></button>
      </div>
      <button class="toggle" data-act="addTask">+ Задача</button>
    </div>
    ${groups.filter((g) => g[1].length).map(([title, items]) => `<section class="section">
      <div class="section-h"><h2>${title}</h2><span class="count">${items.length}</span></div>
      <div class="list">${items.sort(byDue).map(taskRow).join('')}</div></section>`).join('')
      || `<section class="section"><div class="list">${emptyState('Открытых задач нет')}</div></section>`}
    ${done.length ? `<section class="section"><div class="section-h"><h2>Недавно выполнены</h2></div>
      <div class="list">${done.map(taskRow).join('')}</div></section>` : ''}`;
}

/* ============================== Ещё ============================== */

/** Преподаватели: личный кабинет и бот в Telegram. Можно открыть кабинет любого или отправить приглашение. */
function teacherBotSection(d) {
  const list = d.teacherBot || [];
  if (!list.length) return '';
  const seen = list.filter((t) => t.seen).length;
  return `<section class="section"><div class="section-h"><h2>Преподаватели</h2><span class="count">в кабинете ${seen} из ${list.length}</span></div>
    <div class="list">${list.map((t) => `<div class="row tb-row">
      <div class="tb-name"><div class="title">${esc(t.name)}</div>
        <div class="meta">${t.seen ? `вход: ${esc(dayLabel(t.seen))}` : 'входа ещё не было'}${t.linked ? ' · <span class="pill green">Telegram</span>' : ''}</div></div>
      <button class="btn" data-act="openCab" data-name="${esc(t.name)}">Открыть</button>
      <button class="btn" data-act="teacherLink" data-name="${esc(t.name)}" aria-label="Пригласить ${esc(t.name)}">${ic('send', 2)}<span class="tb-inv">Пригласить</span></button>
    </div>`).join('')}</div>
    <p class="hint">«Открыть» — кабинет глазами преподавателя: там он ведёт своих учеников в «Базе» (оплаты, статусы, заморозки), меняет статусы часов в расписании, ставит итоги пробных и видит свою зарплату. «Пригласить» — отправить личную ссылку на кабинет и бота. О новых учениках, сменах статуса и оплатах вам приходит сообщение в Telegram.</p></section>`;
}

/** Профили на этом устройстве. Преподавателю показываем, только если профилей уже несколько. */
function profilesSection(d) {
  if (CFG.demo || d.preview) return '';
  const l = profiles();
  const teacher = isTeacher();
  const canAdd = !teacher;
  if (l.length < 2 && !canAdd) return '';
  const rows = l.map((p) => {
    const cur = p.key === CFG.key;
    return `<button ${cur ? 'class="cur" aria-current="true"' : `data-act="profSwitch" data-key="${esc(p.key)}"`}>${ic(p.role === 'teacher' ? 'trial' : 'user')}
      <span>${esc(profName(p))}</span><small>${esc(profRole(p))}${cur ? ' · сейчас' : ''}</small>${cur ? `<span class="cur-mark">${ic('check', 2.6)}</span>` : ''}</button>`;
  }).join('');
  return `<section class="section"><div class="section-h"><h2>Профили</h2>${l.length > 1 ? `<span class="count">${l.length}</span>` : ''}</div>
    <div class="menu prof-menu">${l.length > 1 ? rows : ''}
      ${canAdd ? `<button data-act="profAddTeacher">${ic('plus')}<span>Добавить профиль преподавателя</span></button>
        <button data-act="profAddLink">${ic('plus')}<span>Добавить по ссылке</span></button>` : ''}
    </div>
    <p class="hint">${l.length > 1 ? 'Переключение — без повторного входа. Профили хранятся только на этом устройстве; «Выйти» убирает текущий.'
      : 'Если вы ещё и преподаватель или ведёте другой вход, добавьте профиль и переключайтесь здесь без повторного входа.'}</p></section>`;
}

function viewMore() {
  const d = S.d;
  const tg = d.telegram || {};
  // вкладки, которые не поместились в нижнее меню (у директора — «Задачи»); на компьютере они в боковом меню
  const extra = sideList().filter((v) => v !== 'more' && !tabList().includes(v));
  const mine = openTasks().filter(myTask);
  const late = mine.filter((x) => x.due && x.due < nowS()).length;
  const extraMeta = { tasks: `<small>открытых: ${mine.length}</small>${late ? `<span class="badge" aria-label="Просрочено: ${late}">${late}</span>` : ''}` };

  return `<div class="more-grid"><div>
  ${extra.length ? `<section class="section more-tabs"><div class="menu">${extra.map((v) => `
    <button data-act="tab" data-v="${v}">${ic(tabIcon(v))}<span>${tabTitle(v)}</span>${extraMeta[v] || ''}</button>`).join('')}
  </div></section>` : ''}
  <section class="section"><div class="list">
    <div class="row"><div class="check on" style="background:var(--accent);border-color:var(--accent)">${ic('user', 2)}</div>
      <div class="main"><div class="title">${esc(d.me)}</div><div class="meta">${isMain() ? 'Главный менеджер: общие напоминания приходят вам' : isAdmin() ? 'Администратор' : 'Менеджер'}</div></div></div>
  </div></section>
  ${myPaySection()}
  ${profilesSection(d)}

  <section class="section"><div class="section-h"><h2>Telegram-напоминания</h2></div><div class="list"><div class="row"><div class="main">
    ${tg.linked
      ? `<div class="title">${ic('check', 2.6).replace('<svg', '<svg style="display:inline;width:16px;height:16px;color:var(--green);vertical-align:-2px"')} Подключено</div>
         <div class="meta">Бот присылает задачи в момент срока и план на день в ${esc(d.settings['Утренний план в (час)'] || '9')}:00. Команда /today — план прямо сейчас.</div>`
      : tg.link
        ? `<div class="title">Не подключено</div><div class="meta">Нажмите кнопку, в Telegram нажмите «Старт». Бот ответит в течение 5 минут.</div>
           <div class="actions"><a class="btn primary" href="${esc(tg.link)}" target="_blank" rel="noopener">${ic('send', 2)}Подключить Telegram</a></div>`
        : '<div class="title">Бот ещё не настроен</div><div class="meta">Администратору: добавьте TG_TOKEN и запустите setup() — см. README.</div>'}
  </div></div></div></section>
  ${teacherBotSection(d)}

  </div><div>
  <section class="section"><div class="section-h"><h2>Оформление</h2></div>
    <div class="seg">${Object.entries(SKINS).map(([k, label]) => `<label class="chip"><input type="radio" name="skin" value="${k}"
      ${(lsGet('espada-skin') || 'brand') === k ? 'checked' : ''} data-skin-pick><span>${label}</span></label>`).join('')}</div>
    <p class="hint">Выбор сохраняется на этом устройстве.</p>
    <p class="hint kbd-hint">Клавиши: <kbd>N</kbd> новый пробный, <kbd>E</kbd> новый ученик, <kbd>P</kbd> оплата, <kbd>/</kbd> или <kbd>Ctrl K</kbd> поиск везде, <kbd>Esc</kbd> закрыть окно.</p>
    ${APP_VERSION ? `<p class="hint">Версия приложения: ${esc(APP_VERSION)}</p>` : ''}
    <p class="hint skin-credit">Шрифт Gros Ventre — Dimitri Antonov, Blue Curve Designstudio (CC BY 4.0). Буквы Ү Ө Ң — из Montserrat (SIL OFL 1.1).</p></section>

  <section class="section"><div class="section-h"><h2>Таблицы</h2></div><div class="menu">
    <button data-act="open" data-url="${esc(d.links ? d.links.base : '')}">${ic('table')}<span>База учеников</span></button>
    <button data-act="open" data-url="${esc(d.links ? d.links.sched : '')}">${ic('table')}<span>Расписание, пробные и CRM-листы</span></button>
  </div>
  <p class="hint">Шаблоны сообщений WhatsApp и время напоминаний меняются на листе «CRM Настройки» в таблице «Расписание».</p></section>

  <section class="section"><div class="menu">
    ${speedButton()}
    <button data-act="refresh">${ic('refresh')}<span>Обновить данные</span><small>${S.loadedAt ? 'обновлено ' + ago(dtStr(bkAt(S.loadedAt))) + (ago(dtStr(bkAt(S.loadedAt))) === 'только что' ? '' : ' назад') : ''}</small></button>
    ${CFG.demo ? `<button data-act="demoReset">${ic('refresh')}<span>Сбросить демо-данные</span></button>` : ''}
    <button data-act="logout" style="color:var(--red)">${ic('x')}<span>${CFG.demo ? 'Выйти из демо' : 'Выйти'}</span></button>
  </div></section></div></div>`;
}

/* ---------- Моя зарплата (администратор на окладе, CONFIG.ADMINS) ---------- */
const isAdmin = () => !!(S.d && (S.d.admins || []).includes(S.d.me)) && !isTeacher();
const MY = { data: null, at: 0, loading: false, err: '' };
const myKey = () => cacheKey() + '-mypay';
async function myPayLoad(force) {
  if (MY.loading || !isAdmin() || (!force && MY.at && Date.now() - MY.at < 60000)) return;
  MY.loading = true; MY.err = '';
  let r = null;
  try {
    r = await call('myPay', {});
    MY.data = r.adm; MY.at = Date.now();
    lsSet(myKey(), JSON.stringify(MY.data));
  } catch (e) { MY.err = e.message; MY.at = Date.now(); } finally { MY.loading = false; }
  if (S.view === 'more') render();
  staleAgain('mypay', r, () => myPayLoad(true));
}
function myPaySection() {
  if (!isAdmin()) return '';
  if (!MY.data) { try { MY.data = JSON.parse(lsGet(myKey()) || 'null'); } catch { /* кеш повреждён */ } }
  setTimeout(() => myPayLoad(), 0);
  const head = '<div class="section-h"><h2>Моя зарплата</h2></div>';
  if (!MY.data) {
    return `<section class="section">${head}<div class="list"><div class="row"><div class="main">
      <div class="title">${MY.err ? 'Не получилось посчитать' : 'Считаю…'}</div><div class="meta">${esc(MY.err || 'Оклад и бонус за записи')}</div></div></div></div></section>`;
  }
  const a = MY.data;
  const ps = admPeriods(a).reverse();
  const cur = ps[0];
  const card = cur ? `<div class="my-pay">
      <div class="my-pay-h">${cur.open ? 'Начислено пока' : 'К выплате'} · ${esc(admRange(cur))} · выплата ${esc(admPayTxt(cur))}</div>
      <b class="my-pay-sum">${som(cur.total)}</b>
      <div class="my-pay-m">оклад ${money(cur.base)} + ${esc(admSalesTxt(cur))}${cur.bonus ? ' = ' + money(cur.bonus) : ''}</div>
    </div>` : '';
  return `<section class="section">${head}${card}
    <div class="list">${ps.slice(cur && cur.open ? 1 : 0, 7).map((x) => admRow(x, false)).join('') || ''}</div>
    <p class="hint">${som(a.salary)} в месяц: половина 15-го (за 1–14 число) и половина 1-го (за 15-е – конец месяца). Сверху ${a.pct}% от абонемента каждого, кого вы записали на пробный («Кто записал» — вы) и кто оплатил первый абонемент.</p></section>`;
}

/* ---------- Скорость сервера ---------- */
const SPEED_NAMES = {
  bootstrap: 'Обновление', tBootstrap: 'Обновление кабинета', grids: 'Часы для записи', slots: 'Часы на день', bookTrial: 'Запись на пробный',
  editTrial: 'Изменение пробного', setTrialResult: 'Итог пробного', deleteTrial: 'Удаление пробного', enroll: 'Ученик в Базу',
  recordPayment: 'Оплата', undoPayment: 'Отмена оплаты', saveTask: 'Задача', setTaskDone: 'Задача выполнена', dismiss: 'Скрыть напоминание',
  students: 'Список учеников', tCard: 'Карточка ученика', studentInfo: 'Данные ученика', checkPhone: 'Проверка телефона',
  tResult: 'Итог пробного', tStudent: 'Ученик', tPay: 'Оплата', tFreeze: 'Заморозка', tSlot: 'Часы', tCorr: 'Корректировка ЗП',
  tMsg: 'Сообщение', tNote: 'Отзыв', dir: 'Панель директора', dirExpense: 'Расход', dirRecurring: 'Постоянный расход',
  dirGoal: 'Цели', dirPaid: 'Выплата ЗП', dirZpAdd: 'Выплата ЗП', trialArchive: 'Архив пробных', myPay: 'Моя зарплата',
  dirAdmPaid: 'Выплата ЗП администрации',
};
const fmtSec = (ms) => (ms / 1000).toFixed(1).replace('.', ',') + ' с';
const median = (a) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const speedWhen = (t) => { const d = bkAt(t); return `${p2(d.getDate())}.${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
function speedButton() {
  const l = speedLog().filter((e) => e.ok);
  const note = l.length ? 'обычно ' + fmtSec(median(l.slice(-20).map((e) => e.rt))) : 'пока нет замеров';
  return `<button data-act="speed">${ic('chart')}<span>Скорость сервера</span><small>${note}</small></button>`;
}
function openSpeed() {
  openSheet(() => {
    const l = speedLog().slice().reverse();
    const gs = l.filter((e) => e.ok && e.ms != null && !e.cf), cf = l.filter((e) => e.ok && e.cf);
    return sheetHead('Скорость сервера') + (l.length ? `
      <p class="hint" style="margin-top:0">Последние ${l.length} ${plural(l.length, ['запрос', 'запроса', 'запросов'])} с этого устройства.
        ${cf.length ? `Чтение через Cloudflare — обычно <b>${fmtSec(median(cf.map((e) => e.rt)))}</b>. ` : ''}
        ${gs.length ? `Через Google Apps Script — обычно <b>${fmtSec(median(gs.map((e) => e.rt)))}</b>, из них сервер работает ${fmtSec(median(gs.map((e) => e.ms)))}, остальное — дорога до Google и обратно.` : ''}</p>
      <div class="list">${l.map((e) => `<div class="row"><div class="main">
        <div class="title">${esc(SPEED_NAMES[e.a] || e.a)}${e.ok ? '' : ' · ошибка'}${e.cf ? ' <span class="pill green">Cloudflare</span>' : ''}</div>
        <div class="meta">${speedWhen(e.at)} · сервер ${e.ms != null ? fmtSec(e.ms) : '—'}${e.lock > 300 ? ' · ждал очереди ' + fmtSec(e.lock) : ''}${e.open > 0 ? ' · открытие таблиц ' + fmtSec(e.open) : ''}</div>
      </div><b style="white-space:nowrap">${fmtSec(e.rt)}</b></div>`).join('')}</div>`
      : '<p class="hint">Замеров пока нет — они появятся после первых действий в приложении.</p>');
  });
}

/* ============================== Листы (модальные окна) ============================== */

const stack = [];
/**
 * Телефон: пока открыта шторка, экран под ней уходит назад «карточкой», как в iOS (стили — motion.css).
 * Вызывается при каждом изменении стопки окон. У #app на это время появляется transform, поэтому меню и «+»
 * встают в те же точки, но относительно #app. Точку берём по центру: нажатая «+» уменьшена, центр от этого не сдвигается.
 */
const phoneMQ = matchMedia('(max-width: 759px)');
let stageTimer = 0;
function stageSheets() {
  const b = document.body, app = $('#app');
  if (stack.length && phoneMQ.matches && !reduced()) {
    clearTimeout(stageTimer);
    if (!b.classList.contains('sheet-stage')) {
      const sy = window.scrollY;
      const top = (el) => { const r = el.getBoundingClientRect(); return sy + r.top + r.height / 2 - el.offsetHeight / 2 + 'px'; };
      const tb = $('.tabbar', app), fab = $('.fab', app);
      app.style.setProperty('--stage-sy', sy + 'px');
      if (tb) app.style.setProperty('--stage-tb', top(tb));
      if (fab) app.style.setProperty('--stage-fab', top(fab));
      b.classList.add('sheet-stage');
      void app.offsetWidth; // сначала карточка в масштабе 1, потом уезжает — иначе перехода не будет
    }
    b.classList.add('sheet-recede');
  } else if (b.classList.contains('sheet-recede')) {
    b.classList.remove('sheet-recede');
    clearTimeout(stageTimer);
    stageTimer = setTimeout(() => b.classList.remove('sheet-stage'), reduced() || !phoneMQ.matches ? 0 : 380);
  }
}
/**
 * Окна и системная «Назад» (кнопка Android, жест iOS): пока открыто окно, в истории лежит одна запись-сторож,
 * и «Назад» закрывает верхнее окно, а не уходит со страницы. Синхронизация отложена на такт:
 * «закрыть одно и сразу открыть другое» не трогает историю.
 * Фокус: фон (#app и нижние окна) на это время inert — Tab и экранный диктор остаются в окне.
 */
let histSkip = false, histTimer = 0;
const histOurs = () => !!(history.state && history.state.espadaSheet);
if (histOurs()) history.replaceState(null, ''); // перезагрузка с открытым окном: сторож от прошлой страницы не нужен
function syncSheets() {
  const top = stack[stack.length - 1];
  $('#app').inert = !!top;
  [...$('#sheets').children].forEach((w) => { w.inert = !!top && w !== top.wrap; });
  clearTimeout(histTimer);
  histTimer = setTimeout(() => {
    if (stack.length && !histOurs()) history.pushState({ espadaSheet: 1 }, '');
    else if (!stack.length && histOurs()) { histSkip = true; history.back(); }
  }, 0);
}
window.addEventListener('popstate', () => {
  if (histSkip) { histSkip = false; return; }
  if (stack.length) stack[stack.length - 1].close();
});
/** После любого изменения стопки окон: отъезд экрана, история, фокус. */
function sheetsChanged() { stageSheets(); syncSheets(); }
/** Фокус вернуть туда, откуда окно открыли (если та кнопка ещё на экране и других окон нет). */
function restoreFocus(sh) {
  if (stack.length) { stack[stack.length - 1].panel.focus({ preventScroll: true }); return; } // под ним ещё окно — фокус в него
  if (sh.opener && document.contains(sh.opener)) sh.opener.focus({ preventScroll: true });
}
let sheetSeq = 0;
function openSheet(build, opts = {}) {
  const uid = ++sheetSeq;
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap' + (opts.small ? ' small' : '');
  wrap.innerHTML = '<div class="sheet-backdrop"></div><div class="sheet" role="dialog" aria-modal="true"></div>';
  const panel = $('.sheet', wrap);
  const sh = {
    wrap, panel, live: !!opts.live, data: opts.data || {}, opener: document.activeElement,
    close: () => closeSheet(sh),
    render() {
      panel.innerHTML = '<div class="grabber"></div>' + build(sh);
      const h = $('.sheet-h h3', panel); // имя окна для экранного диктора — его заголовок
      // у карточки ученика и пробного заголовок пустой, имя — крупно в шапке: тогда окно называется по нему
      const nm = h && !h.textContent.trim() && $('.lead-head .nm', panel);
      if (nm) { nm.id = 'sh-t-' + uid; panel.setAttribute('aria-labelledby', nm.id); } else if (h) { h.id = 'sh-t-' + uid; panel.setAttribute('aria-labelledby', h.id); }
      if (opts.after) opts.after(sh);
    },
    onClose: opts.onClose,
  };
  $('.sheet-backdrop', wrap).onclick = sh.close;
  $('#sheets').appendChild(wrap);
  stack.push(sh);
  sh.render();
  panel.addEventListener('scroll', () => panel.classList.toggle('scrolled', panel.scrollTop > 4), { passive: true });
  dragToClose(sh);
  document.body.style.overflow = 'hidden';
  sheetsChanged();
  // фокус — в окно (не в первое поле: на телефоне это открыло бы клавиатуру); имя окна — его заголовок
  panel.tabIndex = -1;
  panel.focus({ preventScroll: true });
  return sh;
}
function closeSheet(sh) {
  const i = stack.indexOf(sh);
  if (i < 0) {
    // окно уже уехало, пока сохранялось в фоне, — теперь убираем его совсем
    if (sh.bg) { sh.bg.hide(); sh.bg = null; sh.wrap.remove(); if (sh.onClose) sh.onClose(); }
    return;
  }
  stack.splice(i, 1);
  const ms = sh.closeMs || 220;
  sh.panel.style.animation = '';
  sh.wrap.style.setProperty('--close-ms', ms + 'ms');
  sh.wrap.classList.add('closing');
  sh.panel.classList.add('closing');
  setTimeout(() => sh.wrap.remove(), reduced() ? 0 : ms + 40);
  if (!stack.length) document.body.style.overflow = '';
  sheetsChanged();
  restoreFocus(sh);
  if (sh.onClose) sh.onClose();
}
/**
 * Сохранение в фоне: окно уезжает сразу, внизу «Сохраняю…», работать можно дальше.
 * Успех — обработчик сам вызывает sh.close(). Ошибка — bgBack(sh) возвращает окно со всем введённым.
 */
function bgSave(sh, msg) {
  const i = stack.indexOf(sh);
  if (i < 0) return;
  stack.splice(i, 1);
  sh.bg = toast(msg || 'Сохраняю…', { pending: true });
  sh.panel.style.animation = '';
  sh.wrap.classList.add('closing');
  sh.panel.classList.add('closing');
  setTimeout(() => { if (sh.bg) sh.wrap.style.display = 'none'; }, reduced() ? 0 : 260);
  if (!stack.length) document.body.style.overflow = '';
  sheetsChanged();
  restoreFocus(sh);
}
function bgBack(sh) {
  if (!sh || !sh.bg) return;
  sh.bg.hide(); sh.bg = null;
  sh.wrap.style.display = '';
  sh.wrap.classList.remove('closing');
  sh.panel.classList.remove('closing');
  $('#sheets').appendChild(sh.wrap); // поверх остальных, с анимацией появления
  stack.push(sh);
  document.body.style.overflow = 'hidden';
  sheetsChanged();
  sh.panel.focus({ preventScroll: true });
}

/** Нижнее окно можно смахнуть вниз пальцем, как в iOS. */
function dragToClose(sh) {
  const p = sh.panel, bd = $('.sheet-backdrop', sh.wrap);
  let d = null;
  p.addEventListener('touchstart', (e) => {
    d = null;
    if (isWide() || e.touches.length > 1 || p.scrollTop > 0) return;
    if (e.target.closest('input, textarea, select, .chips.nowrap, .slots')) return;
    d = { x: e.touches[0].clientX, y: e.touches[0].clientY, dy: 0, on: false, t: Date.now(), v: 0 };
  }, { passive: true });
  p.addEventListener('touchmove', (e) => {
    if (!d) return;
    const y = e.touches[0].clientY, dy = y - d.y, dx = e.touches[0].clientX - d.x;
    if (!d.on) {
      if (dy > 8 && dy > Math.abs(dx) * 1.2 && p.scrollTop <= 0) {
        d.on = true;
        d.y += 8;
        p.style.animation = 'none';
        p.style.transition = 'none';
        bd.style.transition = 'none';
      } else if (dy < -4 || Math.abs(dx) > 12) { d = null; return; } else return;
    }
    e.preventDefault();
    const now = Date.now(), ndy = Math.max(0, y - d.y);
    // скорость пальца в последний момент (px/мс), сглаженная, — от неё зависит, как быстро шторка уйдёт
    if (now > d.t) d.v = d.v * 0.3 + ((ndy - d.dy) / (now - d.t)) * 0.7;
    d.t = now;
    d.dy = ndy;
    p.style.transform = `translateY(${d.dy}px)`;
    bd.style.opacity = String(Math.max(0, 1 - d.dy / (p.offsetHeight || 1)));
  }, { passive: false });
  const end = () => {
    if (!d || !d.on) { d = null; return; }
    const v = Date.now() - d.t > 80 ? 0 : d.v; // палец остановился перед тем, как отпустить
    const shut = d.dy > Math.min(140, p.offsetHeight * 0.3) || (v > 0.5 && d.dy > 30);
    p.style.transition = '';
    bd.style.transition = '';
    if (shut) {
      // смахнули быстро — уходит быстро, медленно — спокойнее (150–300 мс на оставшийся путь)
      const left = Math.max(0, p.offsetHeight - d.dy);
      sh.closeMs = Math.round(Math.min(300, Math.max(150, left / Math.max(v, 1.2))));
      bd.style.opacity = '';
      sh.close();
    } else {
      // не дотянули — шторка на пружине возвращается на место
      p.classList.add('snap');
      p.style.transform = '';
      bd.style.opacity = '';
      setTimeout(() => p.classList.remove('snap'), 380);
    }
    d = null;
  };
  p.addEventListener('touchend', end, { passive: true });
  p.addEventListener('touchcancel', end, { passive: true });
}
function rerenderSheets() {
  stack.forEach((sh) => {
    if (!sh.live) return;
    const st = sh.panel.scrollTop;
    const kept = $$('textarea[id], input[id]', sh.panel).map((x) => [x.id, x.value]);
    sh.render();
    kept.forEach(([id, v]) => { const x = sh.panel.querySelector('#' + id); if (x) x.value = v; });
    sh.panel.scrollTop = st;
  });
}
const sheetOf = (el) => stack.find((s) => s.wrap.contains(el));
const sheetHead = (title) => `<div class="sheet-h"><h3>${title}</h3><button class="x" data-act="close" aria-label="Закрыть">${ic('x', 2.4)}</button></div>`;

/** Меню выбора. onPick вызывается прямо в обработчике нажатия (важно для открытия WhatsApp на iPhone). */
function pick(title, items) {
  openSheet(() => sheetHead(title) + `<div class="menu">${items.map((it, i) => `<button data-i="${i}" class="${it.cls || ''} ${it.cur ? 'cur' : ''}">
      ${it.dot ? '<span class="dot"></span>' : ''}<span>${esc(it.label)}</span>${it.note ? `<small>${esc(it.note)}</small>` : ''}${it.cur ? `<span class="cur-mark">${ic('check', 2.6)}</span>` : ''}</button>`).join('')}</div>`, {
    small: true,
    after: (sh) => $$('.menu button', sh.panel).forEach((b) => {
      b.onclick = () => { sh.close(); items[b.dataset.i].onPick(); };
    }),
  });
}

/* ---------- Запись, перенос и редактирование пробного ---------- */

function radios(name, values, cur, cls = '') {
  return values.map((v) => {
    const [val, label] = Array.isArray(v) ? v : [v, v];
    return `<label class="chip ${cls}"><input type="radio" name="${name}" value="${esc(val)}" ${String(cur) === String(val) ? 'checked' : ''}><span>${esc(label)}</span></label>`;
  }).join('');
}

/* ---------- Часы преподавателей для записи на пробный: один запрос на всех ---------- */
const GR = { at: 0, g: null, trials: null, p: null, old: false };
/** Сетки всех преподавателей. null — сервер старой версии или нет связи: тогда по одному дню, как раньше. */
function loadGrids(force) {
  if (GR.old) return Promise.resolve(null);
  if (!force && GR.g && Date.now() - GR.at < 120000) return Promise.resolve(GR.g);
  if (!GR.p) {
    GR.p = call('grids')
      .then((r) => { GR.g = r.grids || null; GR.trials = r.trials || null; GR.at = Date.now(); return GR.g; })
      .catch((e) => { if (/старой версии/.test(e.message)) GR.old = true; return null; })
      .finally(() => { GR.p = null; });
  }
  return GR.p;
}
const gridsStale = () => { GR.at = 0; };
/** Свободные часы на дату — так же, как считает сервер (apiSlots_), но прямо в телефоне. */
function slotsFrom(vals, teacher, date) {
  const dow = parseD(date).getDay(); // 0 — воскресенье
  if (dow === 0) return { date, dayOff: true, slots: [] };
  const cell = (r, c) => String(((vals || [])[r] || [])[c] ?? '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim();
  const col = 1 + (dow - 1) * 2;
  const from = cell(0, col), to = cell(0, col + 1);
  const dayOff = from === 'выходной';
  const noHours = !dayOff && !from && !to; // часы на этот день не заданы совсем — день нерабочий (решение 6 декабря)
  const fromH = from && !dayOff ? parseInt(from, 10) : 9;
  const toH = to ? parseInt(to, 10) : 21;
  const trials = (GR.trials || S.d.trials || []).filter((t) => t.teacher === teacher && t.date === date && t.result !== 'Перенос');
  const slots = [];
  for (let h = 9; h <= 20; h++) {
    const r = 1 + 2 * (h - 9);
    const type = cell(r, col), who = cell(r, col + 1);
    const time = String(h).padStart(2, '0') + ':00';
    let status;
    if (dayOff || noHours || h < fromH || h >= toH || type === 'Не работает') status = 'off';
    else if (!type || type === 'Свободно') status = who ? 'group' : 'free';
    else if (type === 'Гр. есть места') status = 'group';
    else status = 'busy';
    slots.push({
      time, status, type, who,
      trials: trials.filter((t) => t.time === time).map((t) => (t.name || 'без имени') + (t.grade ? ' (' + t.grade + ')' : '')),
    });
  }
  return { date, dayOff: dayOff || noHours, noHours, slots };
}

/* ---------- Проверка часа перед записью: полная группа, «Пара»/«Инд», другой формат, другой класс ---------- */
/** Кто уже в часе: форматы и классы учеников из ячейки расписания («Имя (5 кл, офлайн)») и пробных на этот день. */
function slotPeople(s, teacher, date, selfRow) {
  const ppl = tParseWho(s.who).map((p) => ({ fmt: p.fmt, grade: parseInt(p.grade, 10) || 0 }));
  (GR.trials || S.d.trials || []).filter((t) => t.teacher === teacher && t.date === date && t.time === s.time && t.result !== 'Перенос' && t.row !== selfRow)
    .forEach((t) => ppl.push({ fmt: String(t.format || '').toLowerCase(), grade: parseInt(t.grade, 10) || 0 }));
  return ppl;
}
/** Чем ученики другого формата отличаются: «офлайн» / «онлайн»; '' — все того же формата или формат не подписан. */
function otherFmt(ppl, fmt) {
  fmt = String(fmt || '').toLowerCase();
  const other = ppl.filter((p) => p.fmt && p.fmt !== fmt);
  return fmt && other.length ? other[0].fmt : '';
}
const GRADE_GAP = 3;
/** Ребёнок не подходит группе по классу: ближайший класс в группе отличается на 3 и больше (решение 6 декабря). */
function gradeGap(ppl, grade) {
  const x = parseInt(grade, 10); const gs = ppl.map((p) => p.grade).filter(Boolean);
  if (!x || !gs.length || Math.min(...gs.map((g) => Math.abs(g - x))) < GRADE_GAP) return '';
  const lo = Math.min(...gs), hi = Math.max(...gs);
  return lo === hi ? `${lo}` : `${lo}–${hi}`;
}
/**
 * Причины спросить «вы уверены?» перед записью на пробный. Ничего не запрещается.
 * o.place — проверять занятость (полная группа, «Пара»/«Инд»): при правке без смены часа не нужно, пробный уже там.
 */
function slotWarnings(s, st, o = {}) {
  const out = [];
  if (!s || s.status === 'off') return out;
  if (o.place !== false) {
    if (isGroupSlot(s)) {
      const z = seatsOf(s);
      if (z.full) {
        const who = [z.n ? `${z.n} ${plural(z.n, ['ученик', 'ученика', 'учеников'])}` : '', z.tr ? `${z.tr} ${plural(z.tr, ['пробный', 'пробных', 'пробных'])}` : ''].filter(Boolean).join(' и ');
        out.push({ t: 'Группа полная', x: who ? `В группе уже ${who}, а максимум ${GROUP_MAX}.` : 'В расписании группа отмечена как полная.' });
      }
    } else if (s.status === 'busy') {
      const n = parseInt((String(s.who || '').match(/^\s*(\d+)\s*чел/) || [])[1], 10) || 0;
      out.push({ t: 'Час занят', x: `В это время ${s.type ? `«${s.type}»` : 'занято'}${n ? `: ${n} чел` : ''}.` });
    }
  }
  const ppl = slotPeople(s, st.teacher, st.date, o.selfRow);
  const of = otherFmt(ppl, st.format);
  if (of) out.push({ t: 'Другой формат', x: `Здесь занимаются ${of}, а пробный — ${String(st.format).toLowerCase()}.` });
  const gg = gradeGap(ppl, st.grade);
  if (gg) out.push({ t: 'Другой класс', x: `В группе ${gg} кл, а ребёнок из ${parseInt(st.grade, 10)} кл.` });
  return out;
}
/** Окно «вы уверены?» по списку причин. */
function askSure(head, warns, ok, onOk, what = 'записать сюда') {
  confirmSheet({
    title: warns.length === 1 ? warns[0].t : 'Проверьте час',
    text: `${esc(head)}.<br>${warns.map((w) => esc(w.x)).join('<br>')}<br>Вы уверены, что хотите ${esc(what)}?`,
    ok, okClass: 'primary', onOk,
  });
}

/* ---------- Места в группах ---------- */
const GROUP_MAX = 6;
/** Сколько занято в часе: учеников из ячейки «N чел.: …» и пробных на этот день. Полная — 6 и больше или так отмечено в расписании. */
function seatsOf(s) {
  const n = parseInt((String(s.who || '').match(/^\s*(\d+)\s*чел/) || [])[1], 10) || 0;
  const tr = (s.trials || []).length;
  return { n, tr, left: Math.max(0, GROUP_MAX - n - tr), full: s.type === 'Гр. полная' || n + tr >= GROUP_MAX };
}
const isGroupSlot = (s) => s.status === 'group' || s.type === 'Гр. полная';
const seatsTxt = (k) => `${k} ${plural(k, ['место', 'места', 'мест'])}`;

/** Свободные места сегодня по всем преподавателям: группы с местами и пустые часы, которые ещё впереди. null — сетки ещё не пришли. */
let freeTried = 0;
function freeToday() {
  if (GR.old) return [];
  const fresh = GR.g && Date.now() - GR.at < 120000;
  if (!fresh && !GR.p && Date.now() - freeTried > 60000) {
    freeTried = Date.now();
    loadGrids().then((g) => { if (g && S.view === 'today') render(); });
  }
  if (!GR.g) return null;
  const t = todayS(), now = nowS().slice(11, 16);
  return S.d.teachers.map((teacher) => {
    if (!GR.g[teacher]) return null;
    const r = slotsFrom(GR.g[teacher], teacher, t);
    const items = r.slots.filter((s) => s.time >= now && s.status !== 'off' && s.status !== 'busy').map((s) => {
      if (s.status === 'free' && !s.trials.length) return { time: s.time, kind: 'free' };
      const z = seatsOf(s);
      return z.full ? null : { time: s.time, kind: 'group', left: z.left, n: z.n + z.tr };
    }).filter(Boolean);
    return items.length ? { teacher, items } : null;
  }).filter(Boolean);
}
function freeSection(sec) {
  const fr = freeToday();
  const title = 'Свободные места сегодня';
  if (fr === null) return sec('sec-free', title, null, `<div class="list">${loadingState('Загружаю расписание преподавателей…')}</div>`);
  if (parseD(todayS()).getDay() === 0) return '';
  const seats = fr.reduce((a, x) => a + x.items.reduce((b, i) => b + (i.left || 0), 0), 0);
  const hours = fr.reduce((a, x) => a + x.items.filter((i) => i.kind === 'free').length, 0);
  const count = [seats ? seatsTxt(seats) : '', hours ? `${hours} ч` : ''].filter(Boolean).join(' · ') || null;
  const body = fr.length ? `<div class="list">${fr.map((x) => `<div class="row free-row"><div class="main">
      <div class="title">${esc(x.teacher)}</div>
      <div class="seat-chips">${x.items.map((i) => `<button type="button" class="slot ${i.kind === 'free' ? 'free' : 'group'} ${i.left === 1 ? 'last' : ''}" data-act="bookAt" data-teacher="${esc(x.teacher)}" data-time="${i.time}"
        aria-label="Записать на пробный: ${esc(x.teacher)}, ${i.time}, ${i.kind === 'free' ? 'свободный час' : 'в группе ' + seatsTxt(i.left)}">
        <b>${i.time}</b><small>${i.kind === 'free' ? 'свободно' : `${i.n} чел. · ещё ${i.left}`}</small></button>`).join('')}</div>
    </div></div>`).join('')}</div>`
    : `<div class="list">${emptyState(nowS().slice(11, 16) >= '20:00' ? 'На сегодня занятия закончились' : 'Сегодня свободных мест больше нет')}</div>`;
  return sec('sec-free', title, count, body);
}

function openBookTrial(opts = {}) {
  loadGrids(); // пока вводят телефон и имя, часы уже грузятся
  const isEdit = !!opts.edit;
  const tr = opts.edit || opts.reschedule || opts.prefill || null;
  const t = todayS();
  const days = [];
  for (let i = 0; days.length < 8; i++) { const d = addDays(t, i); if (parseD(d).getDay() !== 0) days.push(d); }
  const initDate = isEdit && tr.date ? tr.date : days[0];
  const customDate = !days.includes(initDate);
  const st = {
    teacher: (tr && tr.teacher) || '',
    date: initDate,
    time: isEdit && tr.time ? tr.time : opts.time || '',
    format: (tr && tr.format) || 'Офлайн',
    grade: (tr && tr.grade) || '',
  };
  const title = isEdit ? 'Изменить пробный' : opts.reschedule ? 'Перенести пробный' : 'Запись на пробный';
  openSheet(() => sheetHead(title) + `
    ${opts.reschedule ? `<p class="hint" style="margin-top:0">Прежний пробный (${esc(dayLabel(tr.date))}, ${esc(tr.time)}) отметится как «Перенос».</p>` : ''}
    <div class="field"><div class="lbl-row"><label for="bt-phone">Телефон / WhatsApp</label>
      <button type="button" class="link-btn" id="pastePhone">${ic('task', 2)}Вставить из буфера</button></div>
      <input class="input" id="bt-phone" type="tel" inputmode="tel" placeholder="0555 123 456" value="${esc(tr ? prettyPhone(tr.phone) : '')}">
      <div id="dup"></div></div>
    <div class="field"><label for="bt-name">Имя ребёнка</label>
      <input class="input" id="bt-name" placeholder="Например, Айбек" value="${esc(tr ? tr.name : '')}" autocapitalize="words"></div>
    <div class="field"><span class="lbl">Класс</span><div class="chips">${radios('grade', GRADES, st.grade, 'sq')}</div></div>
    <div class="field"><span class="lbl">Формат</span><div class="seg">${radios('format', ['Офлайн', 'Онлайн'], st.format)}</div></div>
    <div class="field"><span class="lbl">Преподаватель</span><div class="chips">${radios('teacher', S.d.teachers, st.teacher)}</div></div>
    <div class="field"><span class="lbl">День</span><div class="chips nowrap">${radios('date', days.map((d) => [d, dayLabel(d)]), customDate ? '' : st.date)}
      <label class="chip"><input type="date" id="f-date" ${isEdit ? '' : `min="${t}"`} value="${customDate ? esc(st.date) : ''}" style="position:absolute;inset:0;opacity:0;width:100%"><span>${customDate ? esc(dayLabel(st.date)) : 'Другой…'}</span></label></div></div>
    <div class="field"><span class="lbl">Время<span id="gradeHint" style="font-weight:500">${st.grade ? ` · ★ — в группе уже есть ${esc(gr(st.grade))}` : ''}</span></span><div id="slots"></div></div>
    <div class="field"><label for="f-tc">Комментарий для таблицы</label><input class="input" id="f-tc" placeholder="Необязательно" value="${esc(isEdit && tr.comment ? tr.comment : '')}"></div>
    <div class="sheet-foot"><button class="btn primary lg" id="bookBtn" disabled>Выберите преподавателя</button></div>`, {
    after: (sh) => {
      const p = sh.panel;
      const phone = $('#bt-phone', p);
      let timer;
      const check = () => {
        clearTimeout(timer);
        const n = normPhone(phone.value);
        if (n.length < 12) { $('#dup', p).innerHTML = ''; return; }
        timer = setTimeout(async () => {
          try {
            const r = await call('checkPhone', { phone: phone.value });
            if (normPhone(phone.value) !== n) return;
            const parts = [];
            (r.students || []).forEach((x) => parts.push(`Уже в Базе: ${esc(x.name)}${x.grade ? ', ' + esc(gr(x.grade)) : ''} — преподаватель ${esc(x.teacher)} (${esc(x.status || 'учится')})`));
            (r.trials || []).filter((x) => !isEdit || x.row !== tr.row).forEach((x) => parts.push(`Был пробный ${esc(x.date.split('-').reverse().slice(0, 2).join('.'))}, преподаватель ${esc(x.teacher)}${x.result ? ' — ' + esc(x.result) : ''}`));
            $('#dup', p).innerHTML = parts.length ? `<div class="warnbox">${parts.join('<br>')}</div>` : '';
          } catch { /* проверка необязательная */ }
        }, 450);
      };
      phone.addEventListener('input', check);
      $('#pastePhone', p).onclick = async () => {
        try {
          const text = await navigator.clipboard.readText();
          const m = String(text || '').match(/\+?\d[\d\s()\-]{7,}\d/);
          if (!m) return toast('В буфере обмена нет номера телефона', { err: true });
          phone.value = prettyPhone(m[0]);
          check();
          $('#bt-name', p).focus();
        } catch {
          toast('Не удалось прочитать буфер. Нажмите в поле и выберите «Вставить»', { err: true });
        }
      };
      if (tr && tr.phone) check();
      if (!tr) setTimeout(() => phone.focus(), 300);

      const upd = () => {
        const b = $('#bookBtn', p);
        const ok = st.teacher && st.date && st.time;
        b.disabled = !ok;
        if (!ok) b.textContent = !st.teacher ? 'Выберите преподавателя' : 'Выберите время';
        else b.textContent = isEdit ? `Сохранить изменения` : `Записать: ${dayLabel(st.date)}, ${st.time} · ${st.teacher}`;
      };
      const drawSlots = async (keepTime) => {
        const box = $('#slots', p);
        if (!keepTime) st.time = '';
        upd();
        if (!st.teacher) { box.innerHTML = '<div class="hint" style="margin:0 4px">Сначала выберите преподавателя</div>'; return; }
        const k = st.teacher + '|' + st.date;
        // силуэт сетки времени, пока грузится расписание
        const loading = () => { box.innerHTML = `<div class="slots" role="status" aria-busy="true">${'<span class="sk sk-slot" aria-hidden="true"></span>'.repeat(9)}<span class="sr-only">Загружаю расписание…</span></div>`; };
        let r = null;
        if (GR.g && GR.g[st.teacher] && Date.now() - GR.at < 120000) r = slotsFrom(GR.g[st.teacher], st.teacher, st.date);
        else if (!GR.old) {
          loading();
          const g = await loadGrids();
          if (k !== st.teacher + '|' + st.date) return;
          if (g && g[st.teacher]) r = slotsFrom(g[st.teacher], st.teacher, st.date);
        }
        if (!r) {
          if (!S.slots[k] || Date.now() - S.slots[k].at > 120000) {
            loading();
            try { S.slots[k] = { at: Date.now(), r: await call('slots', { teacher: st.teacher, date: st.date }) }; } catch (e) { box.innerHTML = `<div class="warnbox errbox">${esc(e.message)}</div>`; return; }
            if (k !== st.teacher + '|' + st.date) return;
          }
          r = S.slots[k].r;
        }
        if (r.dayOff || !r.slots.some((s) => s.status !== 'off' || (isEdit && s.time === st.time))) {
          box.innerHTML = `<div class="warnbox">${r.noHours ? 'У преподавателя не заданы часы на этот день. Их задаёт преподаватель в своём кабинете: кнопка с часами в заголовке дня.' : 'В этот день преподаватель не работает'}</div>`; return;
        }
        const label = { free: 'свободно', group: 'группа', busy: 'занято', off: 'не работает' };
        const g = (String(st.grade || '').match(/^\s*(\d+)\s*(кл)?\s*$/) || [])[1] || '';
        const hasGrade = (s) => !!g && [...String(s.who || '').matchAll(/(\d+) кл/g)].some((m) => m[1] === g);
        box.innerHTML = `<div class="slots">${r.slots.filter((s) => s.status !== 'off' || (isEdit && s.time === st.time)).map((s) => `
          <button type="button" class="slot ${s.status} ${s.status === 'group' && hasGrade(s) ? 'match' : ''} ${st.time === s.time ? 'sel' : ''}" data-time="${s.time}" ${s.status === 'off' && !(isEdit && s.time === st.time) ? 'disabled' : ''}>
            <b>${s.time}</b><small>${isGroupSlot(s) ? 'группа' + (s.who ? ': ' + esc(s.who.replace(/^(\d+) чел\.:.*/, '$1 чел.')) : '') : s.status === 'busy' ? esc(s.type || label.busy) + (s.who ? ': ' + esc(s.who.replace(/^(\d+) чел\.:.*/, '$1 чел.')) : '') : label[s.status]}</small>
            ${isGroupSlot(s) ? `<small class="seats ${seatsOf(s).full ? 'full' : ''}">${seatsOf(s).full ? 'мест нет' : 'ещё ' + seatsTxt(seatsOf(s).left)}</small>` : ''}
            ${s.status !== 'off' && otherFmt(slotPeople(s, st.teacher, st.date, isEdit ? tr.row : null), st.format) ? `<small class="seats warn">здесь ${otherFmt(slotPeople(s, st.teacher, st.date, isEdit ? tr.row : null), st.format)}</small>` : ''}
            ${s.status === 'group' && hasGrade(s) ? `<small class="mt">★ есть ${esc(gr(g))}</small>` : ''}
            ${s.trials.length ? `<small class="tr">пробный: ${esc(s.trials.join(', '))}</small>` : ''}
          </button>`).join('')}</div>`;
        st.slots = r.slots;
        $$('.slot', box).forEach((b) => { b.onclick = () => { $$('.slot.sel', box).forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); st.time = b.dataset.time; upd(); }; });
      };
      p.addEventListener('change', (e) => {
        const n = e.target.name;
        if (n === 'teacher') { st.teacher = e.target.value; drawSlots(false); }
        if (n === 'date') { st.date = e.target.value; $('#f-date', p).nextElementSibling.textContent = 'Другой…'; drawSlots(false); }
        if (n === 'format') { st.format = e.target.value; if (st.teacher) drawSlots(true); }
        if (n === 'grade') {
          st.grade = e.target.value;
          $('#gradeHint', p).textContent = st.grade ? ` · ★ — в группе уже есть ${gr(st.grade)}` : '';
          if (st.teacher) drawSlots(true);
        }
        if (e.target.id === 'f-date' && e.target.value) {
          if (parseD(e.target.value).getDay() === 0) { toast('Воскресенье — выходной', { err: true }); return; }
          // iPhone не соблюдает min у выбора даты: легко задеть месяц и записать на прошлое
          if (e.target.value < todayS() && !(isEdit && e.target.value === tr.date)) {
            toast(`${dayLabel(e.target.value)} уже прошло — выберите сегодня или позже`, { err: true });
            e.target.value = '';
            return;
          }
          st.date = e.target.value;
          $$('input[name=date]', p).forEach((x) => { x.checked = false; });
          e.target.nextElementSibling.textContent = dayLabel(st.date);
          drawSlots(false);
        }
      });
      const book = async (sure) => {
        const ph = phone.value.trim();
        const nm = $('#bt-name', p).value.trim();
        if (!ph && !nm) { toast('Укажите телефон или имя ребёнка', { err: true }); phone.focus(); return; }
        if (st.date < todayS() && !(isEdit && st.date === tr.date)) { toast('Эта дата уже прошла — выберите сегодня или позже', { err: true }); return; }
        const moved = !isEdit || st.teacher !== tr.teacher || st.date !== tr.date || st.time !== tr.time;
        const changed = moved || st.format !== tr.format || st.grade !== tr.grade;
        const sl = !sure && changed && (st.slots || []).find((s) => s.time === st.time);
        const warns = sl ? slotWarnings(sl, st, { place: moved, selfRow: isEdit ? tr.row : undefined }) : [];
        if (warns.length) {
          askSure(`${st.teacher}, ${dayLabel(st.date)} в ${st.time}`, warns, 'Да, записать', () => book(true));
          return;
        }
        const b = $('#bookBtn', p);
        b.disabled = true; b.textContent = 'Записываю в таблицу…';
        bgSave(sh, isEdit ? 'Сохраняю пробный…' : 'Записываю на пробный…');
        try {
          const comment = $('#f-tc', p).value.trim();
          const fields = { date: st.date, time: st.time, teacher: st.teacher, name: nm, phone: ph, grade: st.grade, format: st.format, comment };
          if (isEdit) {
            await run('editTrial', {
              row: tr.row, origDate: tr.date, origPhone: tr.phone,
              date: st.date, time: st.time, teacher: st.teacher,
              name: nm, phone: ph, grade: st.grade, format: st.format, comment,
            }, () => patchTrial(tr.row, (x) => Object.assign(x, fields)));
            delete S.slots[tr.teacher + '|' + tr.date];
            delete S.slots[st.teacher + '|' + st.date];
            gridsStale();
            sh.close();
            toast('Пробный обновлён');
          } else {
            const r = await run('bookTrial', {
              date: st.date, time: st.time, teacher: st.teacher,
              name: nm, phone: ph, grade: st.grade, format: st.format, comment,
              rescheduleRow: opts.reschedule ? opts.reschedule.row : '',
            }, opts.reschedule ? null : () => {
              const tmp = { ...fields, row: 'tmp-' + Date.now(), result: '', who: me() };
              S.d.trials.push(tmp);
              if (typeof AR !== 'undefined' && AR.list) AR.list.push({ ...tmp });
            });
            if (opts.reschedule) delete S.slots[opts.reschedule.teacher + '|' + opts.reschedule.date];
            delete S.slots[st.teacher + '|' + st.date];
            gridsStale();
            sh.close();
            const saved = (r && r.trials && r.trials[r.trials.length - 1]) || { name: nm, phone: ph, date: st.date, time: st.time, teacher: st.teacher, format: st.format };
            const text = tpl('напоминание о пробном', trialVars(saved));
            const wa = waUrl(saved.phone || ph, text);
            const msg = opts.reschedule ? 'Пробный перенесён' : 'Записан на пробный и добавлен в «Пробные»';
            toast(msg, wa ? { action: 'Отправить в WhatsApp', onAction: () => window.open(wa, '_blank') } : {});
          }
        } catch { bgBack(sh); upd(); }
      };
      $('#bookBtn', p).onclick = () => book(false);
      drawSlots(isEdit || !!opts.time);
    },
  });
}

/* ---------- Добавить ученика в Базу ---------- */
/** Есть ли в этих днях и часе ученики другого формата: «офлайн» / «онлайн» или ''. Сетки нет — не проверяем. */
async function enrollFmtClash(teacher, days, time, onl) {
  const g = await loadGrids();
  if (!g || !g[teacher]) return '';
  const dows = [...new Set((String(days).toLowerCase().match(/пн|вт|ср|чт|пт|сб/g) || []).map((d) => WD.indexOf(d)))];
  for (const dow of dows) {
    let d = todayS(); while (parseD(d).getDay() !== dow) d = addDays(d, 1);
    const s = slotsFrom(g[teacher], teacher, d).slots.find((x) => x.time === time);
    const of = s && otherFmt(tParseWho(s.who).map((p) => ({ fmt: p.fmt })), onl);
    if (of) return of;
  }
  return '';
}

const HOURS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

function openEnroll(src) {
  const tr = src.trial || null;
  const fb = src.fallback || {};
  const init = {
    teacher: src.teacher || (tr && tr.teacher) || '',
    name: (tr && tr.name) || fb.name || '',
    phone: (tr && tr.phone) || fb.phone || '',
    grade: (tr && tr.grade) || '',
    onl: (tr && tr.format) || 'Офлайн',
    time: (tr && tr.time) || '',
  };
  const sh = openSheet((sh) => {
    const m = sh.data.meta;
    if (!m) return sheetHead('Добавить в Базу') + `<div class="list">${sh.data.err ? `<div class="empty">${esc(sh.data.err)}</div>` : loadingState('Загружаю справочники из Базы…')}</div>`;
    const teachers = m.teachers.length ? m.teachers : S.d.teachers;
    return sheetHead('Добавить в Базу') + `
    <form id="enrollForm" autocomplete="off">
      <div class="field"><span class="lbl">Преподаватель</span><div class="chips">${radios('teacher', teachers, teachers.includes(init.teacher) ? init.teacher : '')}</div></div>
      <div class="field"><label for="e-name">Имя</label><input class="input" id="e-name" name="name" value="${esc(init.name)}"></div>
      <div class="field"><label for="e-phone">Телефон</label><input class="input" id="e-phone" name="phone" type="tel" value="${esc(prettyPhone(init.phone))}"></div>
      <div class="field"><label for="e-grade">Класс</label><input class="input" id="e-grade" name="grade" value="${esc(init.grade)}" placeholder="Например, 9 или 1 курс"></div>
      <div class="field"><span class="lbl">Формат</span><div class="seg">${radios('format', m.formats, 'Группа')}</div></div>
      <div class="field"><span class="lbl">Онл / Офф</span><div class="seg">${radios('onl', ['Офлайн', 'Онлайн'], init.onl)}</div></div>
      <div class="field"><span class="lbl">Дни занятий</span><div class="chips">${radios('days', m.days, '')}</div></div>
      <div class="field"><span class="lbl">Время</span><div class="chips nowrap">${radios('time', HOURS, HOURS.includes(init.time) ? init.time : '')}</div></div>
      <div class="field"><label for="e-price">Цена абонемента, сом</label><input class="input" id="e-price" name="price" type="number" inputmode="numeric" value="${esc(m.prices['Группа'] || '')}"></div>
      <div class="field"><span class="lbl">Оплатил сейчас?</span><div class="seg">${radios('paidNow', [['1', 'Да'], ['0', 'Пока нет']], '1')}</div></div>
      <div id="paidBox">
        <div class="field"><label for="e-paid">Сумма оплаты, сом</label><input class="input" id="e-paid" name="paid" type="number" inputmode="numeric" value="${esc(m.prices['Группа'] || '')}"></div>
        <div class="field"><label for="e-date">Дата оплаты</label><input class="input" id="e-date" name="payDate" type="date" value="${todayS()}"></div>
      </div>
      <div class="field"><label for="e-comment">Комментарий</label><input class="input" id="e-comment" name="comment" placeholder="Необязательно"></div>
      <p class="hint">Строка появится на листе преподавателя в «Базе учеников», а ученик — в его расписании в течение минуты. Если это новый час у преподавателя, поставьте «Тип» в расписании.</p>
      <div class="sheet-foot"><button class="btn primary lg" type="submit">Добавить в Базу</button></div>
    </form>`;
  }, {
    data: { meta: S.baseMeta || null },
    after: (sh) => {
      const f = $('#enrollForm', sh.panel);
      if (!f) return;
      const price = f.elements.price, paid = f.elements.paid;
      let priceTouched = false, paidTouched = false;
      price.addEventListener('input', () => { priceTouched = true; if (!paidTouched) paid.value = price.value; });
      paid.addEventListener('input', () => { paidTouched = true; });
      f.addEventListener('change', (e) => {
        if (e.target.name === 'format' && !priceTouched) {
          price.value = sh.data.meta.prices[e.target.value] || '';
          if (!paidTouched) paid.value = price.value;
        }
        if (e.target.name === 'paidNow') $('#paidBox', sh.panel).classList.toggle('hidden', e.target.value === '0');
      });
      const send = async (force, sure) => {
        const v = Object.fromEntries(new FormData(f).entries());
        if (!v.teacher) return toast('Выберите преподавателя', { err: true });
        if (!v.name.trim()) return toast('Укажите имя', { err: true });
        if (!v.days || !v.time) return toast('Выберите дни и время — без них ученик не попадёт в расписание', { err: true });
        if (!sure) {
          const of = await enrollFmtClash(v.teacher, v.days, v.time, v.onl);
          if (of) {
            askSure(`${v.teacher}, ${v.days} в ${v.time}`, [{ t: 'Другой формат', x: `Здесь занимаются ${of}, а ученик — ${String(v.onl).toLowerCase()}.` }],
              'Да, добавить', () => send(force, true), 'добавить сюда');
            return;
          }
        }
        const student = {
          teacher: v.teacher, name: v.name.trim(), phone: v.phone, grade: v.grade.trim(), format: v.format, onl: v.onl,
          days: v.days, time: v.time, price: v.price, comment: v.comment.trim(),
          paid: v.paidNow === '1' ? v.paid : '', payDate: v.paidNow === '1' ? v.payDate : '',
        };
        const b = $('button[type=submit]', f);
        b.disabled = true; b.textContent = 'Записываю в Базу…';
        bgSave(sh, 'Добавляю в Базу…');
        try {
          const r = await run('enroll', { trialRow: tr ? tr.row : '', taskId: src.taskId || '', student, force: !!force });
          if (r.duplicate) {
            bgBack(sh);
            b.disabled = false; b.textContent = 'Добавить в Базу';
            confirmSheet({
              title: 'Такой ученик уже есть',
              text: `У преподавателя ${esc(r.duplicate.teacher)} уже есть «${esc(r.duplicate.name)}» (строка ${esc(r.duplicate.row)}). Это другой ученик? Добавить всё равно?`,
              ok: 'Добавить всё равно', okClass: 'primary', onOk: () => send(true),
            });
            return;
          }
          sh.close();
          toast(`Добавлен в Базу: ${r.enrolled.teacher}, строка ${r.enrolled.row}`);
        } catch { bgBack(sh); b.disabled = false; b.textContent = 'Добавить в Базу'; }
      };
      f.onsubmit = (e) => { e.preventDefault(); send(false); };
    },
  });
  if (!S.baseMeta) {
    call('baseMeta').then((m) => { S.baseMeta = m; sh.data.meta = m; sh.render(); })
      .catch((e) => { sh.data.err = e.message; sh.render(); });
  }
}

/* ---------- Оплатил ---------- */

/** 6000 → «6 000», −1500 → «−1 500»: пробелы неразрывные (число не рвётся переносом), минус настоящий, а не дефис. */
const money = (n) => (Number(n) || 0).toLocaleString('ru-RU').replace(/[\s\u202f]/g, '\u00a0').replace(/^-/, '\u2212');
/** Сумма, пришедшая из таблицы строкой («6 000», «6000»), — в том же виде, что money(); не число — как есть. */
const moneyTxt = (v) => { const s = String(v ?? '').trim(); return /^-?[\d\s\u00a0\u202f]+$/.test(s) && /\d/.test(s) ? money(Number(s.replace(/[^\d-]/g, ''))) : s; };
/** «6 000 сом» одним куском: между числом и «сом» тоже неразрывный пробел. */
const som = (n) => `${money(Math.round(Number(n) || 0))}\u00a0сом`;

function openPayment(p) {
  const sh = openSheet((sh) => {
    const i = sh.data.info;
    const head = sheetHead('Оплата') + `<p class="hint" style="margin-top:0">${esc(p.name)} · ${esc(p.teacher)}</p>`;
    if (sh.data.err) return head + `<div class="warnbox errbox">${esc(sh.data.err)}</div>`;
    if (!i) return head + `<div class="list">${loadingState('Ищу ученика в «Базе учеников»…')}</div>`;
    const mode = i.debt > 0 && p.status === 'Долг' ? 'add' : 'renew';
    return head + `
      <div class="list kv">
        <div class="k">Абонемент</div><div>${esc([i.format, i.days, i.time].filter(Boolean).join(' · ') || '—')}</div>
        <div class="k">Цена</div><div>${som(i.price)}</div>
        <div class="k">Оплачено</div><div>${som(i.paid)}${i.debt > 0 ? ` · <span style="color:var(--red)">долг ${money(i.debt)}</span>` : ''}</div>
        <div class="k">Дата оплаты</div><div>${esc(i.payDate ? i.payDate.split('-').reverse().join('.') : '—')}</div>
        <div class="k">След. оплата</div><div>${esc(i.next || '—')}${i.payStatus ? ` · ${esc(i.payStatus)}` : ''}</div>
      </div>
      <div class="field"><span class="lbl">Что оплатили</span><div class="seg">${radios('mode', [['renew', 'Новый абонемент'], ['add', 'Доплата долга']], mode)}</div></div>
      <div class="field"><label for="p-amount">Сумма, сом</label>
        <input class="input" id="p-amount" type="number" inputmode="numeric" value="${mode === 'add' ? i.debt : i.price}"></div>
      <div class="field" id="p-dateBox"><label for="p-date">Дата оплаты</label><input class="input" id="p-date" type="date" value="${todayS()}"></div>
      <p class="hint" id="p-hint"></p>
      <div class="sheet-foot"><button class="btn primary lg" id="payBtn">Записать оплату в Базу</button></div>`;
  }, {
    data: { info: null, err: '' },
    after: (sh) => {
      const i = sh.data.info;
      if (!i) return;
      const pnl = sh.panel;
      const amount = $('#p-amount', pnl);
      const hint = () => {
        const m = $('input[name=mode]:checked', pnl).value;
        const a = Number(amount.value) || 0;
        $('#p-dateBox', pnl).classList.toggle('hidden', m === 'add' && !!i.payDate);
        $('#p-hint', pnl).textContent = m === 'renew'
          ? `В Базе: Дата оплаты → ${$('#p-date', pnl).value.split('-').reverse().join('.')}, Оплачено → ${money(a)}, заморозки обнулятся. Дата следующей оплаты пересчитается сама.`
          : `В Базе: Оплачено ${money(i.paid)} → ${money(i.paid + a)}.${i.payDate ? ' Дата оплаты не меняется.' : ''}`;
      };
      pnl.addEventListener('change', (e) => {
        if (e.target.name === 'mode') amount.value = e.target.value === 'add' ? i.debt : i.price;
        hint();
      });
      amount.addEventListener('input', hint);
      hint();
      $('#payBtn', pnl).onclick = async () => {
        const b = $('#payBtn', pnl);
        const mode = $('input[name=mode]:checked', pnl).value;
        b.disabled = true; b.textContent = 'Записываю…';
        bgSave(sh, 'Записываю оплату…');
        try {
          const r = await run('recordPayment', { teacher: p.teacher, name: p.name, phone: p.phone, status: p.status, nextDate: p.nextDate,
            row: i.row, mode, amount: amount.value, date: $('#p-date', pnl).value, key: p.key });
          sh.close();
          toast(`Оплата ${som(amount.value)} записана в Базу`, {
            action: 'Отменить',
            onAction: () => run('undoPayment', { id: r.payment.id, key: p.key })
              .then(() => { toast('Оплата отменена'); setTimeout(() => load(true), 3000); }).catch(() => {}),
          });
          setTimeout(() => load(true), 4000);
        } catch { bgBack(sh); b.disabled = false; b.textContent = 'Записать оплату в Базу'; }
      };
    },
  });
  call('studentInfo', { teacher: p.teacher, name: p.name, phone: p.phone, status: p.status, nextDate: p.nextDate })
    .then((info) => { sh.data.info = info; sh.render(); })
    .catch((e) => { sh.data.err = e.message; sh.render(); });
}

/* ---------- Подтверждение и удаление ---------- */

/** Окно «Точно удалить?». checkbox: { label, checked } — дополнительная галочка, её значение придёт в onOk. */
function confirmSheet({ title, text, ok, onOk, checkbox, okClass = 'danger-solid' }) {
  openSheet(() => sheetHead(esc(title)) + `
    <p class="confirm-text">${text}</p>
    ${checkbox ? `<label class="check-row"><input type="checkbox" id="cf-cb" ${checkbox.checked ? 'checked' : ''}><span>${checkbox.label}</span></label>` : ''}
    <div class="sheet-foot btn-row">
      <button class="btn lg" data-act="close">Отмена</button>
      <button class="btn lg ${okClass}" id="cf-ok">${esc(ok)}</button>
    </div>`, {
    small: true,
    after: (sh) => {
      $('#cf-ok', sh.panel).onclick = () => {
        const v = checkbox ? $('#cf-cb', sh.panel).checked : false;
        sh.close();
        onOk(v);
      };
    },
  });
}

/**
 * Текст, который не получилось скопировать само (нет доступа к буферу): окно с текстом и кнопкой «Скопировать».
 * Вместо системного prompt(): на iPhone в приложении с экрана «Домой» он выглядит чужим, а в части встроенных браузеров не открывается.
 */
function copySheet(title, text) {
  openSheet(() => sheetHead(esc(title)) + `
    <textarea class="input copy-area" id="cp-text" readonly rows="8" aria-label="${esc(title)}">${esc(text)}</textarea>
    <p class="hint">Если кнопка не сработает — выделите текст и скопируйте вручную.</p>
    <div class="sheet-foot"><button class="btn primary lg" id="cp-btn">Скопировать</button></div>`, {
    small: true,
    after: (sh) => {
      const a = $('#cp-text', sh.panel);
      $('#cp-btn', sh.panel).onclick = async () => {
        a.focus(); a.setSelectionRange(0, a.value.length);
        let ok = false;
        try { await navigator.clipboard.writeText(text); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { ok = false; } }
        if (ok) { sh.close(); toast('Скопировано'); } else toast('Не получилось — выделите текст и скопируйте вручную', { err: true });
      };
    },
  });
}
/** Одно поле ввода в своём окне — вместо системного prompt(). onOk вернул false — окно остаётся открытым (например, ссылка не та). */
function promptSheet({ title, label, placeholder = '', ok, onOk }) {
  openSheet(() => sheetHead(esc(title)) + `
    <div class="field"><label for="pr-in">${esc(label)}</label>
      <input class="input" id="pr-in" placeholder="${esc(placeholder)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"></div>
    <div class="sheet-foot btn-row">
      <button class="btn lg" data-act="close">Отмена</button>
      <button class="btn lg primary" id="pr-ok">${esc(ok)}</button>
    </div>`, {
    small: true,
    after: (sh) => {
      const i = $('#pr-in', sh.panel);
      setTimeout(() => i.focus(), 80);
      const go = () => { const v = i.value.trim(); if (!v) { i.focus(); return; } if (onOk(v) !== false) sh.close(); };
      $('#pr-ok', sh.panel).onclick = go;
      i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    },
  });
}

function askDeleteTrial(tr) {
  if (!tr) return;
  const when = `${dayLabel(tr.date)}, ${tr.time}`;
  let text = `${esc(when)} · ${tr.name ? esc(tr.name) : 'без имени'} · ${esc(tr.teacher)}.<br>Строка в таблице «Пробные» очистится, пробный пропадёт из расписания преподавателя.`;
  if (tr.result) text += `<br>Итог «${esc(tr.result)}» удалится вместе с ним${tr.result === 'Записался' ? ' — и 200 сом за запись в «Зарплатах»' : ''}.`;
  confirmSheet({
    title: 'Удалить пробный?', text, ok: 'Удалить пробный',
    onOk: () => {
      stack.slice().forEach((sh) => sh.close());
      const i = S.d.trials.findIndex((x) => x.row === tr.row);
      const ai = typeof AR !== 'undefined' && AR.list ? AR.list.findIndex((x) => x.row === tr.row) : -1;
      deleteLater({
        msg: 'Пробный удалён',
        apply: () => {
          S.d.trials = S.d.trials.filter((x) => x.row !== tr.row);
          if (typeof AR !== 'undefined' && AR.list) AR.list = AR.list.filter((x) => x.row !== tr.row);
        },
        undo: () => { putBack(S.d.trials, tr, i, 'row'); if (ai >= 0 && AR.list) putBack(AR.list, tr, ai, 'row'); },
        commit: () => run('deleteTrial', { row: tr.row, phone: tr.phone, date: tr.date }),
      });
    },
  });
}

/* ---------- Задача ---------- */

function openTask(taskId, trialRow) {
  const t = taskId ? S.d.tasks.find((x) => x.id === taskId) : null;
  const tr = trialRow ? trialByRow(Number(trialRow)) : (t ? trialOfRef(parseTrialRef(t.leadId)) : null);
  const now = bkNow();
  const presets = [
    ['Через час', dtStr(new Date(now.getTime() + 3600000))],
    ['Сегодня 18:00', todayS() + 'T18:00'],
    ['Завтра 10:00', addDays(todayS(), 1) + 'T10:00'],
    ['Через 2 дня', addDays(todayS(), 2) + 'T11:00'],
    ['Через неделю', addDays(todayS(), 7) + 'T11:00'],
  ];
  const defDue = t ? t.due : presets[2][1];
  const defOwner = t ? t.owner || me() : (tr && tr.who && S.d.users.includes(tr.who) ? tr.who : me());
  const sub = tr ? trialLabel(tr) : (t && t.leadName) || '';
  openSheet(() => sheetHead(t ? 'Задача' : 'Новая задача') + `
    ${sub ? `<p class="hint" style="margin-top:0">${esc(sub)}</p>` : ''}
    <div class="field"><label for="f-title">Что сделать</label>
      <input class="input" id="f-title" value="${esc(t ? t.title : '')}" placeholder="Например, позвонить маме">
      ${t ? '' : `<div class="chips" style="margin-top:8px">${TASK_IDEAS.map((x) => `<button type="button" class="chip-btn" data-idea="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}</div>
    <div class="field"><span class="lbl">Когда</span>
      <div class="chips" style="margin-bottom:8px">${presets.map(([lb, v]) => `<button type="button" class="chip-btn" data-due="${v}">${lb}</button>`).join('')}</div>
      <input class="input" id="f-due" type="datetime-local" value="${esc(defDue)}"></div>
    <div class="field"><span class="lbl">Кто делает</span><div class="seg">${radios('owner', S.d.users, defOwner)}</div></div>
    ${t ? `<div class="field"><button type="button" class="link-btn danger" id="delTask">${ic('trash', 2)}Удалить задачу</button></div>` : ''}
    <div class="sheet-foot btn-row">
      ${t && !t.done ? '<button class="btn lg ok" id="doneBtn" style="flex:0 0 auto;width:auto;padding:0 18px">Выполнено</button>' : ''}
      <button class="btn primary lg" id="saveTask">${t ? 'Сохранить' : 'Создать задачу'}</button>
    </div>`, {
    after: (sh) => {
      const p = sh.panel;
      $$('[data-idea]', p).forEach((b) => { b.onclick = () => { $('#f-title', p).value = b.dataset.idea; }; });
      $$('[data-due]', p).forEach((b) => { b.onclick = () => { $('#f-due', p).value = b.dataset.due; }; });
      if (!t) setTimeout(() => $('#f-title', p).focus(), 300);
      if ($('#doneBtn', p)) $('#doneBtn', p).onclick = () => { sh.close(); setDone(t.id, true); };
      if ($('#delTask', p)) $('#delTask', p).onclick = () => confirmSheet({
        title: 'Удалить задачу?', text: esc(t.title), ok: 'Удалить',
        onOk: () => {
          sh.close();
          const i = S.d.tasks.findIndex((x) => x.id === t.id);
          deleteLater({
            msg: 'Задача удалена',
            apply: () => { S.d.tasks = S.d.tasks.filter((x) => x.id !== t.id); },
            undo: () => putBack(S.d.tasks, t, i, 'id'),
            commit: () => run('deleteTask', { id: t.id }),
          });
        },
      });
      $('#saveTask', p).onclick = async () => {
        const title = $('#f-title', p).value.trim();
        if (!title) return toast('Напишите, что сделать', { err: true });
        const task = { title, due: $('#f-due', p).value.slice(0, 16), owner: ($('input[name=owner]:checked', p) || {}).value || me() };
        if (t) task.id = t.id;
        else if (tr) {
          task.leadId = 'tr:' + tr.row + (tr.phone ? ':' + tr.phone : '');
          task.leadName = trialLabel(tr);
        }
        const b = $('#saveTask', p);
        b.disabled = true;
        bgSave(sh);
        // задача сразу в списке (новая — полупрозрачная, пока сервер её не сохранит); ошибка — всё откатится и окно вернётся
        const opt = () => {
          const x = t && S.d.tasks.find((y) => y.id === t.id);
          if (x) Object.assign(x, task);
          else if (!t) S.d.tasks.push({ ...task, id: 'tmp-' + Date.now(), done: false, doneAt: '', author: me() });
        };
        try { await run('saveTask', { task }, opt); sh.close(); toast(t ? 'Сохранено' : 'Задача создана'); } catch { bgBack(sh); b.disabled = false; }
      };
    },
  });
}
function setDone(id, done) {
  const t = S.d.tasks.find((x) => x.id === id);
  if (!t) return;
  run('setTaskDone', { id, done }, () => { t.done = done; t.doneAt = done ? nowS() : ''; })
    .then(() => { if (done) toast('Готово', { action: 'Отменить', onAction: () => setDone(id, false) }); })
    .catch(() => {});
}

/* ============================== Действия ============================== */

let vtSeq = 0;
const ACT = {
  tab(el) {
    const v = el.dataset.v;
    if (v === S.view) { window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); return; }
    // на телефоне вкладки из «Ещё» стоят после него: «Ещё» → «Задачи» — шаг вперёд
    const tabs = phoneMQ.matches ? [...tabList(), ...sideList().filter((x) => !tabList().includes(x))] : sideList();
    const dir = tabs.indexOf(v) > tabs.indexOf(S.view) ? 'left' : 'right';
    const fabFade = v === 'more' || S.view === 'more'; // «+» на «Ещё» прячется
    S.view = v;
    if (!S.as) lsSet(isTeacher() ? 'espada-tview' : 'espada-view', v);
    const go = (anim) => { window.scrollTo(0, 0); render({ anim }); flash($('.tab.on svg'), 'pop'); };
    if (document.startViewTransition && !reduced()) {
      // браузер снимает старый экран, мы рисуем новый; сдвиг и растворение — в CSS (::view-transition-*)
      const root = document.documentElement, n = ++vtSeq;
      root.dataset.vt = dir;
      if (fabFade) root.dataset.vtFab = ''; else delete root.dataset.vtFab;
      const t = document.startViewTransition(() => go('vt'));
      t.finished.finally(() => { if (n === vtSeq) { delete root.dataset.vt; delete root.dataset.vtFab; } }); // быстрое переключение: метки снимает последний переход
    } else go(dir);
  },
  speed() { openSpeed(); },
  gsearch() { openSearch(); },
  refresh() {
    load();
    if (S.view === 'students') smLoad(true);
    if (S.view === 'trials') arLoad(true);
    if (S.view === 'dir') drLoad(true);
  },
  fabNew() {
    if (S.view === 'students') openEnroll({ teacher: SM.teacher });
    else if (S.view === 'tasks') openTask();
    else if (S.view === 'dir') openExpense(null);
    else openBookTrial();
  },
  allTrials() { ACT.tab({ dataset: { v: 'trials' } }); },
  reload() { location.reload(); },
  close(el) { const sh = sheetOf(el); if (sh) sh.close(); },
  newTrial() { openBookTrial(); },
  bookAt(el) { openBookTrial({ prefill: { teacher: el.dataset.teacher, name: '', phone: '' }, time: el.dataset.time }); },
  editTrial(el) { const tr = trialByRow(Number(el.dataset.row)); if (tr) openBookTrial({ edit: tr }); },
  rescheduleTrial(el) { const tr = trialByRow(Number(el.dataset.row)); if (tr) openBookTrial({ reschedule: tr }); },
  rebookTrial(el) { const tr = trialByRow(Number(el.dataset.row)); if (tr) openBookTrial({ prefill: tr }); },
  allTasks(el) {
    const v = el.dataset.v === '1';
    if (v === S.allTasks) return;
    S.allTasks = v;
    render({ anim: 'soft' });
  },
  task(el) { openTask(el.dataset.id); },
  addTask(el) { openTask(null, el.dataset.trial); },
  taskDone(el) {
    const t = S.d.tasks.find((x) => x.id === el.dataset.id);
    if (!t) return;
    if (t.done) { setDone(t.id, false); return; }
    const row = el.closest('.row');
    if (!row || row.classList.contains('completing')) return;
    // галочка «прорисовывается», строка зачёркивается и схлопывается — потом задача уходит на сервер
    row.classList.add('completing');
    el.classList.add('on');
    flash(el, 'pop');
    buzz(12);
    wait(reduced() ? 0 : 260).then(() => collapseOut(row)).then(() => setDone(t.id, true));
  },
  enroll(el) {
    const t = el.dataset.task ? S.d.tasks.find((x) => x.id === el.dataset.task) : null;
    const ref = t && parseTrialRef(t.leadId);
    const tr = el.dataset.trial ? trialByRow(Number(el.dataset.trial)) : trialOfRef(ref);
    openEnroll({
      trial: tr,
      fallback: !tr && t ? { name: (t.leadName || '').split(',')[0].trim(), phone: (ref && ref.phone) || '' } : null,
      taskId: el.dataset.task || '',
    });
  },
  trialMenu(el) {
    const tr = trialByRow(Number(el.dataset.row));
    if (!tr) return;
    const items = [
      { label: 'Открыть пробный', onPick: () => openSheet(() => arSheet(tr.row), { live: true }) },
      { label: 'Изменить', onPick: () => openBookTrial({ edit: tr }) },
    ];
    if (!tr.result) items.push({ label: 'Перенести', onPick: () => openBookTrial({ reschedule: tr }) });
    items.push({ label: 'Удалить пробный', cls: 'danger', onPick: () => askDeleteTrial(tr) });
    pick(esc(`Пробный ${dayLabel(tr.date)}, ${tr.time} · ${tr.name || 'без имени'}`), items);
  },
  trialDel(el) { const tr = trialByRow(Number(el.dataset.row)); if (tr) askDeleteTrial(tr); },
  trialWa(el) {
    const tr = trialByRow(Number(el.dataset.row));
    if (!tr || !waUrl(tr.phone)) return toast('Нет телефона', { err: true });
    const open = (text) => window.open(waUrl(tr.phone, text), '_blank');
    const v = trialVars(tr);
    pick('WhatsApp', [
      { label: 'Просто открыть чат', onPick: () => open('') },
      { label: 'Напоминание о пробном', note: dayLabel(tr.date) + ', ' + tr.time, onPick: () => open(tpl('напоминание о пробном', v)) },
      { label: 'После пробного', onPick: () => open(tpl('после пробного', v)) },
    ]);
  },
  pay(el) { const p = S.d.payments.find((x) => x.key === el.dataset.key); if (p) openPayment(p); },
  call(el) { const u = telUrl(el.dataset.phone); if (u) location.href = u; else toast('Нет телефона', { err: true }); },
  open(el) { if (el.dataset.url) window.open(el.dataset.url, '_blank'); },
  async teacherLink(el) {
    const t = (S.d.teacherBot || []).find((x) => x.name === el.dataset.name);
    if (!t) return;
    let text = `Здравствуйте, ${t.name}! Это ваш личный кабинет в «Эспаде»: расписание, ученики и их оплаты, заморозки, итоги пробных и ваша зарплата. `
      + `Откройте ссылку в Safari или Chrome и добавьте страницу на экран «Домой». Ссылка личная, не пересылайте её: ${t.cab}`;
    if (t.link && !t.linked) text += `\n\nИ подключите бота в Telegram: утром он пришлёт пробные на день, а после занятия спросит, как прошло. Откройте и нажмите «Старт»: ${t.link}`;
    if (navigator.share) {
      try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast(`Приглашение для ${t.name} скопировано — отправьте его в WhatsApp или Telegram`);
    } catch {
      copySheet('Приглашение для ' + t.name, text);
    }
  },
  trialRes(el) {
    const row = Number(el.dataset.row), v = el.dataset.v;
    const tr = trialByRow(row);
    const go = () => run('setTrialResult', { row, result: v, phone: el.dataset.phone }, () => { if (tr) tr.result = v; })
      .then(() => {
        if (v === 'Записался') openEnroll({ trial: tr });
        else toast('Итог записан в «Пробные»');
      }).catch(() => {});
    const rowEl = el.closest('#view .row');
    if (rowEl) {
      rowEl.classList.add('completing');
      buzz(8);
      collapseOut(rowEl).then(go);
    } else go();
  },
  dismiss(el) {
    const { key, title } = el.dataset;
    const go = () => run('dismiss', { key, title }, () => {
      S.d.tasks.push({ id: 'tmp-' + Date.now(), key, title, done: true, doneAt: nowS() });
    }).catch(() => {});
    buzz(8);
    const rowEl = el.closest('.row');
    if (key.startsWith('pay|') && rowEl) {
      rowEl.classList.add('completing');
      collapseOut(rowEl).then(go);
      return;
    }
    go();
    const u = document.querySelector(`[data-act="undismiss"][data-key="${CSS.escape(key)}"]`);
    if (u && u.previousElementSibling) flash(u.previousElementSibling, 'bump');
  },
  jump(el) {
    const sec = document.getElementById(el.dataset.to);
    if (!sec) return;
    sec.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => flash($('.section-h', sec), 'glow'), reduced() ? 0 : 380);
  },
  expand(el) {
    const k = el.dataset.k;
    const before = $$(`.list[data-list="${k}"] .row`).length;
    S.expanded[k] = true;
    render();
    staggerIn($(`.list[data-list="${k}"]`), `.row:nth-child(n+${before + 1})`, 40);
  },
  undismiss(el) {
    const key = el.dataset.key;
    run('dismiss', { key, undo: true }, () => { S.d.tasks.forEach((t) => { if (t.key === key) t.key = 'x|' + key; }); }).catch(() => {});
  },
  login() {
    const a = parseAccess($('#loginLink').value);
    if (!a) return toast('Это не похоже на ссылку доступа', { err: true });
    location.hash = '#' + new URLSearchParams({ api: a.api, k: a.key }).toString();
    location.reload();
  },
  profSwitch(el) {
    const p = profiles().find((x) => x.key === el.dataset.key);
    if (!p) return;
    lsSet('espada-auth', JSON.stringify({ api: p.api, key: p.key }));
    lsSet('espada-demo', null);
    location.hash = '';
    location.reload();
  },
  profPick() {
    const l = profiles();
    if (CFG.demo || S.as || !S.d) return;
    if (l.length < 2) {
      // профиль пока один — у менеджера ведём в «Ещё → Профили», где его можно добавить
      if (!isTeacher()) { ACT.tab({ dataset: { v: 'more' } }); setTimeout(() => { const m = $('.prof-menu'); if (m) m.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 350); }
      return;
    }
    pick('Профиль', l.map((p) => ({ label: profName(p), note: profRole(p), cur: p.key === CFG.key,
      onPick: () => { if (p.key !== CFG.key) ACT.profSwitch({ dataset: { key: p.key } }); } })));
  },
  profAddTeacher() {
    const have = profiles().map((p) => p.key);
    const list = (S.d.teacherBot || []).map((t) => ({ t, a: parseAccess(t.cab) })).filter((x) => x.a);
    if (!list.length) return toast('Список преподавателей ещё не загрузился — обновите данные', { err: true });
    pick('Чей кабинет добавить', list.map(({ t, a }) => {
      const added = have.includes(a.key);
      return { label: t.name, note: added ? 'уже добавлен' : '', cur: added, onPick: () => {
        if (added) return;
        addProfile({ ...a, name: t.name, role: 'teacher' });
        render();
        toast(`Профиль «${t.name}» добавлен — переключиться можно в «Ещё → Профили»`);
      } };
    }));
  },
  profAddLink() {
    promptSheet({
      title: 'Добавить профиль', label: 'Личная ссылка менеджера или кабинета преподавателя', placeholder: 'https://…', ok: 'Добавить',
      onOk: (v) => {
        const a = parseAccess(v);
        if (!a) { toast('Это не похоже на ссылку доступа', { err: true }); return false; }
        if (profiles().some((p) => p.key === a.key)) { toast('Этот профиль уже добавлен'); return true; }
        addProfile(a);
        render();
        toast('Профиль добавлен — имя появится после первого входа в него');
        return true;
      },
    });
  },
  demo() { lsSet('espada-demo', '1'); location.hash = ''; location.reload(); },
  demoReset() { Demo.reset(); load(); toast('Демо-данные сброшены'); },
  logout() {
    const rest = CFG.demo ? [] : profiles().filter((p) => p.key !== CFG.key);
    confirmSheet({
      title: CFG.demo ? 'Выйти из демо-режима?' : rest.length ? 'Выйти из профиля?' : 'Выйти?',
      text: CFG.demo ? ''
        : rest.length ? `Профиль «${esc(profName(profiles().find((p) => p.key === CFG.key) || {}))}» пропадёт с этого устройства, откроется «${esc(profName(rest[0]))}».`
          : 'Понадобится снова открыть персональную ссылку.',
      ok: 'Выйти',
      onOk: () => {
        lsSet(cacheKey(), null); lsSet(drCacheKey(), null); lsSet('espada-demo', null);
        if (!CFG.demo) dropProfile(CFG.key);
        lsSet('espada-auth', rest.length ? JSON.stringify({ api: rest[0].api, key: rest[0].key }) : null);
        location.hash = ''; location.reload();
      },
    });
  },
};

Object.assign(ACT, T_ACT); // действия кабинета преподавателя (teacher.js)
Object.assign(ACT, ST_ACT); // ученики и архив пробных (students.js)
Object.assign(ACT, DR_ACT); // панель директора (director.js)

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  fn(el, e);
});
document.addEventListener('change', (e) => {
  if (!e.target.matches || !e.target.matches('[data-skin-pick]')) return;
  lsSet('espada-skin', applySkin(e.target.value));
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applySkin(lsGet('espada-skin')));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && stack.length) return stack[stack.length - 1].close();
  // Ctrl K / ⌘ K — поиск везде, даже из поля ввода
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'л') && S.d && !isTeacher()) {
    e.preventDefault(); if (!stack.some((s) => s.data && s.data.upd)) openSearch(); return;
  }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
  if (typing || e.metaKey || e.ctrlKey || e.altKey || !S.d || stack.length || isTeacher()) return;
  const k = e.key.toLowerCase();
  if (k === 'n' || k === 'т') { e.preventDefault(); openBookTrial(); }
  if (k === 'e' || k === 'у') { e.preventDefault(); openEnroll({ teacher: SM.teacher }); }
  if (k === 'p' || k === 'з') { e.preventDefault(); payPick(); }
  if (e.key === '/') { e.preventDefault(); openSearch(); }
});

/* ---------- Поиск везде: ученики, пробные, задачи — по имени и телефону ---------- */
const lcq = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');
/**
 * Совпадение: все слова запроса есть в имени; цифры (от 3) — в телефоне, хоть «0555…», хоть «+996 555…».
 * extra (преподаватель) учитывается, только если слов больше одного: «Артур Алима» — Алима у Артура.
 */
function gsMatch(q, text, phone, extra) {
  const digits = q.replace(/\D/g, '');
  const words = lcq(q).replace(/[+\d()\-]/g, ' ').split(/\s+/).filter(Boolean);
  if (digits.length >= 3) {
    const d = normPhone(phone);
    if (!d || !(d.includes(digits) || ('0' + d.slice(3)).includes(digits))) return false;
  } else if (digits) return false;
  const t = lcq(text), all = lcq(text + ' ' + (extra || ''));
  return words.length > 1 ? words.some((w) => t.includes(w)) && words.every((w) => all.includes(w)) : words.every((w) => t.includes(w));
}
/** Подсветка найденного в имени. */
function gsMark(text, q) {
  const words = lcq(q).replace(/[+\d()\-]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  let out = esc(text);
  words.forEach((w) => {
    const i = lcq(text).indexOf(w);
    if (i >= 0) out = esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + w.length)) + '</mark>' + esc(text.slice(i + w.length));
  });
  return words.length === 1 ? out : esc(text);
}
function gsResults(q) {
  q = q.trim();
  if (q.length < 2) {
    const n = [SM.list ? `${SM.list.length} ${plural(SM.list.length, ['ученик', 'ученика', 'учеников'])}` : '', (AR.list || S.d.trials).length + ' пробных', S.d.tasks.length + ' задач'].filter(Boolean).join(', ');
    return `<p class="hint gs-hint">Имя или телефон — ищу среди всех: ${esc(n)}.${SM.loading || AR.loading ? ' Догружаю списки…' : ''}</p>`;
  }
  const LIM = 6;
  const sec = (title, items, row, more) => (items.length ? `<section class="section"><div class="section-h"><h2>${title}</h2><span class="count">${items.length}</span></div>
    <div class="list">${items.slice(0, LIM).map(row).join('')}</div>${items.length > LIM ? `<p class="hint">Ещё ${items.length - LIM}. ${more}</p>` : ''}</section>` : '');
  const st = (SM.list || []).filter((s) => gsMatch(q, s.name, s.phone, s.teacher))
    .sort((a, b) => (a.status === 'Выбыл') - (b.status === 'Выбыл') || a.name.localeCompare(b.name, 'ru'));
  const tr = (AR.list || S.d.trials).filter((x) => gsMatch(q, x.name || '', x.phone, x.teacher)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const tk = S.d.tasks.filter((t) => !t.done && gsMatch(q, `${t.title} ${t.leadName || ''}`, (trialOfRef(parseTrialRef(t.leadId)) || {}).phone));
  const html = sec('Ученики', st, (s) => stRow(s, { teacher: true, phone: true, acts: true }).replace(`>${esc(s.name)} `, `>${gsMark(s.name, q)} `), 'Уточните имя или наберите больше цифр телефона.')
    + sec('Пробные', tr, arRow, 'Уточните запрос.')
    + sec('Задачи', tk, (t) => `<div class="row tap" data-act="task" data-id="${esc(t.id)}"><div class="main"><div class="title">${esc(t.title)}</div>
      <div class="meta">${esc([t.leadName, t.due ? dayLabel(t.due.slice(0, 10)) + (t.due.length > 10 ? ', ' + t.due.slice(11, 16) : '') : '', t.owner].filter(Boolean).join(' · '))}</div></div></div>`, '');
  const wait = !SM.list || !AR.list ? `<p class="hint">${SM.loading || AR.loading ? 'Догружаю всех учеников и все пробные — результаты дополнятся.' : ''}</p>` : '';
  return html ? html + wait : `<div class="list">${emptyState(`Ничего не нашлось по «${q}»`, 'search')}</div>${wait}`;
}
function openSearch() {
  if (isTeacher()) return;
  if (!SM.list) smRestore();
  // полные списки — в фоне; загрузку начинаем до первого рисунка, чтобы подпись «Догружаю…» была видна сразу
  const loads = Promise.all([smLoad(false, true), arLoad(false, true)]);
  const sh = openSheet(() => sheetHead('Поиск') + `
    <label class="search gs-box">${ic('search')}<input id="gsq" type="search" placeholder="Имя или телефон" autocomplete="off" enterkeyhint="search" aria-label="Имя или телефон"></label>
    <div id="gsRes" aria-live="polite">${gsResults('')}</div>`, {
    after: (s) => {
      const i = $('#gsq', s.panel);
      let t = 0;
      const upd = () => { const box = $('#gsRes', s.panel); if (box) { box.innerHTML = gsResults(i.value); labelCells(box); } };
      i.oninput = () => { clearTimeout(t); t = setTimeout(upd, 90); };
      i.onkeydown = (e) => { if (e.key === 'Enter') { const first = $('#gsRes [data-act]', s.panel); if (first) first.click(); } };
      s.data.upd = upd;
      setTimeout(() => i.focus(), 60);
    },
  });
  // как придут, результаты дополнятся, поле ввода не трогаем
  loads.then(() => { if (stack.includes(sh) && sh.data.upd) sh.data.upd(); });
}

/** Клавиша P: оплата без поиска ученика — список тех, у кого подошла оплата или есть долг (как в «Сегодня»). */
function payPick() {
  const list = S.d.payments || [];
  if (!list.length) { toast('Сейчас ни у кого не подошла оплата и нет долгов'); return; }
  pick('Оплата', list.map((p) => ({ label: p.name, note: [p.teacher, p.status === 'Долг' ? 'долг' : p.nextDate ? 'оплата ' + ruDate(p.nextDate) : ''].filter(Boolean).join(' · '),
    onPick: () => openPayment(p) })));
}

/**
 * Телефон в любой форме: после ввода приводится к виду «0555 123 456». Если на номер Кыргызстана (+996 и 9 цифр)
 * не похоже — мягкая подсказка под полем, без запрета: бывают иностранные номера. Сервер всё равно хранит номер в одном виде.
 */
const phoneOk = (v) => { const d = normPhone(v); return d.length === 12 && d.startsWith('996'); };
function phoneHint(i, show) {
  let h = i.parentElement.querySelector(':scope > .ph-hint');
  const raw = i.value.replace(/\D/g, '');
  const short = raw.startsWith('996') ? raw.length < 12 : raw.startsWith('0') ? raw.length < 10 : raw.length < 9;
  const msg = !show || !i.value.trim() || phoneOk(i.value) ? ''
    : short ? 'Не хватает цифр: номер — 0 и ещё 9 цифр (0555 123 456) или +996 и 9 цифр'
      : 'Не похоже на номер Кыргызстана — проверьте цифры';
  if (!msg) { if (h) h.remove(); return; }
  if (!h) { h = document.createElement('div'); h.className = 'ph-hint'; h.setAttribute('role', 'status'); i.after(h); }
  h.textContent = msg;
}
document.addEventListener('focusout', (e) => {
  const i = e.target;
  if (!i.matches || !i.matches('input[type="tel"]')) return;
  if (phoneOk(i.value) && prettyPhone(i.value) !== i.value) { i.value = prettyPhone(i.value); i.dispatchEvent(new Event('input', { bubbles: true })); }
  phoneHint(i, true);
});
document.addEventListener('input', (e) => { const i = e.target; if (i.matches && i.matches('input[type="tel"]') && phoneOk(i.value)) phoneHint(i, false); });

/* ============================== Уведомления ============================== */

function toast(msg, o = {}) {
  const box = $('#toast');
  while (box.children.length >= 3) { const old = box.querySelector(':scope > .toast:not(.pending)'); if (!old) break; old.remove(); }
  const el = document.createElement('div');
  el.className = 'toast' + (o.err ? ' err' : '') + (o.pending ? ' pending' : '');
  el.setAttribute('role', o.err ? 'alert' : 'status');
  const icon = o.pending ? '<span class="spinner" aria-hidden="true"></span>' : ic(o.err ? 'alert' : 'check', 2.4);
  el.innerHTML = `<i class="t-ic">${icon}</i><span>${esc(msg)}</span>${o.action ? `<button type="button">${esc(o.action)}</button>` : ''}`;
  let gone = false;
  const hide = () => {
    if (gone) return;
    gone = true;
    el.classList.add('out');
    setTimeout(() => el.remove(), reduced() ? 0 : 240);
  };
  if (o.action) $('button', el).onclick = (e) => { e.stopPropagation(); hide(); o.onAction(); };
  if (!o.pending) el.addEventListener('click', hide);
  box.appendChild(el);
  if (!o.pending) setTimeout(hide, o.ms || (o.action ? 7000 : o.err ? 5000 : 2600));
  return { hide };
}

/* ============================== Запуск ============================== */

function boot() {
  applySkin(lsGet('espada-skin'));
  if (!CFG.demo && !(CFG.api && CFG.key)) return renderLogin();
  addChrome();
  try { const c = JSON.parse(lsGet(cacheKey()) || 'null'); if (c && (c.trials || c.role === 'teacher')) { S.d = c; render({ anim: 'fade' }); } } catch { /* кеш повреждён */ }
  if (!S.d) renderSkeleton();
  load();
  initGestures();
  setTimeout(checkUpdate, 4000);
  if (document.fonts) {
    document.fonts.ready.then(relayoutIndicators);
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', relayoutIndicators);
  }
  let rz = 0;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(relayoutIndicators, 150); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - S.loadedAt > 60000) load(true);
    if (document.visibilityState === 'visible') checkUpdate();
  });
  setInterval(() => { if (document.visibilityState === 'visible') load(true); }, 5 * 60000);
  // правка ещё уходит на сервер — предупредить перед закрытием вкладки
  addEventListener('beforeunload', (e) => { if (writes) { e.preventDefault(); e.returnValue = ''; } });
}
boot();
