/* TauRide · Экраны клиентского приложения */
const hdr = (t, sub = '') =>
  `<div class="hd"><button class="ib" data-a="back" aria-label="Назад">${ic('back')}</button><div class="hdt"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div></div>`;
const greet = () => {
  const h = new Date().getHours();
  return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
};
function mcard(m) {
  const c = fleet.filter((u) => u.m === m.id && u.status === 'free').length;
  return `<button class="mc" data-a="bike:${m.id}"><div class="bkimg" style="--c:${m.color}">${bikeSVG(m, 112)}</div><span class="sm mut">${TYPES[m.type]} · ${c} своб.</span><b>${m.name}</b><span class="sm"><b>${fmt(m.ph)}</b> / час</span></button>`;
}
function scrHome() {
  const b = S.my.find((x) => x.status === 'booked');
  const act = S.ride
    ? `<button class="li sel" data-a="trip-open:${S.ride.b.id}"><span class="dot g"></span><span class="lim"><b>Поездка идёт · ${MD[S.ride.b.m].name}</b><span class="sm mut">Нажмите, чтобы открыть таймер</span></span></button>`
    : b
      ? `<button class="li sel" data-a="nav:trips"><span class="dot w"></span><span class="lim"><b>Бронь ${b.id} · ${dayName(b.day)}, ${b.time}</b><span class="sm mut">${MD[b.m].name} · ${STM[b.st].name}</span></span></button>`
      : '';
  return `<div class="pad home"><div class="hc"><div class="hello"><div><div class="mut sm">${greet()}, Айдана</div><h1 class="h1">Куда поедем?</h1></div><button class="ava" data-a="nav:profile" aria-label="Профиль">А</button></div>
<div class="wx"><span class="sun"></span><div style="flex:1"><b>${WEATHER.t}</b> <span class="sm">${WEATHER.d}, ветер ${WEATHER.wind}</span><div class="sm mut">Воздух: AQI ${WEATHER.aqi}, ${WEATHER.aqiT} · хороший день для поездки</div></div></div>
${act}
<button class="aibig" data-a="go:ai"><span><b>Подобрать велосипед с AI</b><span>Опишите поездку — агент подберёт модель, размер рамы, экипировку и оформит бронь</span></span><i>${ic('spark', 26)}</i></button>
<button class="aibig" data-a="tab:b3d" style="background:var(--sup);color:var(--supi)"><span><b>От рамы до Медеу в 3D</b><span>Разбор электро-MTB, подбор под рост и поездка по станциям Алматы</span></span><i>${ic('grid', 26)}</i></button>
<div class="row2"><button class="tile" data-a="nav:catalog">${ic('grid')}<b>Каталог</b><span>${MODELS.length} моделей, 5 типов</span></button><button class="tile" data-a="nav:map">${ic('map')}<b>Станции</b><span>${fleet.filter((u) => u.status === 'free').length} велосипедов свободно</span></button></div></div>
<div class="hc"><div class="sec">Станции на карте<button data-a="nav:map">Открыть</button></div><div class="mapmini">${mapSVG(false)}</div></div>
<div class="hc full"><div class="sec">Популярное<button data-a="nav:catalog">Весь каталог</button></div><div class="hs">${['m5', 'm1', 'm6', 'm3', 'm7', 'm8'].map((id) => mcard(MD[id])).join('')}</div></div></div>`;
}
function stRow(s) {
  const f = freeAt(s.id);
  return `<button class="li" data-a="station:${s.id}"><span class="dot ${f === 0 ? 'b' : f < 3 ? 'w' : 'g'}"></span><span class="lim"><b>${s.name}</b><span class="sm mut">${s.addr} · ${s.el} м</span></span><span class="cnt">${f}<small>свободно</small></span></button>`;
}
function scrMap() {
  return `<div class="pad"><h1 class="h1">Станции проката</h1><p class="sm mut">Город стоит на склоне: на юг всё время в гору. Вернуть велосипед можно на любую станцию.</p></div><div class="mapgrid"><div class="mapfull">${mapSVG(true)}</div><div class="pad">${ST.map(stRow).join('')}</div></div>`;
}
function scrStation() {
  const s = STM[S.sel.st];
  const ms = MODELS.filter((m) => fleet.some((u) => u.st === s.id && u.m === m.id));
  return (
    hdr(s.name, s.addr) +
    `<div class="pad"><div class="sthero"><div><span class="sm mut">Свободно</span><b class="big">${freeAt(s.id)}</b></div><div><span class="sm mut">Высота</span><b>${s.el.toLocaleString('ru-RU')} м</b></div><div><span class="sm mut">Работает</span><b class="nw">08:00–22:00</b></div></div>
${BONUS.includes(s.id) ? '<div class="note"><b>+300 бонусов</b> за возврат велосипеда на эту станцию — сюда велосипеды приходится возить в гору, и их часто не хватает.</div>' : ''}
<div class="sec">Велосипеды на станции</div><div class="stb">${ms
      .map((m) => {
        const c = freeCount(m.id, s.id);
        return `<button class="bkrow" data-a="bike:${m.id}">${bikeSVG(m, 80)}<span class="lim"><b>${m.name}</b><span class="sm mut">${TYPES[m.type]} · от ${fmt(m.ph)}/ч</span></span><span class="pill ${c ? 'g' : 'b'}">${c ? c + ' шт.' : 'занято'}</span></button>`;
      })
      .join('')}</div></div>`
  );
}
function scrCatalog() {
  const list = MODELS.filter((m) => S.filter === 'all' || m.type === S.filter);
  return (
    hdr('Каталог') +
    `<div class="chipsrow">${[['all', 'Все'], ...Object.entries(TYPES)].map(([k, n]) => `<button class="chip ${S.filter === k ? 'on' : ''}" data-a="filter:${k}">${n}</button>`).join('')}</div><div class="pad"><div class="cgrid">${list
      .map((m) => {
        const c = fleet.filter((u) => u.m === m.id && u.status === 'free').length;
        return `<button class="bkcard" data-a="bike:${m.id}"><div class="bkimg" style="--c:${m.color}">${bikeSVG(m, 170)}</div><div class="bkinfo"><span class="sm mut">${TYPES[m.type]}</span><b>${m.name}</b><span class="sm">${m.desc}</span><span class="row"><b>${fmt(m.ph)}<small> / час</small></b><span class="pill ${c ? 'g' : 'b'}">${c} свободно</span></span></div></button>`;
      })
      .join('')}</div></div>`
  );
}
function scrBike() {
  const m = MD[S.sel.m];
  const sizes = SIZES[m.type];
  const rec = A.slots.height ? sizeFor(A.slots.height, m.type) : null;
  if (!sizes.includes(S.sel.size)) {
    const any = (z) => fleet.some((u) => u.m === m.id && u.size === z && u.status === 'free');
    S.sel.size =
      [rec, ...sizes].filter(Boolean).find(any) || rec || sizes[Math.min(1, sizes.length - 1)];
  }
  const sts = ST.filter((s) => fleet.some((u) => u.m === m.id && u.st === s.id)).map((s) => ({
    s,
    c: freeCount(m.id, s.id, S.sel.size),
  }));
  if (!sts.find((x) => x.s.id === S.sel.st && x.c > 0)) {
    const f = sts.find((x) => x.c > 0);
    S.sel.st = f ? f.s.id : sts[0] ? sts[0].s.id : 's1';
  }
  const ok = freeCount(m.id, S.sel.st, S.sel.size) > 0;
  return (
    hdr(m.name, TYPES[m.type]) +
    `<div class="pad"><div class="two"><div class="col"><div class="bkimg big2" style="--c:${m.color}">${bikeSVG(m, 250)}</div><p>${m.desc}</p>
<div class="spec"><div><span>Вес</span><b>${m.w}</b></div><div><span>Привод</span><b>${m.drive}</b></div></div>
<div class="sec">Тарифы</div><div class="prices"><div><span>Час</span><b>${fmt(m.ph)}</b></div><div><span>4 часа</span><b>${fmt(m.p4)}</b></div><div><span>Сутки</span><b>${fmt(m.pd)}</b></div></div></div><div class="aside"><div class="sec">Размер рамы</div><div class="sizes">${sizes.map((z) => `<button class="sz ${S.sel.size === z ? 'on' : ''}" data-a="size:${z}">${rec === z ? '<em>ваш</em>' : ''}<b>${z}</b><span>${SZH[z]}</span></button>`).join('')}</div>
${rec ? '' : '<p class="sm mut">Не знаете размер? AI-агент подберёт его по росту.</p>'}
<div class="sec">Где взять · размер ${S.sel.size}</div>${sts.map((x) => `<button class="li ${S.sel.st === x.s.id ? 'sel' : ''}" data-a="bst:${x.s.id}" ${x.c ? '' : 'disabled'}><span class="radio ${S.sel.st === x.s.id ? 'on' : ''}"></span><span class="lim"><b>${x.s.name}</b><span class="sm mut">${x.s.addr}</span></span><span class="pill ${x.c ? 'g' : 'b'}">${x.c ? x.c + ' шт.' : 'нет'}</span></button>`).join('')}
<div class="cta"><button class="btn" data-a="book" ${ok ? '' : 'disabled'}>${ok ? 'Забронировать' : 'Нет свободных этого размера'}</button></div></div></div></div>`
  );
}
function scrBooking() {
  const c = S.cart;
  if (!c) return scrHome();
  const m = MD[c.m],
    t = totals(c);
  const sts = ST.filter((s) => fleet.some((u) => u.m === c.m && u.st === s.id));
  const sl = slots(c.day);
  const todayHas = slots('today').length > 0;
  const hrs = c.dur === '24' ? 0 : +c.dur;
  const save = c.dur === '4' ? m.ph * 4 - m.p4 : 0;
  return (
    hdr('Бронирование') +
    `<div class="pad"><div class="two"><div class="col">
<div class="sumbike">${bikeSVG(m, 92)}<div><b>${m.name}</b><span class="sm mut">${TYPES[m.type]} · размер ${c.size}</span></div><button class="lnk" data-a="bike:${c.m}">Изменить</button></div>
<div class="sec">Станция выдачи</div><div class="chipsw">${sts
      .map((s) => {
        const n = freeCount(c.m, s.id, c.size);
        return `<button class="chip ${c.st === s.id ? 'on' : ''}" data-a="c-st:${s.id}" ${n ? '' : 'disabled'}>${s.short} · ${n}</button>`;
      })
      .join('')}</div>
<div class="sec">Когда</div><div class="seg"><button class="${c.day === 'today' ? 'on' : ''}" data-a="c-day:today" ${todayHas ? '' : 'disabled'}>Сегодня</button><button class="${c.day === 'tomorrow' ? 'on' : ''}" data-a="c-day:tomorrow">Завтра</button></div>
${todayHas ? '' : '<p class="sm mut">Сегодня станции уже закрываются — ближайшие слоты завтра.</p>'}
<div class="slots">${sl.map((x) => `<button class="slot ${c.time === x.t ? 'on' : ''}" data-a="c-time:${x.t}" ${x.busy ? 'disabled' : ''}>${x.t}</button>`).join('')}</div>
<div class="sec">Длительность</div><div class="durs">${DUR.map(([k, n]) => {
      const p = priceOf(m, k);
      const e =
        k === '4'
          ? `<em>−${fmt(m.ph * 4 - m.p4)}</em>`
          : k === '24'
            ? `<em>выгодно от ${Math.ceil(m.pd / m.ph)} ч</em>`
            : '';
      return `<button class="dur ${c.dur === k ? 'on' : ''}" data-a="c-dur:${k}"><span>${n}${e}</span><b class="nw">${fmt(p)}</b></button>`;
    }).join('')}</div>
<div class="sec">Экипировка</div><div class="accs">${ACC.filter(
      (a) => a.id !== 'seat' || m.type === 'city'
    )
      .map(
        (a) =>
          `<button class="acc ${c.acc.includes(a.id) ? 'on' : ''}" data-a="c-acc:${a.id}"><span><b>${a.n}</b><br><span>${fmt(a.p)}</span></span><span class="ck">${c.acc.includes(a.id) ? ic('check', 14) : ''}</span></button>`
      )
      .join('')}</div>
<button class="tgl ${c.ins ? 'on' : ''}" data-a="c-ins"><span class="sw"></span><span class="lim"><b>Защита поездки · 490 ₸</b><span class="mut">Прокол, мелкий ремонт и царапины — без доплат</span></span></button>
<div class="sec">Промокод</div><div class="promo"><input id="promo" placeholder="Например, IITU" value="${esc(S.promoIn)}" autocomplete="off"><button data-a="promo">Применить</button></div>
${S.promoErr ? `<span class="err">${S.promoErr}</span>` : S.promo ? `<span class="sm" style="color:var(--ok);font-weight:700">Промокод ${S.promo}: −${PROMOS[S.promo] * 100}% на аренду</span>` : ''}
</div><div class="aside"><div class="sec">Итого</div><div class="bill"><div><span>Аренда · ${durName(c.dur)}</span><b>${fmt(t.bike)}</b></div>${t.acc ? `<div><span>Экипировка</span><b>${fmt(t.acc)}</b></div>` : ''}${t.ins ? `<div><span>Защита поездки</span><b>${fmt(t.ins)}</b></div>` : ''}${t.disc ? `<div><span>Скидка</span><b style="color:var(--ok)">−${fmt(t.disc)}</b></div>` : ''}<div class="tot"><span>Итого</span><span class="v">${fmt(t.total)}</span></div></div>
<div class="dep"><b>Залог без документов</b><span class="sm">На карте временно блокируется ${fmt(t.dep)} вместо удостоверения личности. Сумма не списывается и освобождается сразу после возврата.</span></div>
<div class="cta"><button class="btn" data-a="topay" ${freeCount(c.m, c.st, c.size) ? '' : 'disabled'}>Перейти к оплате · ${fmt(t.total)}</button></div></div></div></div>`
  );
}
const PMI = { kaspi: 'QR', card: 'VISA', apple: ' Pay' };
function scrPay() {
  const c = S.cart;
  if (!c) return scrHome();
  const t = totals(c),
    m = MD[c.m],
    p = S.pay;
  return (
    hdr('Оплата') +
    `<div class="pad"><div class="paysum"><span class="sm mut">К оплате</span><b class="big">${fmt(t.total)}</b><span class="sm mut">${m.name} · ${durName(c.dur)} · ${dayName(c.day)}, ${c.time} · ${STM[c.st].short}</span></div>
<div class="sec">Способ оплаты</div>${[
      ['kaspi', 'Kaspi QR', 'Оплата в приложении Kaspi.kz'],
      ['card', 'Банковская карта', 'Visa, Mastercard · 3-D Secure'],
      ['apple', 'Apple Pay', 'Face ID или Touch ID'],
    ]
      .map(
        ([k, n, d]) =>
          `<button class="pm ${p.method === k ? 'on' : ''}" data-a="pm:${k}"><span class="pmi ${k}">${PMI[k]}</span><span class="lim"><b>${n}</b><span class="sm mut">${d}</span></span><span class="radio"></span></button>`
      )
      .join('')}
${p.method === 'card' ? `<div class="cardf"><label class="full">Номер карты<input id="cn" inputmode="numeric" maxlength="19" value="${esc(p.card.n)}"></label><label>Срок, ММ/ГГ<input id="ce" maxlength="5" value="${esc(p.card.e)}"></label><label>CVC<input id="cc" inputmode="numeric" maxlength="3" value="${esc(p.card.c)}"></label></div><span class="sm mut">Тестовая карта уже подставлена</span>` : ''}
${p.err && !p.step ? `<span class="err">${p.err}</span>` : ''}
<div class="dep"><b>Холд ${fmt(t.dep)} вместо удостоверения</b><span class="sm">Блокируем сумму на время аренды и автоматически освобождаем после возврата. Если велосипед повреждён — спишем только стоимость ремонта по фото-осмотру.</span></div>
<p class="sm mut">Платёжный шлюз работает в демо-режиме: деньги не списываются.</p></div>
<div class="cta"><button class="btn" data-a="paynow">Оплатить ${fmt(t.total)}</button></div>`
  );
}
function ovlHTML() {
  const p = S.pay;
  if (!p.step) return '';
  const t = S.cart ? totals(S.cart) : { total: 0, dep: 0 };
  if (p.step === 'qr')
    return `<div class="sheet"><div class="grab"></div><b class="h2">Kaspi QR</b><p class="sm mut">Откройте Kaspi.kz → «Kaspi QR» и наведите камеру на код</p><div class="qrbox">${qr('KASPI-' + t.total, 170)}</div><b class="big" style="text-align:center">${fmt(t.total)}</b><button class="btn" data-a="kaspi-ok">Оплачено в Kaspi (симуляция)</button><button class="btn ghost" data-a="pay-x">Отмена</button></div>`;
  if (p.step === 'proc')
    return `<div class="sheet c"><div class="spin"></div><b>${p.msg || 'Связываемся с банком…'}</b><span class="sm mut">Холд залога ${fmt(t.dep)}</span></div>`;
  if (p.step === '3ds')
    return `<div class="sheet"><div class="grab"></div><b class="h2">3-D Secure · ваш банк</b><p class="sm">Подтвердите оплату ${fmt(t.total)} в TauRide. Код отправлен на +7 7•• ••• •• 12.</p><input id="otp" class="inp1" inputmode="numeric" maxlength="6" placeholder="Код из SMS" autocomplete="one-time-code"><span class="sm mut">Демо: подойдёт любой код из 4–6 цифр</span>${p.err ? `<span class="err">${p.err}</span>` : ''}<button class="btn" data-a="otp-ok">Подтвердить</button><button class="btn ghost" data-a="pay-x">Отмена</button></div>`;
  if (p.step === 'face')
    return `<div class="sheet c dark"><b>Apple Pay</b><div class="face">${ic('face', 52)}</div><b>${fmt(t.total)}</b><span class="sm">Подтвердите с помощью Face ID</span></div>`;
  if (p.step === 'ok')
    return `<div class="sheet c"><div class="okc">${ic('check', 36)}</div><b class="h2">Оплачено</b><span class="sm mut">Залог заблокирован, чек отправлен</span></div>`;
  return '';
}
const findB = (id) => BK.find((b) => b.id === id);
function scrDone() {
  const b = findB(S.sel.bk);
  if (!b) return scrHome();
  const m = MD[b.m],
    s = STM[b.st],
    t = b.t;
  return `<div class="pad done"><div class="okc big">${ic('check', 40)}</div><h1 class="h1">Велосипед забронирован</h1><p class="sm mut">На станции отсканируйте QR на раме — замок откроется сам. Персонал не нужен.</p>
<div class="ticket"><div class="qrbox">${qr(b.id, 150)}</div><div class="code">${b.id}</div><div class="tk"><span>Велосипед</span><b>${m.name}, ${b.size}</b><span>Станция</span><b>${s.name}</b><span>Начало</span><b>${dayName(b.day)}, ${b.time}</b><span>Тариф</span><b>${durName(b.dur)}</b><span>Залог</span><b>${fmt(b.dep)} (холд)</b></div></div>
<details class="rcpt"><summary>Фискальный чек</summary><div><span>ТОО «TauRide» (демо)</span><span>Чек № ${b.id.slice(3)}</span></div><div><span>Аренда, ${durName(b.dur)}</span><b>${fmt(t.bike)}</b></div>${b.acc.map((a) => `<div><span>${ACM[a].n}</span><span>${fmt(ACM[a].p)}</span></div>`).join('')}${t.ins ? `<div><span>Защита поездки</span><span>${fmt(t.ins)}</span></div>` : ''}${t.disc ? `<div><span>Скидка</span><span>−${fmt(t.disc)}</span></div>` : ''}<div><b>Итого</b><b>${fmt(t.total)}</b></div><div><span>Оплата</span><span>${{ kaspi: 'Kaspi QR', card: 'Карта •4242', apple: 'Apple Pay' }[b.pm]}</span></div><div><span>Передан в ОФД</span><span>${clock()}</span></div></details>
<p class="sm mut">Бесплатная отмена — до начала аренды.</p><button class="btn" data-a="nav:trips">Мои поездки</button><button class="btn ghost" data-a="nav:home">На главную</button></div>`;
}
function tripCard(b) {
  const m = MD[b.m],
    s = STM[b.st];
  const a = b.status === 'active';
  return `<div class="trip"><div class="t1"><span class="pill ${a ? 'g' : 'w'}">${a ? 'В пути' : 'Забронировано'}</span><span class="sm mut">${b.id}</span></div><div style="display:flex;gap:10px;align-items:center">${bikeSVG(m, 84)}<div class="lim"><b>${m.name} · ${b.size}</b><span class="sm mut">${s.name} · ${dayName(b.day)}, ${b.time} · ${durName(b.dur)}</span></div></div>
<div class="bb">${a ? `<button class="btn" style="grid-column:1/-1" data-a="trip-open:${b.id}">Открыть поездку</button>` : `<button class="btn ghost" data-a="trip-cancel:${b.id}">Отменить</button><button class="btn" data-a="trip-start:${b.id}">Получить</button>`}</div></div>`;
}
function scrTrips() {
  const cur = S.my.filter((b) => b.status === 'booked' || b.status === 'active');
  const past = S.my.filter((b) => b.status === 'done' || b.status === 'cancel');
  return `<div class="pad"><h1 class="h1">Мои поездки</h1>${cur.length ? cur.map(tripCard).join('') : `<div class="empty"><b>Активных броней нет</b><span class="sm mut">Подберите велосипед с AI-агентом или в каталоге</span><button class="btn" data-a="nav:ai">Подобрать с AI</button></div>`}
<div class="sec">История</div><div>${past.map((b) => `<div class="hrow"><span><b>${MD[b.m].name}</b><br><span class="mut">Сегодня · ${STM[b.st].short}${b.res ? ' · ' + num(b.res.km) + ' км' : ''}</span></span><b class="nw">${b.status === 'cancel' ? 'отменена' : fmt(b.sum + (b.res ? b.res.over : 0))}</b></div>`).join('')}${HIST.map((h) => `<div class="hrow"><span><b>${MD[h.m].name}</b><br><span class="mut">${h.d} · ${STM[h.st].short} · ${num(h.km)} км · ${h.min} мин</span></span><b class="nw">${fmt(h.sum)}</b></div>`).join('')}</div></div>`;
}
function scrUnlock() {
  const b = findB(S.sel.bk);
  if (!b) return scrTrips();
  const m = MD[b.m],
    n = S.photos.length,
    PH = ['Спереди', 'Сзади', 'Сбоку', 'Колёса и тормоза'];
  return (
    hdr('Получение велосипеда', b.id + ' · ' + STM[b.st].name) +
    `<div class="pad"><div class="stepper"><span class="${n < 4 ? 'on' : 'ok'}">1. Фото-осмотр</span><span class="${n === 4 ? 'on' : ''}">2. Разблокировка</span></div>
<p class="sm">Сфотографируйте ${m.name} с четырёх сторон. Фото сохраняются в брони — при возврате не будет споров о царапинах.</p>
<div class="photos">${PH.map((p, i) => `<button class="ph ${S.photos.includes(i) ? 'ok' : ''}" data-a="photo:${i}">${S.photos.includes(i) ? ic('check', 26) : ic('cam', 26)}<span>${p}</span></button>`).join('')}</div>
${S.unlocking ? '<div class="unl"><div class="spin"></div><b>Открываем замок…</b></div>' : `<button class="btn" data-a="unlock" ${n < 4 ? 'disabled' : ''}>${n < 4 ? 'Осталось фото: ' + (4 - n) : 'Сканировать QR на раме'}</button>`}</div>`
  );
}
function rideVals() {
  const r = S.ride,
    m = MD[r.b.m];
  const inc = durMin(r.b.dur) + r.extra,
    t = r.sim,
    over = Math.max(0, t - inc);
  const spd = m.type === 'ebike' ? 18 : m.type === 'kids' ? 8 : 13;
  const km = (t * spd) / 60;
  const overSum = Math.ceil(over) * Math.ceil(m.ph / 60);
  const left = inc - t;
  return {
    time: pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60)),
    pct: Math.min(100, (t / inc) * 100),
    left:
      over > 0
        ? `Тариф закончился ${Math.floor(over)} мин назад — доплата ${Math.ceil(m.ph / 60)} ₸/мин`
        : `По тарифу осталось ${Math.floor(left / 60)} ч ${pad(Math.floor(left % 60))} мин`,
    km,
    overSum,
  };
}
function scrRide() {
  const r = S.ride;
  if (!r) return scrTrips();
  const b = r.b,
    m = MD[b.m],
    v = rideVals();
  return `<div class="pad ride"><div class="rtop"><span class="pill g">В пути</span><b>${m.name} · ${b.size}</b><span class="sm mut">${b.id} · старт: ${STM[b.st].name}</span></div>
<div><div class="timer" id="r-time">${v.time}</div><span class="sm mut">часы : минуты</span></div><div class="bar"><i id="r-bar" style="width:${v.pct}%"></i></div><div class="sm mut" id="r-left">${v.left}</div>
<div class="rgrid"><div><span class="sm mut">Расстояние</span><b id="r-km">${num(v.km)} км</b></div><div><span class="sm mut">CO₂ не выброшено</span><b id="r-co2">${num(v.km * 0.15, 2)} кг</b></div><div><span class="sm mut">Доплата сверх тарифа</span><b id="r-over">${fmt(v.overSum)}</b></div><div><span class="sm mut">Оплачено</span><b>${fmt(b.sum)}</b></div></div>
<button class="tgl ${r.fast ? 'on' : ''}" data-a="speed"><span class="sw"></span><span>Ускорить время для демо: 1 сек = 1 мин</span></button>
<button class="btn ghost" data-a="extend">Продлить на 1 час · ${fmt(m.ph)}</button><button class="btn" data-a="finish">Завершить поездку</button></div>`;
}
function scrFinish() {
  if (!S.ride) return scrTrips();
  return (
    hdr('Возврат велосипеда') +
    `<div class="pad"><p class="sm">Верните велосипед на любую станцию. Там, где велосипедов не хватает, начислим бонусы.</p>${ST.map((s) => `<button class="li ${S.ret === s.id ? 'sel' : ''}" data-a="ret:${s.id}"><span class="radio ${S.ret === s.id ? 'on' : ''}"></span><span class="lim"><b>${s.name}</b><span class="sm mut">${s.addr}</span></span>${BONUS.includes(s.id) ? '<span class="pill a">+300</span>' : ''}</button>`).join('')}</div><div class="cta"><button class="btn" data-a="endride" ${S.ret ? '' : 'disabled'}>Сдать велосипед</button></div>`
  );
}
function scrSummary() {
  const l = S.last;
  if (!l) return scrHome();
  return `<div class="pad done"><div class="okc big">${ic('check', 40)}</div><h1 class="h1">Поездка завершена</h1>
<div class="stats"><div><b>${l.time}</b><span>в пути</span></div><div><b>${num(l.km)} км</b><span>расстояние</span></div><div><b>${num(l.km * 0.15, 2)} кг</b><span>CO₂ не выброшено</span></div><div><b>${fmt(l.total)}</b><span>итого за поездку</span></div></div>
<div class="bill">${l.over ? `<div><span>Доплата сверх тарифа</span><b>${fmt(l.over)}</b></div>` : ''}<div><span>Залог ${fmt(l.dep)}</span><b style="color:var(--ok)">освобождён</b></div>${l.bonus ? `<div><span>Бонус за возврат на «${STM[l.ret].short}»</span><b style="color:var(--acc)">+${l.bonus}</b></div>` : ''}</div>
<b>Как прошла поездка?</b><div class="stars">${[1, 2, 3, 4, 5].map((i) => `<button class="${S.rate >= i ? 'on' : ''}" data-a="rate:${i}" aria-label="${i}">★</button>`).join('')}</div>
<button class="btn" data-a="nav:home">Готово</button></div>`;
}
function scrProfile() {
  const u = S.user;
  return `<div class="pad"><div class="hello"><div><h1 class="h1">Айдана</h1><span class="sm mut">+7 701 ••• •• 12 · с октября 2026</span></div><span class="ava">А</span></div>
<div class="stats"><div><b>${u.rides}</b><span>поездок</span></div><div><b>${num(u.km)} км</b><span>проехано</span></div><div><b>${num(u.co2)} кг</b><span>CO₂ вместо поездок на авто</span></div><div><b>${u.bonus}</b><span>бонусов = ${fmt(u.bonus)}</span></div></div>
<div class="sec">Достижения</div><div class="badges"><div class="badge"><i>${ic('check', 26)}</i>Первая поездка</div><div class="badge"><i>${ic('leaf', 26)}</i>5 кг CO₂</div><div class="badge ${HIST.some((h) => h.st === 's8') ? '' : 'off'}"><i>${ic('mount', 26)}</i>Покоритель Медеу</div><div class="badge off"><i>${ic('bolt', 26)}</i>100 км</div></div>
<div class="sec">Оплата</div><div class="li"><span class="pmi kaspi">QR</span><span class="lim"><b>Kaspi QR</b><span class="sm mut">Основной способ</span></span></div><div class="li"><span class="pmi card">VISA</span><span class="lim"><b>Visa •4242</b><span class="sm mut">Для холда залога</span></span></div>
<div class="sec">Настройки</div><div class="li"><span class="lim"><b>Язык</b><span class="sm mut">Русский · Қазақша · English</span></span></div>
<button class="btn dk" data-a="tab:admin">Панель сотрудника</button><button class="btn ghost" data-a="tab:about">О проекте</button></div>`;
}
