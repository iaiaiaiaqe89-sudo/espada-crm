'use strict';
/*
 * Вкладка «Директор»: финансы, расходы, зарплаты, преподаватели и рост центра.
 * Видна только директору (CONFIG.DIRECTORS на сервере). Данные — действие 'dir': сервер отдаёт списки
 * из таблицы «Эспада — Финансы» и «Базы», а все итоги по месяцам считаются здесь.
 */

const DR = { data: null, at: 0, loading: false, err: '', sec: '', month: '' }; // sec берём из памяти при первом показе
const DR_SECS = [['over', 'Обзор'], ['fin', 'Финансы'], ['team', 'Преподаватели'], ['grow', 'Рост']];
const DR_ZP_CAT = 'ЗП преподавателей';
const isDirector = () => !!(S.d && S.d.director) && !isTeacher();

const drCacheKey = () => cacheKey() + '-dir';
function drRestore() {
  if (DR.data) return;
  try { const c = JSON.parse(lsGet(drCacheKey()) || 'null'); if (c && c.income) DR.data = c; } catch { /* кеш повреждён */ }
}
async function drLoad(force, bg) {
  if (DR.loading || !isDirector()) return;
  if (!force && !bg && DR.at && Date.now() - DR.at < 3 * 60000) return;
  DR.loading = true; DR.err = '';
  S.busy++; updBusy();
  let again = false;
  try {
    // Cloudflare — мгновенно по таблицам; сверку «Базы» (новые оплаты, ученики) делает Apps Script:
    // по «Обновить», после правок и раз в 20 минут в фоне
    const slow = bg || !DR.data || !!force || !!DR.dirty;
    const d = await call('dir', { fresh: !!force || !!DR.dirty }, { slow });
    if (d.__fast && DR.data) {
      ['start', 'finUrl', 'seen'].forEach((k) => { if (!(k in d)) d[k] = DR.data[k]; });
      again = Date.now() - (DR.fullAt || 0) > 20 * 60000;
    } else DR.fullAt = Date.now();
    DR.data = d;
    DR.at = Date.now(); DR.dirty = false;
    lsSet(drCacheKey(), JSON.stringify(DR.data));
  } catch (e) {
    DR.err = e.message;
    if (DR.data) toast(e.message, { err: true });
  } finally {
    DR.loading = false;
    S.busy--; updBusy();
  }
  if (S.view === 'dir') render();
  rerenderSheets();
  if (again) setTimeout(() => drLoad(false, true), 1500);
}
/** Изменение на сервере: ответ подменяет нужные списки (расходы, цели, ЗП…). */
async function drRun(action, payload) {
  S.busy++; updBusy();
  try {
    const r = await call(action, payload);
    Object.assign(DR.data, r);
    lsSet(drCacheKey(), JSON.stringify(DR.data));
    if (S.view === 'dir') render();
    return r;
  } catch (e) {
    toast(e.message, { err: true });
    throw e;
  } finally {
    S.busy--; updBusy();
  }
}

/* ---------- Месяцы и суммы ---------- */

