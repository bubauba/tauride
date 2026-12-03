/* TauRide · AI-агент: разбор запроса, уточнения, вызов инструментов, рекомендация, черновик брони */
const TK = {
  in: 'Сообщение',
  nlu: 'Разбор',
  ask: 'Уточнение',
  plan: 'План',
  tool: 'Инструмент',
  out: 'Ответ',
};
const PN = {
  mountain: 'в горы',
  commute: 'поездки по городу',
  leisure: 'прогулка',
  kids: 'с ребёнком',
  sport: 'тренировка',
};
const PLAN = {
  mountain: { beg: ['m5', 'm4', 'm3'], pro: ['m3', 'm5', 'm4'] },
  commute: { beg: ['m6', 'm2', 'm1'], pro: ['m2', 'm6', 'm1'] },
  leisure: { beg: ['m1', 'm2', 'm6'], pro: ['m1', 'm2', 'm6'] },
  kids: { beg: ['m7'], pro: ['m7'] },
  sport: { beg: ['m2', 'm8'], pro: ['m8', 'm2'] },
};
const PREF = {
  mountain: ['s8', 's7', 's6'],
  commute: ['s3', 's1', 's5'],
  leisure: ['s4', 's2', 's5', 's1'],
  kids: ['s2', 's4', 's6'],
  sport: ['s5', 's1', 's3'],
};
const Q = {
  purpose: {
    t: 'Куда планируете поехать?',
    c: [
      'В горы, на Медеу',
      'По городу, на учёбу или работу',
      'Прогулка по парку',
      'С ребёнком',
      'Тренировка на шоссе',
    ],
  },
  height: {
    t: 'Какой у вас рост? По нему подберу размер рамы.',
    c: ['155–165 см', '165–175 см', '175–185 см', '185–195 см'],
  },
  exp: {
    t: 'Насколько уверенно катаетесь?',
    c: ['Новичок, давно не катался', 'Уверенно, катаюсь регулярно'],
  },
  hours: {
    t: 'На сколько времени нужен велосипед?',
    c: ['1 час', '2 часа', '3 часа', 'Полдня', 'Весь день'],
  },
};
const QN = { purpose: 'цель поездки', height: 'рост', exp: 'опыт', hours: 'длительность' };
function tr(k, t) {
  S.trace.push({ k, t });
}
function bot(t, c) {
  S.chat.push({ r: 'b', t });
  S.chips = c || [];
}
function greetAI() {
  bot(
    'Привет! Я AI-агент TauRide. Опишите поездку своими словами: куда, на сколько, ваш рост и опыт. Подберу велосипед, размер рамы и экипировку, проверю наличие на станциях и оформлю бронь.',
    [
      'Мне 182 см, первый раз на Медеу, на 3 часа вечером',
      'До МУИТ на весь день, подешевле',
      'С ребёнком в парке пару часов',
      'Что ты умеешь?',
    ]
  );
}
function parse(l) {
  const f = {};
  let r = l.match(/(1\d\d)\s*[–—-]\s*(1\d\d|2[01]\d)/);
  if (r) f.height = Math.round((+r[1] + +r[2]) / 2);
  else {
    const re = /(?:^|\D)(1[2-9]\d|2[01]\d)(?!\d)\s*(тг|тенге|₸|кг)?/g;
    let x;
    while ((x = re.exec(l))) {
      if (!x[2]) {
        f.height = +x[1];
        break;
      }
    }
  }
  if (
    /без опыта|нет опыта|не умею|новичок|перв\S* раз|давно не|не уверен|плохо катаюсь|начинающ/.test(
      l
    )
  )
    f.exp = 'beg';
  else if (/опыт|регулярно|профи|уверенно|часто катаюсь|хорошо катаюсь|умею/.test(l)) f.exp = 'pro';
  if (/реб[её]н|(?:^|[^а-яё])дет|сын|доч|малыш/.test(l)) f.purpose = 'kids';
  else if (/медеу|гор(?!од|ьк)|троп|кок-?тобе|шымбулак|подъ[её]м|в гору|хайк/.test(l))
    f.purpose = 'mountain';
  else if (/шоссе|трениров|скорост|капча|капша|спорт/.test(l)) f.purpose = 'sport';
  else if (/город|работ|универ|учёб|учеб|офис|по делам|метро|магаз|доехать|муит|пары/.test(l))
    f.purpose = 'commute';
  else if (/парк|прогул|набереж|отдых|свидан|покатат|турист|погулять/.test(l))
    f.purpose = 'leisure';
  const h = l.match(/(\d+(?:[.,]\d+)?)\s*(?:час|ч(?![а-яё]))/);
  if (h) f.hours = parseFloat(h[1].replace(',', '.'));
  else if (/полтора/.test(l)) f.hours = 1.5;
  else if (/пар[уы] час/.test(l)) f.hours = 2;
  else if (/полдня|пол дня/.test(l)) f.hours = 4;
  else if (/весь день|на день|сутки|целый день|до вечера/.test(l)) f.hours = 24;
  else if (/(на|за) час|один час|часик/.test(l)) f.hours = 1;
  if (/вечер|ночь|закат|темно/.test(l)) f.evening = true;
  if (/дожд/.test(l)) f.rain = true;
  if (/дешев|дёшев|бюджет|недорог|эконом/.test(l)) f.cheap = true;
  for (const s of ST)
    if (s.kw.test(l)) {
      f.station = s.id;
      break;
    }
  return f;
}
function descF(f) {
  const p = [];
  if (f.purpose) p.push('цель: ' + PN[f.purpose]);
  if (f.height) p.push('рост: ' + f.height + ' см');
  if (f.exp) p.push('опыт: ' + (f.exp === 'pro' ? 'уверенный' : 'новичок'));
  if (f.hours) p.push('время: ' + (f.hours >= 24 ? 'весь день' : f.hours + ' ч'));
  if (f.evening) p.push('вечер');
  if (f.rain) p.push('дождь');
  if (f.cheap) p.push('бюджет: эконом');
  if (f.station) p.push('станция: ' + STM[f.station].short);
  return p.join(', ') || 'ничего не распознано';
}
function ack(f) {
  const p = [];
  if (f.purpose) p.push(PN[f.purpose]);
  if (f.height) p.push('рост ' + f.height + ' см');
  if (f.exp) p.push(f.exp === 'pro' ? 'уверенно катаетесь' : 'новичок');
  if (f.hours) p.push(f.hours >= 24 ? 'на весь день' : f.hours + ' ч');
  if (f.evening) p.push('вечером');
  if (f.station) p.push('станция «' + STM[f.station].short + '»');
  if (f.cheap) p.push('подешевле');
  return p.length ? 'Понял: ' + p.join(', ') + '. ' : '';
}
function ask(k) {
  A.asking = k;
  tr('ask', 'Не хватает: ' + QN[k] + ' → задаю вопрос');
  bot(A.pre + Q[k].t, Q[k].c);
  A.pre = '';
}
function nextStep() {
  const s = A.slots;
  if (!s.purpose) return ask('purpose');
  if (s.purpose !== 'kids' && !s.height) return ask('height');
  if (s.purpose !== 'kids' && !s.exp) return ask('exp');
  if (!s.hours) return ask('hours');
  recommend();
}
function accFor(s, dur) {
  const a = ['helmet'];
  if (s.purpose === 'mountain') {
    a.push('water');
    if (s.exp !== 'pro') a.push('pads');
  }
  if (s.purpose === 'commute' || dur === '24') a.push('lock');
  if (s.evening || dur === '24') a.push('light');
  if (s.rain) a.push('rain');
  if (s.purpose === 'leisure') a.push('holder');
  return [...new Set(a)];
}
function recommend() {
  const s = A.slots,
    ek = s.exp === 'pro' ? 'pro' : 'beg';
  A.asking = null;
  let cand = [...PLAN[s.purpose][ek]];
  if (s.cheap) cand.sort((a, b) => MD[a].ph - MD[b].ph);
  tr('plan', 'Кандидаты: ' + cand.map((i) => MD[i].name).join(' → '));
  tr('tool', `get_weather("Алматы") → ${WEATHER.t}, ${WEATHER.d}, AQI ${WEATHER.aqi}`);
  let pick = null,
    miss = null;
  for (let k = 0; k < cand.length && !pick; k++) {
    const m = MD[cand[(A.alt + k) % cand.length]];
    const size = sizeFor(s.height || 172, m.type);
    const order = [
      ...new Set([...(s.station ? [s.station] : []), ...PREF[s.purpose], ...ST.map((x) => x.id)]),
    ];
    for (const st of order) {
      if (!fleet.some((u) => u.m === m.id && u.st === st)) continue;
      const c = freeCount(m.id, st, size);
      tr('tool', `check_availability(${m.name}, ${size}, ${STM[st].short}) → ${c} шт.`);
      if (c > 0) {
        pick = { m, size, st, c };
        break;
      }
      if (st === s.station && !miss) miss = st;
    }
  }
  if (!pick) {
    bot(
      'Сейчас подходящих свободных велосипедов нет. Могу забронировать на завтра — напишите «завтра» или измените параметры.',
      ['Другой вариант', 'Начать заново']
    );
    tr('out', 'Нет наличия → предложена альтернатива');
    return;
  }
  const m = pick.m,
    dur = durFor(s.hours),
    acc = accFor(s, dur),
    bp = priceOf(m, dur),
    ap = acc.reduce((a, id) => a + ACM[id].p, 0);
  tr('tool', `calc_price(${m.name}, ${durName(dur)}, ${acc.length} акс.) → ${fmt(bp + ap)}`);
  const R = [];
  if (miss && miss !== pick.st)
    R.push(
      `На станции «${STM[miss].short}» нужной модели сейчас нет — ближайшая с наличием: «${STM[pick.st].name}» (${pick.c} шт.)`
    );
  if (s.purpose === 'kids')
    R.push(
      `Детский велосипед 20″ — для роста ребёнка 120–145 см. Себе можно взять Merida Crossway размера ${sizeFor(s.height || 172, 'city')} второй бронью`
    );
  else
    R.push(
      `Рост ${s.height || 'не указан'}${s.height ? ' см' : ''} → рама ${pick.size}: в нижней точке педали нога почти выпрямлена`
    );
  const why = {
    mountain:
      m.type === 'ebike'
        ? 'До Медеу набор высоты около 900 м — с электроприводом подъём по силам и без подготовки'
        : ek === 'pro'
          ? 'Для уверенного райдера — хардтейл с гидравликой: надёжно на спусках'
          : 'Горный велосипед дешевле электро, но подъём к Медеу потребует сил',
    commute:
      m.type === 'ebike'
        ? 'Город стоит на склоне: на юг всё время в гору — на электро приедете без пота'
        : 'Лёгкий городской велосипед — быстро и дёшево по ровным улицам',
    leisure: 'Прямая посадка и мягкая вилка — комфортно для прогулки по паркам',
    kids: 'Низкая рама и лёгкий вес — ребёнку легко управлять',
    sport:
      ek === 'beg'
        ? 'Для первой тренировки лучше фитнес-байк: шоссейник требует навыка'
        : 'Шоссейник 9,4 кг — для длинных дистанций',
  }[s.purpose];
  if (why) R.push(why);
  if (dur === '4') R.push(`Пакет «4 часа» дешевле почасовой оплаты на ${fmt(m.ph * 4 - m.p4)}`);
  if (dur === '24' && s.hours < 24 && m.ph * s.hours > m.pd)
    R.push(`Тариф «Сутки» выгоднее, чем ${s.hours} ч по часам`);
  if (s.evening || dur === '24') R.push('Сейчас рано темнеет — добавил фонари');
  R.push(
    s.rain
      ? 'Обещают дождь — добавил дождевик'
      : `Погода: ${WEATHER.t}, ${WEATHER.d} — дождевик не нужен`
  );
  if (s.cheap) R.push('Отсортировал варианты по цене — это самый доступный');
  A.last = { m: m.id, size: pick.size, st: pick.st, dur, acc, price: bp + ap, R, c: pick.c };
  bot(A.pre + 'Проверил наличие и тарифы. Вот что подойдёт:', []);
  A.pre = '';
  S.chat.push({ r: 'rec', d: A.last });
  S.chips = ['Забронировать', 'Другой вариант', 'Дешевле', 'Начать заново'];
  tr(
    'out',
    `Рекомендация: ${m.name}, ${pick.size}, ${STM[pick.st].short}, ${durName(dur)}, ${fmt(bp + ap)}`
  );
}
function bookRec(d) {
  tr(
    'tool',
    `create_booking_draft(${MD[d.m].name}, ${d.size}, ${STM[d.st].short}, ${durName(d.dur)}) → черновик создан`
  );
  startCart({ m: d.m, size: d.size, st: d.st, dur: d.dur, acc: [...d.acc] });
  S.sel.m = d.m;
  S.sel.size = d.size;
  S.sel.st = d.st;
  tr('out', 'Передаю на подтверждение и оплату пользователю — агент не списывает деньги сам');
  bot(
    `Оформил черновик брони: ${MD[d.m].name}, размер ${d.size}, станция «${STM[d.st].name}». Проверьте время и оплатите — без вашего подтверждения деньги не списываются.`,
    []
  );
  setTimeout(() => {
    if (S.tab === 'client' && S.scr === 'ai') go('booking');
  }, 1300);
}
function agent(t) {
  const l = t.toLowerCase().trim();
  tr('in', '«' + t + '»');
  if (/заново|сначала|сброс|начн[её]м/.test(l)) {
    A.slots = {};
    A.last = null;
    A.alt = 0;
    tr('plan', 'Сброс контекста диалога');
    A.pre = 'Начнём сначала. ';
    return ask('purpose');
  }
  if (/заброн|оформ|беру|подходит|^(да|ок|ok|давай)[\s!.,]*$/.test(l)) {
    if (A.last) return bookRec(A.last);
    A.pre = 'Сначала подберём вариант. ';
    return nextStep();
  }
  if (A.last && /друг(ой|ое|ую)|ещ[её] вариант|альтернатив/.test(l)) {
    A.alt++;
    tr('plan', 'Пользователь просит альтернативу → следующий кандидат');
    return recommend();
  }
  if (/что ты умеешь|помощь|help|кто ты|что умеешь/.test(l)) {
    tr('plan', 'Справка о возможностях');
    return bot(
      'Я умею:\n• понимать запрос обычным текстом — куда, на сколько, рост, опыт;\n• подбирать тип велосипеда, размер рамы и экипировку;\n• проверять наличие на 8 станциях и предлагать замену;\n• считать выгодный тариф и учитывать погоду;\n• создавать черновик брони — оплату подтверждаете вы.',
      Q.purpose.c
    );
  }
  const f = parse(l);
  if (!f.purpose && /сколько стоит|цен[аыу]|тариф|прайс/.test(l)) {
    tr('tool', 'get_price_list() → ' + MODELS.length + ' моделей');
    return bot(
      'Цены за час: ' +
        MODELS.map((m) => m.name + ' — ' + fmt(m.ph)).join('; ') +
        '. Пакет «4 часа» и «Сутки» выгоднее почасовой оплаты.',
      ['Подобрать под меня']
    );
  }
  if (!f.purpose && /свобод|наличи|где есть|какие станции/.test(l)) {
    tr('tool', 'list_stations() → ' + ST.length + ' станций');
    return bot(
      'Сейчас свободно: ' + ST.map((s) => s.short + ' — ' + freeAt(s.id)).join(', ') + '.',
      ['Подобрать под меня']
    );
  }
  tr('nlu', 'parse_intent → ' + descF(f));
  if (!Object.keys(f).length) {
    if (A.asking) {
      const D = {
        purpose: ['purpose', 'leisure', 'Возьму за основу прогулку. '],
        height: ['height', 172, 'Возьму средний размер M — его можно сменить при бронировании. '],
        exp: ['exp', 'beg', 'Подберу вариант попроще. '],
        hours: ['hours', 2, 'Поставлю 2 часа — потом можно продлить. '],
      }[A.asking];
      A.slots[D[0]] = D[1];
      tr('plan', 'Ответ не распознан → значение по умолчанию для «' + QN[A.asking] + '»');
      A.pre = D[2];
      return nextStep();
    }
    tr('plan', 'Намерение не распознано → уточняющий вопрос');
    A.pre = 'Не совсем понял. ';
    return ask('purpose');
  }
  if (f.cheap && A.last) A.alt = 0;
  Object.assign(A.slots, f);
  A.pre = ack(f);
  nextStep();
}
function userSay(t) {
  t = String(t).trim();
  if (!t || S.typing) return;
  S.chat.push({ r: 'u', t });
  S.chips = [];
  S.typing = true;
  renderPhone();
  renderTrace();
  setTimeout(() => {
    S.typing = false;
    try {
      agent(t);
    } catch (e) {
      bot('Что-то пошло не так, попробуйте ещё раз.');
      console.error(e);
    }
    renderPhone();
    renderTrace();
  }, 700);
}
function recHTML(d) {
  const m = MD[d.m];
  return `<div class="rec"><div class="rh">${bikeSVG(m, 92)}<div><span class="sm mut">${TYPES[m.type]}</span><b>${m.name}</b><span class="sm">Размер ${d.size} · ${STM[d.st].short} · ${d.c} шт.</span></div></div>
<div class="rt"><span class="pill n">${durName(d.dur)}</span>${d.acc.map((a) => `<span class="pill a">${ACM[a].n}</span>`).join('')}</div>
<ul>${d.R.map((x) => `<li>${x}</li>`).join('')}</ul><div class="rp"><span class="sm mut">Аренда + экипировка</span><b>${fmt(d.price)}</b></div>
<div class="rb"><button class="btn ghost" data-a="say" data-t="Другой вариант">Другой</button><button class="btn" data-a="say" data-t="Забронировать">Забронировать</button></div></div>`;
}
function scrAI() {
  const demos = [
    'Мне 182 см, первый раз на Медеу, на 3 часа вечером',
    'Нужен велик до МУИТ на весь день, подешевле',
    'Хочу покататься с ребёнком в парке пару часов',
    'Катаюсь регулярно, рост 176, тренировка на шоссе 4 часа',
    'Где есть свободные велосипеды?',
  ];
  return `<div class="aiw"><div class="chatw"><div class="chathd"><i>${ic('spark', 20)}</i><div><b>AI-агент TauRide</b><span>онлайн · отвечает за секунды</span></div><button class="trtg" data-a="trace">Ход мысли</button><button data-a="say" data-t="Начать заново">Сбросить</button></div>
<div class="msgs" id="msgs">${S.chat.map((x) => (x.r === 'u' ? `<div class="mu">${esc(x.t)}</div>` : x.r === 'b' ? `<div class="mb">${x.t.replace(/\n/g, '<br>')}</div>` : recHTML(x.d))).join('')}${S.typing ? '<div class="mb typing"><i></i><i></i><i></i></div>' : ''}</div>
${S.chips.length ? `<div class="qchips">${S.chips.map((c) => `<button data-a="say" data-t="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
<form class="inp" id="aiform"><input id="aiin" placeholder="Опишите поездку…" autocomplete="off" aria-label="Сообщение агенту"><button aria-label="Отправить">${ic('send', 20)}</button></form></div>
<aside class="trw ${S.showTrace ? 'on' : ''}"><div class="ph3"><h3>Как думает агент</h3><button class="trtg" data-a="trace">Закрыть</button></div><p class="sm mut">Как агент разбирает запрос, чего ему не хватает и какие инструменты вызывает.</p><ul class="trace" id="trace"></ul><h3>Запросы для демонстрации</h3><div class="dp">${demos.map((t) => `<button data-a="demo" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></aside></div>`;
}
