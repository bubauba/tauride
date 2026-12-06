/* TauRide · Каркас: шапка, нижнее меню, маршрутизация экранов, рендер */
const SCR = {
  home: scrHome,
  map: scrMap,
  station: scrStation,
  catalog: scrCatalog,
  bike: scrBike,
  booking: scrBooking,
  pay: scrPay,
  done: scrDone,
  trips: scrTrips,
  unlock: scrUnlock,
  ride: scrRide,
  finish: scrFinish,
  summary: scrSummary,
  profile: scrProfile,
  ai: scrAI,
};
const NK = {
  home: 'home',
  catalog: 'home',
  bike: 'home',
  booking: 'home',
  pay: 'home',
  done: 'home',
  map: 'map',
  station: 'map',
  ai: 'ai',
  trips: 'trips',
  unlock: 'trips',
  ride: 'trips',
  finish: 'trips',
  summary: 'trips',
  profile: 'profile',
};
function navHTML(cur) {
  const k = NK[cur];
  return `<nav class="nav">${[
    ['home', 'home', 'Главная'],
    ['map', 'map', 'Станции'],
    ['ai', 'spark', 'AI'],
    ['trips', 'ticket', 'Поездки'],
    ['profile', 'user', 'Профиль'],
  ]
    .map(([id, i, n]) =>
      id === 'ai'
        ? `<button class="aib ${k === id ? 'on' : ''}" data-a="nav:ai"><span>${ic(i, 24)}</span>${n}</button>`
        : `<button class="${k === id ? 'on' : ''}" data-a="nav:${id}">${ic(i)}${n}</button>`
    )
    .join('')}</nav>`;
}
function headHTML() {
  const cl = S.tab === 'client';
  const act = ['catalog', 'bike'].includes(S.scr) ? 'catalog' : NK[S.scr];
  return `<header class="ah ${cl ? 'cl' : ''}"><button class="logo" data-a="tab:client"><i><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 19l6-10 4 6 3-4 7 8"/></svg></i>TauRide <small>велопрокат Алматы</small></button>
${
  cl
    ? `<nav class="hn">${[
        ['home', 'Главная'],
        ['map', 'Станции'],
        ['catalog', 'Каталог'],
        ['ai', 'AI-подбор'],
        ['trips', 'Мои поездки'],
        ['profile', 'Профиль'],
      ]
        .map(
          ([id, n]) => `<button class="${act === id ? 'on' : ''}" data-a="nav:${id}">${n}</button>`
        )
        .join('')}</nav>`
    : ''
}
<div class="hr"><button class="${cl ? 'on' : ''}" data-a="tab:client">Приложение</button><button class="${S.tab === 'admin' ? 'on' : ''}" data-a="tab:admin">Сотрудникам</button><button class="${S.tab === 'b3d' ? 'on' : ''}" data-a="tab:b3d">3D</button><button class="${S.tab === 'about' ? 'on' : ''}" data-a="tab:about">О проекте</button></div></header>`;
}
const sbHTML = () =>
  `<div class="sb"><span id="sbt">${clock()}</span><span><svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg width="26" height="12" viewBox="0 0 26 12"><rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="16" height="8" rx="1.5" fill="currentColor"/><rect x="23.5" y="4" width="2" height="4" rx="1" fill="currentColor" opacity=".5"/></svg></span></div>`;
const NARROW = [
  'pay',
  'done',
  'trips',
  'unlock',
  'ride',
  'finish',
  'summary',
  'profile',
  'station',
];
function renderPhone() {
  renderMain();
}
function go(scr, push = true) {
  if (push && S.scr !== scr) S.hist.push(S.scr);
  S.scr = scr;
  S.tab = 'client';
  if (scr === 'ai' && !S.chat.length) greetAI();
  renderMain();
  window.scrollTo(0, 0);
}
function back() {
  S.scr = S.hist.pop() || 'home';
  renderMain();
  window.scrollTo(0, 0);
}
function renderTrace() {
  const el = $('#trace');
  if (!el) return;
  el.innerHTML = S.trace.length
    ? S.trace
        .slice(-60)
        .map(
          (x) =>
            `<li class="t-${x.k}"><span class="tk">${TK[x.k]}</span><span>${esc(x.t)}</span></li>`
        )
        .join('')
    : '<li class="t-empty">Напишите агенту — здесь видно, как он разбирает запрос, чего ему не хватает и какие инструменты вызывает.</li>';
  el.scrollTop = el.scrollHeight;
}
let toastT;
function toast(t) {
  const e = $('#toast');
  e.textContent = t;
  e.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => e.classList.remove('on'), 2600);
}
