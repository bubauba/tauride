/* TauRide · Панель сотрудника: KPI, брони, перераспределение, парк и ТО.

   ГДЕ ЗДЕСЬ ML (прогноз приходит из js/services/forecast.js, см. там подробности):
   • «Прогноз при условиях»  — кнопки выбора сценария (меняют FCS и вызывают fcApply).
   • «AI-подсказки»          — пункт про Медеу и пункт «Сценарий…» считаются из прогноза (DEM, FC_TOTAL, FC_PEAK, FC_VS).
   • «Спрос по часам»        — столбики из FC_DEMAND.
   • «Станции и перераспределение» — спрос DEM, баланс «свободно минус спрос» и колонка «Цена».
   • «Качество прогноза»     — таблица точности модели (НЕ меняется от кнопок).
   Блоки «Брони и аренды» и «Парк велосипедов» к ML не относятся и от кнопок сценария не меняются. */

/* moves() — «откуда куда перевезти велосипеды».
   Баланс станции = свободно сейчас − ожидаемый спрос за 3 часа (DEM, из ML).
   Минус → велосипедов не хватит (need), плюс → есть лишние (give). Жадно перекладываем лишние к дефицитным;
   на станции всегда оставляем минимум 1 велосипед (can = b − 1). */
function moves() {
  const bal = ST.map((s) => ({ id: s.id, b: freeAt(s.id) - DEM[s.id] }));
  const need = bal.filter((x) => x.b < 0).sort((a, b) => a.b - b.b);
  const give = bal.filter((x) => x.b > 1).sort((a, b) => b.b - a.b);
  const out = [];
  for (const n of need) {
    let want = -n.b;
    for (const g of give) {
      if (want <= 0) break;
      const can = g.b - 1;
      if (can <= 0) continue;
      const k = Math.min(want, can);
      out.push({ from: g.id, to: n.id, k });
      g.b -= k;
      want -= k;
    }
  }
  return out;
}
const STS = {
  free: ['Свободен', 'g'],
  booked: ['Забронирован', 'w'],
  rent: ['В аренде', 'a'],
  service: ['На ТО', 'n'],
};
const BKS = {
  booked: ['Бронь', 'w'],
  active: ['В пути', 'a'],
  done: ['Завершена', 'g'],
  cancel: ['Отменена', 'n'],
};
function renderAdmin() {
  // Берём прогнозные данные из window. Если файл прогноза не загрузился, они undefined — панель всё равно рисуется.
  const FCS = window.FCS,
    FC_TEMPS = window.FC_TEMPS || [],
    RV = window.REAL_VALIDATION,
    FM = (window.FORECAST || {}).metrics;
  const tot = fleet.length,
    cnt = (k) => fleet.filter((u) => u.status === k).length;
  const rent = cnt('rent'),
    bk = cnt('booked'),
    svc = cnt('service'),
    fr = cnt('free');
  const rev =
    BK.filter((b) => b.status !== 'cancel').reduce(
      (a, b) => a + b.sum + (b.res ? b.res.over : 0),
      0
    ) + 148600;
  const util = Math.round(((rent + bk) / (tot - svc)) * 100);
  // Подписи и значения столбиков «Спрос по часам»: из ML (FC_*) или демо-числа, если прогноза нет
  const hrs = window.FC_HOURS || [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    dv = window.FC_DEMAND || [3, 6, 9, 7, 6, 8, 10, 12, 14, 13, 11, 9, 6, 3],
    now = new Date().getHours(),
    mx = Math.max(...dv);
  const mv = moves(),
    worn = fleet.filter((u) => u.km > 250 && u.status !== 'service');
  // wd — название завтрашнего дня недели (используется в тексте, если прогноза нет)
  const wd = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'][
    (new Date().getDay() + 1) % 7
  ];
  const fl = fleet.filter((u) => S.fleetF === 'all' || u.status === S.fleetF);
  const topM = Object.entries(BK.reduce((a, b) => ((a[b.m] = (a[b.m] || 0) + 1), a), {})).sort(
    (a, b) => b[1] - a[1]
  )[0];
  return `<div class="ahead"><div><h1>Панель сотрудника</h1><p class="mut">Сеть из ${ST.length} станций · ${new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })} · обновляется при каждом действии клиента</p></div><button class="sbtn o" data-a="tab:client">Открыть приложение клиента</button></div>
<div class="kpis"><div class="kpi hl"><span>Выручка сегодня</span><b>${fmt(rev)}</b><em>${BK.length} броней и аренд</em></div><div class="kpi"><span>Загрузка парка</span><b>${util}%</b><em>в аренде и в броне</em></div><div class="kpi"><span>Свободно</span><b>${fr}</b><em>из ${tot} велосипедов</em></div><div class="kpi"><span>В аренде</span><b>${rent}</b><em>${bk} забронировано</em></div><div class="kpi"><span>На ТО</span><b>${svc}</b><em>${worn.length} пора на ТО</em></div></div>
<div class="agrid">
${
  /* ML: переключатель сценария. data-a="fc-w:1" и т.п. обрабатываются в app.js → меняют FCS → fcApply() → renderMain() */
  FCS
    ? `<section class="panel span3"><div class="ph3"><h3>Прогноз при условиях</h3><span class="sm mut">Модель посчитала сценарии заранее: переключайте, и прогноз, баланс станций и цены пересчитаются</span></div>
<div class="fcrow"><div class="chipsw">${[
        [0, 'Будний день'],
        [1, 'Выходной'],
      ]
        .map(
          ([k, n]) =>
            `<button class="chip ${FCS.wk === k ? 'on' : ''}" data-a="fc-w:${k}">${n}</button>`
        )
        .join('')}</div>
<div class="chipsw">${FC_TEMPS.map((t) => `<button class="chip ${FCS.t === t ? 'on' : ''}" data-a="fc-t:${t}">${t > 0 ? '+' : ''}${t}°</button>`).join('')}</div>
<div class="chipsw">${[
        [0, 'Без осадков'],
        [1, 'Дождь'],
      ]
        .map(
          ([k, n]) =>
            `<button class="chip ${FCS.r === k ? 'on' : ''}" data-a="fc-r:${k}">${n}</button>`
        )
        .join('')}</div></div></section>`
    : ''
}
<section class="panel span2"><div class="ph3"><h3>Брони и аренды</h3><span class="sm mut">Новые брони из приложения подсвечены</span></div><div class="scroll"><table class="stack"><thead><tr><th>Код</th><th>Клиент</th><th>Велосипед</th><th>Станция</th><th>Время</th><th class="n">Сумма</th><th>Статус</th><th></th></tr></thead><tbody>${BK.map((b) => `<tr class="${b.mine ? 'mine' : ''}"><td class="nw"><b>${b.id}</b></td><td>${esc(b.who)}</td><td>${MD[b.m].name}${MD[b.m].type === 'kids' ? '' : ', ' + b.size}</td><td>${STM[b.st].short}</td><td class="nw">${b.day === 'tomorrow' ? 'завтра ' : ''}${b.time} · ${durName(b.dur)}</td><td class="n">${fmt(b.sum)}</td><td><span class="pill ${BKS[b.status][1]}">${BKS[b.status][0]}</span></td><td>${b.status === 'booked' ? `<button class="sbtn" data-a="adm-give:${b.id}">Выдать</button>` : b.status === 'active' && !(S.ride && S.ride.b === b) ? `<button class="sbtn" data-a="adm-take:${b.id}">Принять</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>
${/* ML: два пункта ниже (про Медеу и про сценарий) считаются из прогноза */ ''}<section class="panel"><h3>AI-подсказки менеджеру</h3><ul class="ins">
<li><b>Медеу: свободно ${freeAt('s8')}, ждём ${DEM.s8} клиентов за 3 часа</b>Перевезите велосипеды до 10:00 — задачи для курьера ниже.</li>
<li><b>${worn.length} велосипедов прошли больше 250 км после ТО</b>Поставьте их на обслуживание в будний вечер, когда спрос минимальный.</li>
<li><b>${FCS ? `Сценарий: ${FCS.wk ? 'выходной' : 'будний день'}, ${FCS.t > 0 ? '+' : ''}${FCS.t}°${FCS.r ? ', дождь' : ', без осадков'}` : `Завтра ${wd}`}</b>${window.FC_TOTAL ? `Ждём около ${FC_TOTAL} аренд за день, пик в ${FC_PEAK}:00. ${FC_VS > 1.05 ? `Это в ${FC_VS.toFixed(1).replace('.', ',')} раза выше, чем при +10° без дождя: выведите на линию все электровелосипеды.` : FC_VS < 0.95 ? `Это в ${(1 / FC_VS).toFixed(1).replace('.', ',')} раза ниже, чем при +10° без дождя: хорошее время для ТО.` : 'Обычный день, спрос в норме.'}` : 'Спрос ожидается выше обычного.'}</li>
<li><b>Чаще всего бронируют: ${MD[topM[0]].name}</b>Стоит добавить ещё 2–3 таких велосипеда на станции у парков.</li></ul><span class="sm mut">Прогноз строится ML-моделью по станции, часу, дню недели и погоде. ${window.FC_NOTE || 'Данные демо.'}</span></section>
${/* ML: высота столбика = FC_DEMAND[час] / максимум */ ''}<section class="panel"><div class="ph3"><h3>Спрос по часам</h3><div class="lg"><span><i style="background:var(--acc)"></i>факт</span><span><i style="background:var(--mnt)"></i>прогноз</span></div></div><div class="bars">${hrs.map((h, i) => `<div><i class="${h <= now ? 'f' : ''}" style="height:${(dv[i] / mx) * 100}%" title="${dv[i]} аренд"></i><span>${h}</span></div>`).join('')}</div><span class="sm mut">Пик — ${window.FC_PEAK || 16}:00: держите на станциях у парков максимум велосипедов.</span></section>
${/* ML: «Прогноз на 3 ч» = DEM, «Баланс» = свободно − DEM, «Цена» = priceK (правило по спросу) */ ''}<section class="panel span2"><h3>Станции и перераспределение</h3><div class="scroll"><table class="stack"><thead><tr><th>Станция</th><th class="n">Свободно</th><th class="n">В аренде</th><th class="n">Прогноз на 3 ч</th><th class="n">Баланс</th><th class="n">Цена</th></tr></thead><tbody>${ST.map(
    (s) => {
      const f = freeAt(s.id),
        b = f - DEM[s.id];
      return `<tr><td><b>${s.name}</b></td><td class="n">${f}</td><td class="n">${fleet.filter((u) => u.st === s.id && (u.status === 'rent' || u.status === 'booked')).length}</td><td class="n">${DEM[s.id]}</td><td class="n"><span class="bal ${b < 0 ? 'neg' : 'pos'}">${b > 0 ? '+' : ''}${b}</span></td><td class="n">${(() => {
        const k = window.priceK ? priceK(s.id) : 1;
        return `<span class="pill ${k > 1 ? 'w' : k < 1 ? 'g' : 'n'}" title="Рекомендация по спросу">${window.priceTxt ? priceTxt(k) : 'тариф'}</span>`;
      })()}</td></tr>`;
    }
  ).join('')}</tbody></table></div>
${mv.length ? mv.map((x, i) => `<div class="mv"><span>Перевезти <b>${x.k}</b> вел. «${STM[x.from].short}» → «${STM[x.to].short}»</span><button class="sbtn o" data-a="adm-move:${i}">Создать задачу</button></div>`).join('') : '<div class="mv">Баланс в норме — перевозки не нужны. Бонус за возврат на верхние станции работает.</div>'}<div class="sm mut" style="margin-top:8px">Цена: если прогноз спроса за 3 часа выше числа свободных великов, рекомендуем надбавку (до +20%), если великов с запасом, скидку (−10%), чтобы клиенты забирали их оттуда. Это подсказка менеджеру, цены в приложении не меняются сами.</div></section>
${
  /* Точность модели: FM — метрики из ml/train.py (синтетика), RV — из ml/validate_real.py (реальные данные) */
  RV && FM
    ? `<section class="panel span3"><div class="ph3"><h3>Качество прогноза</h3><span class="sm mut">Сравнение модели с простым средним по часу на данных, которые модель не видела</span></div><div class="scroll"><table class="stack"><thead><tr><th>Данные</th><th class="n">Ошибка среднего</th><th class="n">Ошибка модели</th><th class="n">Лучше на</th></tr></thead><tbody>
<tr><td><b>TauRide, синтетические</b><br><span class="sm mut">станция × час, аренд</span></td><td class="n">${FM.mae_hour_baseline.toFixed(2)}</td><td class="n">${FM.mae_hour_model.toFixed(2)}</td><td class="n"><span class="pill g">${Math.round(100 * (1 - FM.mae_hour_model / FM.mae_hour_baseline))}%</span></td></tr>
<tr><td><b>Реальные, Capital Bikeshare</b><br><span class="sm mut">${RV.test_period}, аренд в час</span></td><td class="n">${RV.hour.mae_base.toFixed(1)}</td><td class="n">${RV.hour.mae_model.toFixed(1)}</td><td class="n"><span class="pill g">${RV.hour.improvement_pct}%</span></td></tr></tbody></table></div><span class="sm mut">На реальных данных метод держит качество (R² ${RV.hour.r2_model.toFixed(2).replace('.', ',')}). Данные TauRide пока синтетические: когда появятся реальные прокаты, модель переобучается тем же скриптом.</span></section>`
    : ''
}
<section class="panel span3"><div class="ph3"><h3>Парк велосипедов</h3><div class="chipsw">${[
    ['all', 'Все', tot],
    ['free', 'Свободны', fr],
    ['booked', 'Бронь', bk],
    ['rent', 'В аренде', rent],
    ['service', 'На ТО', svc],
  ]
    .map(
      ([k, n, c]) =>
        `<button class="chip ${S.fleetF === k ? 'on' : ''}" data-a="adm-ff:${k}">${n} · ${c}</button>`
    )
    .join('')}</div></div>
<div class="tscroll"><table class="stack"><thead><tr><th>Номер</th><th>Модель</th><th>Размер</th><th>Станция</th><th>Статус</th><th class="n">Пробег после ТО</th><th></th></tr></thead><tbody>${fl.map((u) => `<tr><td><b>${u.id}</b></td><td>${MD[u.m].name}</td><td>${u.size}</td><td>${STM[u.st].short}</td><td><span class="pill ${STS[u.status][1]}">${STS[u.status][0]}</span></td><td class="n" style="${u.km > 250 ? 'color:var(--bad);font-weight:700' : ''}">${u.km} км</td><td>${u.status === 'service' ? `<button class="sbtn" data-a="adm-svc:${u.id}">Готов</button>` : u.status === 'free' && u.km > 250 ? `<button class="sbtn o" data-a="adm-svc:${u.id}">На ТО</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section></div>`;
}