const curYM = () => todayS().slice(0, 7);
const shiftYM = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
const ymShort = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MON[m - 1]} ${String(y).slice(2)}`; };
const som = (n) => `${money(Math.round(n)).replace(/ /g, '\u00a0')}\u00a0сом`; // сумма не разрывается переносом
/** 378 000 → «378 тыс», 1 250 000 → «1,25 млн» — для плиток. */
const kSom = (n) => {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 1e6) return s + (a / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '\u00a0млн';
  if (a >= 1e4) return s + Math.round(a / 1e3).toLocaleString('ru-RU') + '\u00a0тыс';
  return s + money(a);
};
const sumBy = (list, f) => list.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const payday = (w) => addDays(w, 6); // ЗП за неделю выплачивают в воскресенье
const startYM = () => (DR.data ? DR.data.start.slice(0, 7) : curYM());
/** 'before' — месяц до начала учёта, 'partial' — учёт начался посреди месяца. */
function drPhase(ym) {
  const st = DR.data ? DR.data.start : todayS();
  if (ym < st.slice(0, 7)) return 'before';
  if (ym === st.slice(0, 7) && st.slice(8) !== '01') return 'partial';
  return '';
}
const drTrials = () => (DR.data ? DR.data.trials : []);
const liveSt = () => (DR.data ? DR.data.students.filter((s) => s.st !== 'Выбыл') : []);
const isLeft = (e) => e === 'Выбыл' || e === 'Удалён из «Базы»';
const isNew = (e) => e === 'Новый ученик' || e === 'Вернулся';

/** Всё о месяце: деньги, ЗП, ученики, пробные. */
function drMonth(ym) {
  const d = DR.data;
  const inM = (x) => x.slice(0, 7) === ym;
  const inc = d.income.filter((x) => inM(x.d));
  const exp = d.expenses.filter((x) => inM(x.d));
  const zp = d.zp.filter((x) => inM(payday(x.w)));
  const byCat = {};
  exp.forEach((x) => { byCat[x.c] = (byCat[x.c] || 0) + x.s; });
  const incT = {}, zpT = {};
  inc.forEach((x) => { incT[x.t] = (incT[x.t] || 0) + x.s; });
  zp.forEach((x) => { zpT[x.t] = (zpT[x.t] || 0) + x.total; });
  const moves = d.moves.filter((x) => inM(x.d));
  const trials = drTrials().filter((x) => inM(x.date));
  const income = sumBy(inc, (x) => x.s), expSum = sumBy(exp, (x) => x.s), zpSum = sumBy(zp, (x) => x.total);
  let students = null;
  if (ym === curYM()) students = liveSt().length;
  else { const last = d.days.filter((x) => inM(x.d)).pop(); if (last) students = last.st; }
  return {
    ym, inc, exp, zp, byCat, incT, zpT, income, expSum, zpSum,
    zpPaid: sumBy(zp.filter((x) => x.paid), (x) => x.total),
    cost: expSum + zpSum, profit: income - expSum - zpSum,
    pays: inc.filter((x) => x.s > 0).length,
    newSt: moves.filter((x) => isNew(x.e)).length, left: moves.filter((x) => isLeft(x.e)).length, moves,
    tr: arStats(trials), trials, students, phase: drPhase(ym),
  };
}
/** Полоса как в отчёте по пробным, но сумма — деньгами. */
function drBar(label, val, total, cls, sub, o = {}) {
  const w = total ? Math.max(val > 0 ? 2 : 0, Math.round((val / total) * 100)) : 0;
  return `<div class="ar-bar"><div class="ar-bl"><span>${esc(label)}</span><b>${o.unit ? val : money(val)}</b><small>${o.unit || pctS(pctOf(val, total))}</small></div>
    <div class="ar-track"><i class="${cls || ''}" style="width:${Math.min(100, w)}%"></i></div>${sub ? `<div class="ar-sub">${sub}</div>` : ''}</div>`;
}
const pctChange = (a, b) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null);
const deltaTxt = (a, b, phaseB) => {
  if (phaseB === 'before') return '';
  const p = pctChange(a, b);
  return p == null || !isFinite(p) ? '' : ` · ${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}%`;
};

/* ---------- Требует внимания ---------- */

function drAlerts() {
  const d = DR.data, out = [];
  const t = todayS(), now = nowS(), ym = curYM();
  const live = liveSt();
  const debtors = live.filter((s) => s.debt > 0);
  if (debtors.length) out.push({ lvl: 'red', ic: 'wallet', title: `Долги учеников: ${som(sumBy(debtors, (s) => s.debt))}`,
    meta: `${debtors.length} ${plural(debtors.length, ['ученик', 'ученика', 'учеников'])}`, go: 'students:due' });
  const ended = live.filter((s) => s.ps === 'Закончился');
  if (ended.length) out.push({ lvl: 'amber', ic: 'clock', title: `Абонемент закончился, не продлили: ${ended.length}`,
    meta: ended.slice(0, 4).map((s) => `${s.n} (${s.t})`).join(', ') + (ended.length > 4 ? '…' : ''), go: 'students:due' });
  const unpaid = d.zp.filter((x) => payday(x.w) < t && !x.paid && x.total > 0);
  if (unpaid.length) out.push({ lvl: 'red', ic: 'wallet', title: `ЗП не отмечена выплаченной: ${som(sumBy(unpaid, (x) => x.total))}`,
    meta: [...new Set(unpaid.map((x) => x.t))].join(', '), go: 'fin:dr-zp' });
  const noRes = trialsNoResult();
  if (noRes.length) out.push({ lvl: 'amber', ic: 'trial', title: `Пробные без итога: ${noRes.length}`,
    meta: [...new Set(noRes.map((x) => x.teacher))].join(', '), go: 'trials:—' });
  const late = openTasks().filter((x) => x.due && x.due < now);
  if (late.length) {
    const by = {};
    late.forEach((x) => { const o = x.owner || 'без ответственного'; by[o] = (by[o] || 0) + 1; });
    out.push({ lvl: 'amber', ic: 'tasks', title: `Просроченные задачи команды: ${late.length}`,
      meta: Object.entries(by).map(([o, n]) => `${o} — ${n}`).join(', '), go: 'tasks:all' });
  }
  // цели месяца отстают от темпа
  const g = d.goals[ym];
  if (g) {
    const m = drMonth(ym);
    const days = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate();
    const pace = Number(t.slice(8)) / days;
    const lag = [['income', 'поступления', m.income], ['newSt', 'новые ученики', m.newSt], ['trials', 'пробные', m.tr.booked]]
      .filter(([k, , v]) => g[k] > 0 && v / g[k] < pace - 0.15)
      .map(([k, l, v]) => `${l} ${Math.round((v / g[k]) * 100)}%`);
    if (lag.length) out.push({ lvl: 'amber', ic: 'alert', title: 'Цели месяца отстают от темпа',
      meta: `${lag.join(', ')} — а прошло ${Math.round(pace * 100)}% месяца`, go: 'over:dr-goals' });
  }
  // низкая конверсия за 30 дней
  const from = addDays(t, -30);
  const recent = drTrials().filter((x) => x.date >= from && x.date <= t);
  const weak = d.teachers.map((tc) => [tc, arStats(recent.filter((x) => x.teacher === tc))])
    .filter(([, s]) => s.judged >= 5 && s.pct != null && s.pct < 25);
  if (weak.length) out.push({ lvl: 'amber', ic: 'trial', title: 'Низкая конверсия пробных за 30 дней',
    meta: weak.map(([tc, s]) => `${tc} — ${s.pct}% (${s.won} из ${s.judged})`).join(', '), go: 'team' });
  if (Number(t.slice(8)) > 3 && !d.expenses.some((x) => x.d.slice(0, 7) === ym)) {
    out.push({ lvl: 'info', ic: 'edit', title: 'Расходы за этот месяц ещё не внесены', meta: 'Аренда, реклама, коммунальные — «+ Расход»', go: 'newExp' });
  }
  const soonPay = live.filter((s) => s.ps === 'Продлить');
  if (soonPay.length) out.push({ lvl: 'info', ic: 'wallet', title: `Скоро продление: ${soonPay.length} ${plural(soonPay.length, ['ученик', 'ученика', 'учеников'])}`,
    meta: `ожидается около ${som(sumBy(soonPay, (s) => s.price))}`, go: 'students:due' });
  const free = d.load.filter((x) => x.free >= 6).sort((a, b) => b.free - a.free);
  if (free.length) out.push({ lvl: 'info', ic: 'users', title: 'Есть свободные часы — можно записывать пробные',
    meta: free.map((x) => `${x.t} — ${x.free} ч/нед`).join(', '), go: 'grow:dr-free' });
  const quiet = d.teachers.filter((tc) => !d.seen[tc] || d.seen[tc].slice(0, 10) < addDays(t, -7));
  if (quiet.length) out.push({ lvl: 'info', ic: 'user', title: 'Давно не заходили в кабинет', meta: quiet.join(', '), go: 'more' });
  return out;
}

/* ---------- Экран ---------- */

function drStat(val, label, warn, cls = '') {
  return `<div class="stat ${warn ? 'warn' : ''} ${cls}"><b>${val}</b><span>${label}</span></div>`;
}
function drMonthPick() {
  const ym = DR.month, cur = curYM();
  return `<div class="dr-month">
    <button type="button" class="icon-btn dr-prev" data-act="drMonth" data-v="-1" aria-label="Предыдущий месяц">${ic('chev', 2.4)}</button>
    <b>${esc(monthTitle(ym))}</b>
    <button type="button" class="icon-btn dr-next" data-act="drMonth" data-v="1" aria-label="Следующий месяц" ${ym >= cur ? 'disabled' : ''}>${ic('chev', 2.4)}</button>
  </div>`;
}
function drPhaseNote(m) {
  if (!m.phase) return '';
  const st = ddmm(DR.data.start);
  return `<div class="warnbox dr-note">${m.phase === 'before'
    ? `Учёт в CRM ведётся с ${st}. За этот месяц видны только поступления, восстановленные по «Базе» (последняя оплата каждого ученика), — данные неполные; расходов и ЗП нет.`
    : `Учёт в CRM начался ${st}. Поступления до этой даты восстановлены по «Базе»; расходы и ЗП — с ${st}.`}</div>`;
}

function viewDir() {
  if (!isDirector()) return `<section class="section"><div class="list">${emptyState('Эта вкладка — только для директора', 'alert')}</div></section>`;
  drRestore();
  drLoad();
  if (!DR.month) DR.month = curYM();
  if (!DR.sec) DR.sec = DR_SECS.some(([v]) => v === lsGet('espada-dir-sec')) ? lsGet('espada-dir-sec') : 'over';
  const d = DR.data;
  const tabs = `<div class="toolbar dr-bar">
      <div class="seg t-status dr-secs">${DR_SECS.map(([v, l]) => `<button type="button" class="chip-btn ${DR.sec === v ? 'on' : ''}" data-act="drSec" data-v="${v}">${l}</button>`).join('')}</div>
      ${DR.sec === 'grow' ? '' : drMonthPick()}
    </div>`;
  if (!d) {
    return tabs + `<section class="section"><div class="list">${DR.err ? emptyState(DR.err, 'alert') + `<div class="actions" style="padding:0 14px 14px"><button class="btn" data-act="drReload">Попробовать снова</button></div>`
      : loadingState('Собираю финансы и показатели… В первый раз — до минуты: создаётся таблица «Эспада — Финансы»')}</div></section>`;
  }
  const body = { over: drOverview, fin: drFinance, team: drTeam, grow: drGrow }[DR.sec] || drOverview;
  return tabs + body();
}

/* Обзор */
function drOverview() {
  const ym = DR.month, m = drMonth(ym), pm = drMonth(shiftYM(ym, -1));
  const isCur = ym === curYM();
  const stats = `<div class="hello dr-hello">
    ${drStat(kSom(m.income), 'поступления' + deltaTxt(m.income, pm.income, pm.phase))}
    ${drStat(kSom(m.cost), 'расходы и ЗП' + deltaTxt(m.cost, pm.cost, pm.phase))}
    ${drStat(kSom(m.profit), m.profit < 0 ? 'убыток' : 'прибыль', m.profit < 0)}
    ${drStat(m.students == null ? '—' : m.students, isCur ? plural(m.students || 0, ['учится', 'учатся', 'учатся']) : 'учились в конце')}
  </div>`;
  const alerts = isCur ? drAlerts() : [];
  const lvlIc = { red: 'alert', amber: 'clock', info: 'check' };
  const attention = isCur ? tSec('Требует внимания', alerts.filter((a) => a.lvl !== 'info').length || null, `<div class="list">${alerts.length
    ? alerts.map((a) => `<div class="row tap dr-alert ${a.lvl}" data-act="dirGo" data-v="${esc(a.go)}">
        <span class="dr-dot">${ic(a.ic || lvlIc[a.lvl], 2.2)}</span>
        <div class="main"><div class="title">${esc(a.title)}</div>${a.meta ? `<div class="meta">${esc(a.meta)}</div>` : ''}</div>
        <span class="dr-go">${ic('chev', 2.4)}</span></div>`).join('')
    : emptyState('Всё под контролем')}</div>`) : '';

  const g = DR.data.goals[ym] || {};
  const hasGoal = ['income', 'newSt', 'trials', 'students'].some((k) => g[k] > 0);
  const goalBar = (label, v, target, fmt) => {
    if (!(target > 0)) return '';
    const p = Math.round((v / target) * 100);
    return `<div class="ar-bar"><div class="ar-bl"><span>${esc(label)}</span><b>${fmt(v)}</b><small>из ${fmt(target)}</small></div>
      <div class="ar-track"><i class="${p >= 100 ? 'green' : ''}" style="width:${Math.min(100, Math.max(v > 0 ? 2 : 0, p))}%"></i></div>
      <div class="ar-sub">${p}%</div></div>`;
  };
  const goals = `<section class="section" id="dr-goals"><div class="section-h"><h2>Цели на ${esc(monthTitle(ym).toLowerCase())}</h2>
      <button type="button" class="link-btn" data-act="drGoals">${ic('edit', 2)}${hasGoal ? 'Изменить' : 'Поставить'}</button></div>
    <div class="list">${hasGoal ? [
      goalBar('Поступления', m.income, g.income, (x) => kSom(x)),
      goalBar('Новые ученики', m.newSt, g.newSt, (x) => x),
      goalBar('Пробные', m.tr.booked, g.trials, (x) => x),
      goalBar('Учатся', m.students || 0, g.students, (x) => x),
    ].join('') : emptyState('Целей на этот месяц нет — поставьте, и здесь будет видно, успеваете ли', 'edit')}</div></section>`;

  const kv = (k, v) => `<div class="k">${k}</div><div>${v}</div>`;
  const live = liveSt();
  const numbers = tSec('Месяц в цифрах', null, `<div class="list kv dr-kv">
    ${kv('Оплат', `${m.pays}${m.pays ? ` · в среднем ${som(m.income / m.pays)}` : ''}`)}
    ${kv('Новые ученики', `${m.newSt}${m.phase === 'before' ? ' (учёт с ' + ddmm(DR.data.start) + ')' : ''}`)}
    ${kv('Выбыли', m.left)}
    ${kv('Пробные', `${m.tr.booked} · записались ${m.tr.won}${m.tr.pct != null ? ` (${m.tr.pct}%)` : ''}`)}
    ${kv('ЗП преподавателей', `${som(m.zpSum)}${m.zpSum ? ` · выплачено ${som(m.zpPaid)}` : ''}`)}
    ${isCur ? kv('Долги учеников', som(sumBy(live, (s) => Math.max(0, s.debt)))) : ''}
    ${isCur ? kv('В заморозке', live.filter((s) => s.st === 'Заморозка').length) : ''}
  </div>`);

  const months = [];
  for (let i = 5; i >= 0; i--) { const x = drMonth(shiftYM(ym, -i)); if (x.income || x.cost || x.phase !== 'before' || !i) months.push(x); }
  const trend = tSec('Последние 6 месяцев', null, `<div class="list ar-scroll"><table class="table ar-table dr-table">
    <thead><tr><th>Месяц</th><th>Поступления</th><th>Расходы и ЗП</th><th>Прибыль</th></tr></thead>
    <tbody>${months.map((x) => `<tr class="tap ${x.ym === ym ? 'on' : ''}" data-act="drSetMonth" data-v="${x.ym}"><td>${esc(ymShort(x.ym))}${x.phase === 'before' ? '*' : ''}</td>
      <td>${money(x.income)}</td><td>${x.phase === 'before' ? '—' : money(x.cost)}</td><td class="${x.profit < 0 ? 'neg' : ''}">${x.phase === 'before' ? '—' : money(x.profit)}</td></tr>`).join('')}</tbody></table></div>`);

  return stats + drPhaseNote(m) + `<div class="t-cols dr-cols">
      <div>${attention}${goals}</div>
      <div>${numbers}${trend}</div>
    </div>
    <p class="hint">Поступления CRM находит сама: раз в час сверяет «Базу учеников» — оплаты из приложения, кабинета и таблицы. Расходы — то, что вы внесли через «+ Расход», плюс постоянные расходы. ЗП преподавателей — с листа «Зарплаты» по неделям (неделя относится к месяцу своего воскресенья). * — месяц до начала учёта.</p>`;
}

/* Финансы */
function drFinance() {
  const d = DR.data, ym = DR.month, m = drMonth(ym);
  const stats = `<div class="hello dr-hello">
    ${drStat(kSom(m.income), 'поступления')}
    ${drStat(kSom(m.expSum), 'расходы')}
    ${drStat(kSom(m.zpSum), 'ЗП преподавателей')}
    ${drStat(kSom(m.profit), m.profit < 0 ? 'убыток' : 'прибыль', m.profit < 0)}
  </div>`;
  const kv = (k, v, cls = '') => `<div class="k">${k}</div><div class="${cls}">${v}</div>`;
  const margin = m.income ? Math.round((m.profit / m.income) * 100) : null;
  const summary = tSec('Итог месяца', null, `<div class="list kv dr-kv">
    ${kv('Поступления', som(m.income))}
    ${kv('− Расходы', som(m.expSum))}
    ${kv('− ЗП преп.', som(m.zpSum) + (m.zpSum ? ` <small class="muted">выплачено ${money(m.zpPaid)}</small>` : ''))}
    ${kv('= Прибыль', `<b>${som(m.profit)}</b>${margin != null ? ` <small class="muted">${margin}% от поступлений</small>` : ''}`, m.profit < 0 ? 'neg' : '')}
  </div>`);
  const cats = Object.entries(m.byCat);
  if (m.zpSum) cats.push([DR_ZP_CAT, m.zpSum]);
  cats.sort((a, b) => b[1] - a[1]);
  const catBars = tSec('Расходы по статьям', m.cost ? money(m.cost) : null, `<div class="list">${cats.length
    ? cats.map(([c, s]) => drBar(c, s, m.cost, c === DR_ZP_CAT ? 'amber' : '')).join('')
    : emptyState('Расходов за месяц нет', 'wallet')}</div>`);
  const incT = Object.entries(m.incT).sort((a, b) => b[1] - a[1]);
  const incBars = tSec('Поступления по преподавателям', m.income ? money(m.income) : null, `<div class="list">${incT.length
    ? incT.map(([tc, s]) => drBar(tc, s, m.income, 'green')).join('')
    : emptyState('Поступлений за месяц нет', 'wallet')}</div>`);
  const actions = `<div class="ar-actions">
    <button type="button" class="btn" data-act="drCopy">${ic('check', 2.2)}Скопировать отчёт</button>
    <button type="button" class="btn" data-act="drCsv">${ic('table', 2)}Скачать таблицу</button>
    <button type="button" class="btn" data-act="open" data-url="${esc(d.finUrl || '')}">${ic('table', 2)}Открыть «Финансы»</button>
  </div>`;

  const expRows = [...m.exp].sort((a, b) => (a.d < b.d ? 1 : -1)).map((x) => `<div class="row tap dr-exp" data-act="drExp" data-id="${esc(x.id)}">
      <div class="main"><div class="title">${esc(x.c)}${x.rec ? ' <span class="pill">постоянный</span>' : ''}</div>
        <div class="meta">${esc(ddmm(x.d))}${x.m ? ' · ' + esc(x.m) : ''}${x.who && x.who !== 'авто' ? ' · ' + esc(x.who) : ''}</div></div>
      <b class="dr-sum">${money(x.s)}</b></div>`).join('');
  const expenses = tSec('Расходы', m.exp.length || null, `<div class="list">${expRows || emptyState('Расходов за месяц ещё нет', 'wallet')}</div>`,
    `<button type="button" class="link-btn" data-act="drNewExp">${ic('plus', 2.4)}Расход</button>`);

  // ЗП по неделям месяца
  const weeks = [...new Set(m.zp.map((x) => x.w))].sort().reverse();
  const zpBody = weeks.length ? weeks.map((w) => {
    const rows = m.zp.filter((x) => x.w === w && (x.total || x.acc));
    const open = payday(w) >= todayS();
    // неделя, где всё выплачено, свёрнута в одну строку — раскрывается нажатием
    const done = !open && rows.every((x) => x.paid);
    const folded = done && !S.expanded['drw' + w];
    const head = `<div class="dr-week-h ${done ? 'tap' : ''}" ${done ? `data-act="drWeek" data-w="${esc(w)}"` : ''}>${esc(ddmm(w))} — ${esc(ddmm(payday(w)))}
        ${open ? ' <span class="pill amber">идёт неделя</span>' : done ? ` <span class="pill green">${ic('check', 3)} выплачено</span>` : ''}
        <span class="muted">${money(sumBy(rows, (x) => x.total))}</span>${done ? `<span class="dr-fold ${folded ? '' : 'open'}">${ic('chev', 2.4)}</span>` : ''}</div>`;
    if (folded) return `<div class="dr-week">${head}</div>`;
    return `<div class="dr-week">${head}
      ${rows.map((x) => `<div class="row dr-zp-row">
        <div class="main"><div class="title">${esc(x.t)}</div>
          <div class="meta">${esc(x.sch || '')}${/^вручную/.test(x.sch || '') && x.paid ? ` · выплачено ${esc(ddmm(x.paid))}` : ''}${x.l ? ` · уроков ${x.l}` : ''}${x.tr ? ` · за пробные ${money(x.tr)}` : ''}${x.corr ? ` · корр. ${money(x.corr)}` : ''}</div></div>
        <b class="dr-sum">${money(x.total)}</b>
        ${x.paid
          ? `<button type="button" class="btn ok dr-paid" data-act="drPaid" data-row="${x.row || ''}" data-w="${esc(x.w)}" data-t="${esc(x.t)}" data-v="0" title="Отметил(а): ${esc(x.by)}">${ic('check', 2.6)}${esc(ddmm(x.paid).slice(0, 5))}</button>`
          : `<button type="button" class="btn ${open ? '' : 'primary'} dr-paid" data-act="drPaid" data-row="${x.row || ''}" data-w="${esc(x.w)}" data-t="${esc(x.t)}" data-v="1" ${x.total > 0 ? '' : 'disabled'}>Выплачено</button>`}
      </div>`).join('')}</div>`;
  }).join('') : emptyState('ЗП за этот месяц пока нет. Прошлые выплаты, которых нет в CRM, внесите кнопкой «+ Выплата»', 'wallet');
  const zp = `<section class="section" id="dr-zp"><div class="section-h"><h2>Зарплаты преподавателей</h2>${m.zpSum ? `<span class="count">${money(m.zpSum)}</span>` : ''}
      <button type="button" class="link-btn" data-act="drZpAdd">${ic('plus', 2.4)}Выплата</button></div>
    <div class="list">${zpBody}</div></section>`;

  const recRows = d.recurring.map((x) => `<div class="row tap ${x.on ? '' : 'done'}" data-act="drRec" data-id="${esc(x.id)}">
      <div class="main"><div class="title">${esc(x.c)}${x.on ? '' : ' <span class="pill">на паузе</span>'}</div>
        <div class="meta">каждый месяц ${x.day}-го${x.m ? ' · ' + esc(x.m) : ''}</div></div>
      <b class="dr-sum">${money(x.s)}</b></div>`).join('');
  const recurring = tSec('Постоянные расходы', d.recurring.length ? money(sumBy(d.recurring.filter((x) => x.on), (x) => x.s)) + ' в мес.' : null,
    `<div class="list">${recRows || emptyState('Аренда, ЗП администрации, интернет — добавьте один раз, и они будут записываться сами каждый месяц', 'clock')}</div>`,
    `<button type="button" class="link-btn" data-act="drNewRec">${ic('plus', 2.4)}Добавить</button>`);

  const months = [];
  for (let i = 11; i >= 0; i--) {
    const x = drMonth(shiftYM(curYM(), -i));
    if (x.income || x.cost || i < 3) months.push(x);
  }
  const table = tSec('По месяцам', null, `<div class="list ar-scroll"><table class="table ar-table dr-table">
    <thead><tr><th>Месяц</th><th>Поступления</th><th>Расходы</th><th>ЗП</th><th>Прибыль</th></tr></thead>
    <tbody>${months.map((x) => `<tr class="tap ${x.ym === ym ? 'on' : ''}" data-act="drSetMonth" data-v="${x.ym}"><td>${esc(ymShort(x.ym))}${x.phase === 'before' ? '*' : ''}</td>
      <td>${money(x.income)}</td><td>${x.phase === 'before' ? '—' : money(x.expSum)}</td><td>${x.phase === 'before' ? '—' : money(x.zpSum)}</td>
      <td class="${x.profit < 0 ? 'neg' : ''}">${x.phase === 'before' ? '—' : money(x.profit)}</td></tr>`).join('')}</tbody></table></div>`);

  return stats + drPhaseNote(m) + `<div class="t-cols dr-cols">
      <div>${summary}${catBars}${incBars}${actions}</div>
      <div>${expenses}${zp}${recurring}${table}</div>
    </div>
    <p class="hint">Все записи хранятся в закрытой таблице «Эспада — Финансы» — её видит только владелец аккаунта. «Выплачено» у зарплаты записывает выплату и в журнал на листе «Зарплаты» — преподаватель увидит её в своём кабинете.</p>`;
}

/* Преподаватели */
function drTeam() {
  const d = DR.data, ym = DR.month, m = drMonth(ym);
  const isCur = ym === curYM();
  const rows = d.teachers.map((tc) => {
    const st = d.students.filter((s) => s.t === tc);
    const live = st.filter((s) => s.st !== 'Выбыл');
    const ld = d.load.find((x) => x.t === tc) || {};
    const busy = (ld.ind || 0) + (ld.pair || 0) + (ld.grFree || 0) + (ld.grFull || 0);
    const loadPct = busy + (ld.free || 0) ? Math.round((busy / (busy + (ld.free || 0))) * 100) : null;
    const tr = arStats(m.trials.filter((x) => x.teacher === tc));
    const inc = m.incT[tc] || 0, zp = m.zpT[tc] || 0;
    return { tc, live: live.length, fr: live.filter((s) => s.st === 'Заморозка').length, loadPct, free: ld.free || 0, tr, inc, zp,
      debt: sumBy(live, (s) => Math.max(0, s.debt)), left: m.moves.filter((x) => x.t === tc && isLeft(x.e)).length,
      newSt: m.moves.filter((x) => x.t === tc && isNew(x.e)).length, seen: d.seen[tc] || '' };
  }).sort((a, b) => b.inc - a.inc || b.live - a.live);
  const tot = (f) => sumBy(rows, f);
  const totTr = arStats(m.trials);
  const table = `<div class="list ar-scroll"><table class="table ar-table dr-table dr-team">
    <thead><tr><th>Преподаватель</th><th>Учатся</th>${isCur ? '<th>Загрузка</th><th>Своб. ч</th>' : ''}<th>Новые</th><th>Выбыли</th><th>Пробных</th><th>Конв.</th>
      <th>Поступления</th><th>ЗП</th><th>Разница</th>${isCur ? '<th>Долг</th><th>Вход</th>' : ''}</tr></thead>
    <tbody>${rows.map((r) => `<tr class="tap" data-act="openCab" data-name="${esc(r.tc)}"><td>${esc(r.tc)}</td>
      <td>${r.live}${r.fr ? ` <small class="muted">❄${r.fr}</small>` : ''}</td>
      ${isCur ? `<td>${r.loadPct == null ? '—' : r.loadPct + '%'}</td><td>${r.free}</td>` : ''}
      <td>${r.newSt}</td><td class="${r.left ? 'neg' : ''}">${r.left}</td>
      <td>${r.tr.booked}</td><td class="${r.tr.pct != null && r.tr.judged >= 5 && r.tr.pct < 25 ? 'neg' : ''}">${pctS(r.tr.pct)}</td>
      <td>${money(r.inc)}</td><td>${money(r.zp)}</td><td class="${r.inc - r.zp < 0 ? 'neg' : ''}">${money(r.inc - r.zp)}</td>
      ${isCur ? `<td class="${r.debt ? 'neg' : ''}">${money(r.debt)}</td><td>${r.seen ? esc(dayLabel(r.seen.slice(0, 10))) : '—'}</td>` : ''}</tr>`).join('')}</tbody>
    <tfoot><tr><td>Итого</td><td>${tot((r) => r.live)}</td>${isCur ? `<td></td><td>${tot((r) => r.free)}</td>` : ''}<td>${tot((r) => r.newSt)}</td><td>${tot((r) => r.left)}</td>
      <td>${totTr.booked}</td><td>${pctS(totTr.pct)}</td><td>${money(tot((r) => r.inc))}</td><td>${money(tot((r) => r.zp))}</td>
      <td>${money(tot((r) => r.inc - r.zp))}</td>${isCur ? `<td>${money(tot((r) => r.debt))}</td><td></td>` : ''}</tr></tfoot></table></div>`;
  return drPhaseNote(m) + tSec(`Преподаватели — ${esc(monthTitle(ym).toLowerCase())}`, rows.length, table)
    + `<p class="hint">Нажмите на строку — откроется кабинет преподавателя. «Загрузка» — занятые часы из всех рабочих часов недели по «Расписанию», «Своб. ч» — свободные рабочие часы в неделю.
      «Поступления» — оплаты его учеников за месяц, «ЗП» — начислено за недели месяца, «Разница» — сколько остаётся центру до общих расходов.
      «Новые» и «Выбыли» CRM отмечает сама при сверке «Базы» (с ${esc(ddmm(d.start))}). «Конв.» — записались из пробных с итогом. Красным — конверсия ниже 25% (от 5 пробных), долги и выбывшие.</p>`;
}

/* Рост */
function drGrow() {
  const d = DR.data, ym = curYM(), m = drMonth(ym);
  const live = liveSt();
  const stats = `<div class="hello dr-hello">
    ${drStat(live.length, plural(live.length, ['учится', 'учатся', 'учатся']))}
    ${drStat(m.newSt, 'новых за месяц')}
    ${drStat(m.left, 'выбыли за месяц', m.left > m.newSt)}
    ${drStat(pctS(m.tr.pct), 'конверсия пробных')}
  </div>`;
  const funnel = tSec(`Воронка — ${esc(monthTitle(ym).toLowerCase())}`, null, `<div class="list">
    ${arBar('Пробных назначено', m.tr.booked, m.tr.booked, '', '', m.tr.moved ? `и ${m.tr.moved} ${plural(m.tr.moved, ['перенос', 'переноса', 'переносов'])}` : '')}
    ${arBar('Пришли', m.tr.came, m.tr.booked, 'green', '', `явка ${pctS(m.tr.show)}`)}
    ${arBar('Записались', m.tr.won, m.tr.booked, 'green', '', `${pctS(m.tr.pctCame)} из пришедших`)}
    ${arBar('Новые в «Базе»', m.newSt, Math.max(m.tr.booked, m.newSt), 'green', '', 'все новые ученики месяца, не только с пробных')}
    ${arBar('Выбыли', m.left, Math.max(m.tr.booked, m.left, 1), 'red')}
  </div>`);
  const loads = [...d.load].sort((a, b) => b.free - a.free);
  const maxFree = Math.max(1, ...loads.map((x) => x.free));
  const free = `<section class="section" id="dr-free"><div class="section-h"><h2>Свободные рабочие часы в неделю</h2><span class="count">${sumBy(loads, (x) => x.free)}</span></div>
    <div class="list">${loads.length ? loads.map((x) => drBar(x.t, x.free, maxFree, x.free >= 6 ? 'green' : 'muted', '', { unit: 'ч/нед' })).join('')
      : emptyState('Нет данных «Расписания»', 'users')}</div></section>`;
  const rows = [];
  for (let i = 11; i >= 0; i--) {
    const x = drMonth(shiftYM(ym, -i));
    if (x.tr.all || x.newSt || x.left || x.students != null || i < 3) rows.push(x);
  }
  const table = tSec('По месяцам', null, `<div class="list ar-scroll"><table class="table ar-table dr-table">
    <thead><tr><th>Месяц</th><th>Пробных</th><th>Записались</th><th>Конв.</th><th>Новые</th><th>Выбыли</th><th>Учатся</th></tr></thead>
    <tbody>${rows.map((x) => `<tr><td>${esc(ymShort(x.ym))}</td><td>${x.tr.booked}</td><td>${x.tr.won}</td><td>${pctS(x.tr.pct)}</td>
      <td>${x.phase === 'before' ? '—' : x.newSt}</td><td>${x.phase === 'before' ? '—' : x.left}</td><td>${x.students == null ? '—' : x.students}</td></tr>`).join('')}</tbody></table></div>`);
  // по формату — что растёт
  const byF = ['Группа', 'Пара', 'Инд'].map((f) => [f, live.filter((s) => s.f === f).length]);
  const formats = tSec('Учатся по формату', null, `<div class="list">${byF.map(([f, n]) => arBar(f, n, live.length, 'green')).join('')}</div>`);
  return stats + `<div class="t-cols dr-cols">
      <div>${table}${free}</div>
      <div>${funnel}${formats}</div>
    </div>
    <p class="hint">Пробные — из листа «Пробные» за всё время. «Новые» и «Выбыли» CRM отмечает сама, сверяя «Базу учеников» раз в час, с ${esc(ddmm(d.start))}; «Учатся» по месяцам — число на конец месяца (тоже с начала учёта).</p>`;
}

/* ---------- Формы ---------- */

function openExpense(x) {
  const cats = (DR.data && DR.data.cats) || [];
  openSheet((sh) => sheetHead(x ? 'Расход' : 'Новый расход') + `
    <div class="field"><label for="e-sum">Сумма, сом</label>
      <input class="input" id="e-sum" type="number" inputmode="numeric" min="1" value="${x ? x.s : ''}" placeholder="0"></div>
    <div class="field"><span class="lbl">Статья</span><div class="chips">${radios('cat', [...cats, ['__new', 'Другая…']], x ? x.c : '')}</div>
      <input class="input hidden" id="e-cat" placeholder="Название новой статьи" style="margin-top:8px" autocomplete="off"></div>
    <div class="field"><label for="e-date">Дата</label><input class="input" id="e-date" type="date" value="${x ? x.d : todayS()}"></div>
    <div class="field"><label for="e-com">Комментарий</label><input class="input" id="e-com" value="${esc(x ? x.m : '')}" placeholder="Например: аренда за декабрь" autocomplete="off"></div>
    ${x && x.rec ? '<p class="hint">Записан сам из «Постоянных расходов». Если удалить — в этом месяце он больше не появится.</p>' : ''}
    <div class="sheet-foot ${x ? 'btn-row' : ''}">${x ? `<button class="btn lg danger" id="e-del">${ic('trash', 2)}Удалить</button>` : ''}
      <button class="btn primary lg" id="e-save">Сохранить</button></div>`, {
    after: (sh) => {
      const p = sh.panel;
      const other = $('#e-cat', p);
      p.addEventListener('change', (e) => { if (e.target.name === 'cat') other.classList.toggle('hidden', e.target.value !== '__new'); });
      if (!x) setTimeout(() => { const s = $('#e-sum', p); if (s && isWide()) s.focus(); }, 60);
      $('#e-save', p).onclick = async () => {
        const c = $('input[name=cat]:checked', p);
        const cat = c ? (c.value === '__new' ? other.value.trim() : c.value) : '';
        const sum = Number($('#e-sum', p).value);
        if (!(sum > 0)) return toast('Укажите сумму', { err: true });
        if (!cat) return toast('Выберите статью расхода', { err: true });
        const b = $('#e-save', p);
        b.disabled = true; b.textContent = 'Сохраняю…';
        bgSave(sh);
        try {
          await drRun('dirExpense', { id: x ? x.id : '', sum, cat, date: $('#e-date', p).value, comment: $('#e-com', p).value });
          sh.close();
          toast(x ? 'Расход изменён' : `Расход ${money(sum)} сом записан`);
        } catch { bgBack(sh); b.disabled = false; b.textContent = 'Сохранить'; }
      };
      const del = $('#e-del', p);
      if (del) del.onclick = () => confirmSheet({ title: 'Удалить расход?', text: `${esc(x.c)} · ${money(x.s)} сом · ${esc(ddmm(x.d))}`, ok: 'Удалить',
        onOk: () => drRun('dirExpense', { id: x.id, del: true }).then(() => { sh.close(); toast('Расход удалён'); }).catch(() => {}) });
    },
  });
}

function openRecurring(x) {
  const cats = (DR.data && DR.data.cats) || [];
  const dd = Number(todayS().slice(8));
  openSheet((sh) => sheetHead(x ? 'Постоянный расход' : 'Новый постоянный расход') + `
    <p class="hint" style="margin-top:0">Записывается в расходы сам, каждый месяц в выбранный день.</p>
    <div class="field"><span class="lbl">Статья</span><div class="chips">${radios('cat', [...cats, ['__new', 'Другая…']], x ? x.c : '')}</div>
      <input class="input hidden" id="r-cat" placeholder="Название новой статьи" style="margin-top:8px" autocomplete="off"></div>
    <div class="field"><label for="r-sum">Сумма в месяц, сом</label><input class="input" id="r-sum" type="number" inputmode="numeric" value="${x ? x.s : ''}" placeholder="0"></div>
    <div class="field"><label for="r-day">День месяца (1–28)</label><input class="input" id="r-day" type="number" inputmode="numeric" min="1" max="28" value="${x ? x.day : 1}"></div>
    <div class="field"><label for="r-com">Комментарий</label><input class="input" id="r-com" value="${esc(x ? x.m : '')}" placeholder="Например: аренда офиса" autocomplete="off"></div>
    ${x ? `<label class="check-row"><input type="checkbox" id="r-on" ${x.on ? 'checked' : ''}><span>Действует — записывать каждый месяц</span></label>`
      : `<label class="check-row"><input type="checkbox" id="r-now" ${dd >= 1 ? 'checked' : ''}><span>Записать и за ${esc(monthTitle(curYM()).toLowerCase())}, если день уже наступил</span></label>`}
    <div class="sheet-foot ${x ? 'btn-row' : ''}">${x ? `<button class="btn lg danger" id="r-del">${ic('trash', 2)}Удалить</button>` : ''}
      <button class="btn primary lg" id="r-save">Сохранить</button></div>`, {
    after: (sh) => {
      const p = sh.panel;
      const other = $('#r-cat', p);
      p.addEventListener('change', (e) => { if (e.target.name === 'cat') other.classList.toggle('hidden', e.target.value !== '__new'); });
      $('#r-save', p).onclick = async () => {
        const c = $('input[name=cat]:checked', p);
        const cat = c ? (c.value === '__new' ? other.value.trim() : c.value) : '';
        const sum = Number($('#r-sum', p).value);
        if (!cat) return toast('Выберите статью', { err: true });
        if (!(sum > 0)) return toast('Укажите сумму', { err: true });
        const b = $('#r-save', p);
        b.disabled = true; b.textContent = 'Сохраняю…';
        bgSave(sh);
        try {
          await drRun('dirRecurring', { id: x ? x.id : '', cat, sum, day: $('#r-day', p).value, comment: $('#r-com', p).value,
            on: x ? $('#r-on', p).checked : true, now: x ? false : $('#r-now', p).checked });
          sh.close();
          toast('Постоянный расход сохранён');
        } catch { bgBack(sh); b.disabled = false; b.textContent = 'Сохранить'; }
      };
      const del = $('#r-del', p);
      if (del) del.onclick = () => confirmSheet({ title: 'Удалить постоянный расход?', text: `${esc(x.c)} · ${money(x.s)} сом в месяц. Уже записанные расходы останутся.`, ok: 'Удалить',
        onOk: () => drRun('dirRecurring', { id: x.id, del: true }).then(() => { sh.close(); toast('Постоянный расход удалён'); }).catch(() => {}) });
    },
  });
}

function openGoals(ym) {
  const g = DR.data.goals[ym] || {};
  const pm = drMonth(shiftYM(ym, -1));
  const hint = (v) => (v ? ` <small class="muted">в прошлом месяце: ${v}</small>` : '');
  openSheet((sh) => sheetHead('Цели на ' + esc(monthTitle(ym).toLowerCase())) + `
    <div class="field"><label for="g-inc">Поступления, сом${hint(pm.income ? money(pm.income) : '')}</label><input class="input" id="g-inc" type="number" inputmode="numeric" value="${g.income || ''}"></div>
    <div class="field"><label for="g-new">Новых учеников${hint(pm.phase === 'before' ? '' : pm.newSt)}</label><input class="input" id="g-new" type="number" inputmode="numeric" value="${g.newSt || ''}"></div>
    <div class="field"><label for="g-tr">Пробных занятий${hint(pm.tr.booked)}</label><input class="input" id="g-tr" type="number" inputmode="numeric" value="${g.trials || ''}"></div>
    <div class="field"><label for="g-st">Учатся к концу месяца${hint(liveSt().length + ' сейчас')}</label><input class="input" id="g-st" type="number" inputmode="numeric" value="${g.students || ''}"></div>
    <p class="hint">Пустое поле — без цели. Прогресс виден в «Обзоре», а если отстаёте от темпа — появится в «Требует внимания».</p>
    <div class="sheet-foot"><button class="btn primary lg" id="g-save">Сохранить цели</button></div>`, {
    after: (sh) => {
      const p = sh.panel;
      $('#g-save', p).onclick = async () => {
        const b = $('#g-save', p);
        b.disabled = true; b.textContent = 'Сохраняю…';
        bgSave(sh);
        try {
          await drRun('dirGoal', { month: ym, income: $('#g-inc', p).value, newSt: $('#g-new', p).value, trials: $('#g-tr', p).value, students: $('#g-st', p).value });
          sh.close();
          toast('Цели сохранены');
        } catch { bgBack(sh); b.disabled = false; b.textContent = 'Сохранить цели'; }
      };
    },
  });
}

/** Понедельник недели, в которую попадает дата. */
const mondayOf = (ds) => addDays(ds, -((parseD(ds).getDay() + 6) % 7));

/** Выплата ЗП за прошлую неделю, которой нет в CRM: сразу отмечена «выплачено» и попадает в журнал «Зарплат». */
function openZpAdd() {
  const d = DR.data;
  const t = todayS();
  // по умолчанию — последняя неделя выбранного месяца, которая уже закончилась
  const monthEnd = addDays(shiftYM(DR.month || curYM(), 1) + '-01', -1);
  let w = mondayOf(monthEnd < t ? monthEnd : t);
  if (payday(w) >= t || payday(w) > monthEnd) w = addDays(w, -7);
  openSheet(() => sheetHead('Выплата ЗП') + `
    <p class="hint" style="margin-top:0">Для недель, которых нет в CRM (учёт ЗП начался ${esc(ddmm(d.start))}), и для выплат частями — каждая выплата записывается отдельно. Она сразу отмечается и попадает в журнал на листе «Зарплаты» — преподаватель увидит её в кабинете.</p>
    <div class="field"><span class="lbl">Преподаватель</span><div class="chips">${radios('zt', d.teachers, '')}</div></div>
    <div class="field"><label for="z-week">Неделя — любой её день</label><input class="input" id="z-week" type="date" value="${w}" max="${t}">
      <p class="hint" id="z-wk" style="margin:6px 4px 0"></p></div>
    <div class="field"><label for="z-sum">Сумма, сом</label><input class="input" id="z-sum" type="number" inputmode="numeric" placeholder="0"></div>
    <div class="field"><label for="z-paid">Когда выплатили</label><input class="input" id="z-paid" type="date" value="${payday(w) < t ? payday(w) : t}" max="${t}"></div>
    <div class="field"><label for="z-com">Комментарий</label><input class="input" id="z-com" placeholder="Например: с заменой 2 уроков" autocomplete="off"></div>
    <div class="sheet-foot"><button class="btn primary lg" id="z-save">Записать выплату</button></div>`, {
    after: (sh) => {
      const p = sh.panel;
      const wk = () => {
        const v = $('#z-week', p).value;
        $('#z-wk', p).textContent = v ? `Неделя ${ddmm(mondayOf(v))} — ${ddmm(payday(mondayOf(v)))} (ЗП — в расходы ${monthTitle(payday(mondayOf(v)).slice(0, 7)).toLowerCase()})` : '';
      };
      $('#z-week', p).addEventListener('input', wk);
      wk();
      $('#z-save', p).onclick = async () => {
        const tc = $('input[name=zt]:checked', p);
        const sum = Number($('#z-sum', p).value);
        if (!tc) return toast('Выберите преподавателя', { err: true });
        if (!(sum > 0)) return toast('Укажите сумму', { err: true });
        if (!$('#z-week', p).value) return toast('Укажите неделю', { err: true });
        const b = $('#z-save', p);
        b.disabled = true; b.textContent = 'Записываю…';
        bgSave(sh, 'Записываю выплату…');
        try {
          await drRun('dirZpAdd', { teacher: tc.value, week: $('#z-week', p).value, sum, paid: $('#z-paid', p).value, comment: $('#z-com', p).value });
          const ym = payday(mondayOf($('#z-week', p).value)).slice(0, 7);
          if (DR.month !== ym) { DR.month = ym; render(); }
          sh.close();
          toast(`${tc.value}: ${money(sum)} сом — выплата записана`);
        } catch { bgBack(sh); b.disabled = false; b.textContent = 'Записать выплату'; }
      };
    },
  });
}

/* ---------- Отчёт и выгрузка ---------- */

function drReportText(ym) {
  const m = drMonth(ym);
  const L = [`Эспада — ${monthTitle(ym)}`, ''];
  L.push(`Поступления: ${som(m.income)} (${m.pays} ${plural(m.pays, ['оплата', 'оплаты', 'оплат'])})`);
  L.push(`Расходы: ${som(m.expSum)}`);
  Object.entries(m.byCat).sort((a, b) => b[1] - a[1]).forEach(([c, s]) => L.push(`• ${c}: ${money(s)}`));
  L.push(`ЗП преподавателей: ${som(m.zpSum)}${m.zpSum ? ` (выплачено ${money(m.zpPaid)})` : ''}`);
  L.push(`Прибыль: ${som(m.profit)}`);
  L.push('');
  L.push(`Пробные: ${m.tr.booked}, записались ${m.tr.won} (${pctS(m.tr.pct)})`);
  if (m.phase !== 'before') L.push(`Новые ученики: ${m.newSt}, выбыли: ${m.left}`);
  if (m.students != null) L.push(`Учатся: ${m.students}`);
  const incT = Object.entries(m.incT).sort((a, b) => b[1] - a[1]);
  if (incT.length) {
    L.push('', 'Поступления по преподавателям:');
    incT.forEach(([t, s]) => L.push(`• ${t}: ${money(s)}${m.zpT[t] ? ` (ЗП ${money(m.zpT[t])})` : ''}`));
  }
  if (m.phase) L.push('', `Учёт в CRM ведётся с ${ddmm(DR.data.start)}.`);
  return L.join('\n');
}
function drCsvText(ym) {
  const m = drMonth(ym);
  const q = (v) => { const s = String(v == null ? '' : v); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ['Дата', 'Вид', 'Статья / преподаватель', 'Ученик / комментарий', 'Сумма'];
  const rows = [
    ...m.inc.map((x) => [x.d, 'Поступление: ' + x.k, x.t, x.n, x.s]),
    ...m.exp.map((x) => [x.d, 'Расход', x.c, x.m, -x.s]),
    ...m.zp.map((x) => [payday(x.w), 'ЗП за неделю с ' + ddmm(x.w) + (x.paid ? ' (выплачено)' : ''), x.t, x.sch, -x.total]),
  ].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map((r) => [ddmm(r[0]), ...r.slice(1)]);
  return '﻿' + [head, ...rows].map((r) => r.map(q).join(';')).join('\r\n');
}

/* ---------- Действия ---------- */

const DR_ACT = {
  drSec(el) {
    const v = el.dataset.v;
    if (DR.sec === v) return;
    DR.sec = v;
    lsSet('espada-dir-sec', v);
    render({ anim: 'soft' });
  },
  drMonth(el) {
    const n = Number(el.dataset.v);
    const next = shiftYM(DR.month || curYM(), n);
    if (next > curYM()) return;
    DR.month = next;
    render({ anim: 'soft' });
  },
  drSetMonth(el) { DR.month = el.dataset.v; render({ anim: 'soft' }); },
  drWeek(el) { const k = 'drw' + el.dataset.w; S.expanded[k] = !S.expanded[k]; render(); },
  drReload() { drLoad(true); },
  drNewExp() { openExpense(null); },
  drExp(el) { const x = DR.data.expenses.find((e) => e.id === el.dataset.id); if (x) openExpense(x); },
  drNewRec() { openRecurring(null); },
  drRec(el) { const x = DR.data.recurring.find((e) => e.id === el.dataset.id); if (x) openRecurring(x); },
  drGoals() { openGoals(DR.month || curYM()); },
  drZpAdd() { openZpAdd(); },
  drPaid(el) {
    const paid = el.dataset.v === '1';
    const w = el.dataset.w, t = el.dataset.t, row = Number(el.dataset.row) || 0;
    const x = DR.data.zp.find((z) => (row ? z.row === row : true) && z.w === w && z.t === t);
    if (!x) return;
    const go = () => {
      if (paid) buzz(10);
      drRun('dirPaid', { week: w, teacher: t, row, paid }).then(() => {
        toast(paid ? `${t}: ${money(x.total)} сом — выплачено` : manual ? `${t}: выплата ${money(x.total)} сом удалена` : `${t}: отметка о выплате снята`, paid ? {
          action: 'Отменить', onAction: () => drRun('dirPaid', { week: w, teacher: t, row, paid: false }).catch(() => {}),
        } : {});
      }).catch(() => {});
    };
    // ручная выплата без отметки не существует — снятие её удаляет, поэтому спросим
    const manual = /^вручную/.test(x.sch || '');
    if (!paid && manual) {
      return confirmSheet({ title: 'Удалить выплату?', text: `${esc(t)} · ${money(x.total)} сом · выплачено ${esc(ddmm(x.paid))}. Запись уберётся и из журнала на листе «Зарплаты».`,
        ok: 'Удалить', onOk: go });
    }
    go();
  },
  async drCopy() {
    const text = drReportText(DR.month || curYM());
    try {
      await navigator.clipboard.writeText(text);
      toast('Отчёт скопирован — вставьте его в WhatsApp или Telegram');
    } catch {
      if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      window.prompt('Скопируйте отчёт:', text);
    }
  },
  drCsv() {
    const ym = DR.month || curYM();
    const url = URL.createObjectURL(new Blob([drCsvText(ym)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `Эспада финансы ${monthTitle(ym)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Таблица сохранена — откроется в Excel или Google Таблицах');
  },
  /** Переход из «Требует внимания» туда, где с этим работают. */
  dirGo(el) {
    const [where, arg] = el.dataset.v.split(':');
    if (where === 'newExp') return openExpense(null);
    if (['over', 'fin', 'team', 'grow'].includes(where)) {
      DR.sec = where; lsSet('espada-dir-sec', where);
      if (where !== 'grow') DR.month = curYM();
      render({ anim: 'soft' });
      if (arg) setTimeout(() => { const e = document.getElementById(arg); if (e) e.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); }, 80);
      return;
    }
    if (where === 'students') { SM.filter = arg || 'live'; SM.q = ''; SM.teacher = ''; }
    if (where === 'trials') { AR.mode = 'list'; AR.result = arg || ''; AR.teacher = ''; AR.period = 'all'; }
    if (where === 'tasks') S.allTasks = arg === 'all';
    ACT.tab({ dataset: { v: where } });
  },
};
