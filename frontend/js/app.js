/* TauRide · Обработчики событий и запуск приложения */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const [a, ...rest] = el.dataset.a.split(':');
  const v = rest.join(':');
  const c = S.cart;
  switch (a) {
    case 'tab':
      S.tab = v;
      renderMain();
      window.scrollTo(0, 0);
      break;
    case 'trace':
      S.showTrace = !S.showTrace;
      renderMain();
      break;
    case 'nav':
      S.hist = [];
      go(v, false);
      break;
    case 'go':
      go(v);
      break;
    case 'back':
      back();
      break;
    case 'station':
      S.sel.st = v;
      go('station');
      break;
    case 'bike':
      S.sel.m = v;
      S.sel.size = null;
      go('bike');
      break;
    case 'bst':
      S.sel.st = v;
      renderPhone();
      break;
    case 'size':
      S.sel.size = v;
      renderPhone();
      break;
    case 'filter':
      S.filter = v;
      renderPhone();
      break;
    case 'book':
      startCart({
        m: S.sel.m,
        size: S.sel.size,
        st: S.sel.st,
        acc:
          MD[S.sel.m].type === 'mtb' || MD[S.sel.m].type === 'ebike'
            ? ['helmet', 'water']
            : ['helmet'],
      });
      go('booking');
      break;
    case 'c-st':
      c.st = v;
      renderPhone();
      break;
    case 'c-day': {
      const d = defSlot(v);
      c.day = d.day;
      c.time = d.time;
      renderPhone();
      break;
    }
    case 'c-time':
      c.time = v;
      renderPhone();
      break;
    case 'c-dur':
      c.dur = v;
      renderPhone();
      break;
    case 'c-acc':
      c.acc = c.acc.includes(v) ? c.acc.filter((x) => x !== v) : [...c.acc, v];
      renderPhone();
      break;
    case 'c-ins':
      c.ins = !c.ins;
      renderPhone();
      break;
    case 'promo': {
      const k = S.promoIn.trim().toUpperCase();
      if (PROMOS[k]) {
        S.promo = k;
        S.promoErr = '';
        toast('Промокод применён');
      } else {
        S.promo = null;
        S.promoErr = k ? 'Такого промокода нет. Попробуйте IITU' : 'Введите промокод';
      }
      renderPhone();
      break;
    }
    case 'topay':
      S.pay.err = '';
      go('pay');
      break;
    case 'pm':
      S.pay.method = v;
      S.pay.err = '';
      renderPhone();
      break;
    case 'paynow':
      startPay();
      break;
    case 'kaspi-ok':
      step('proc', 'Ждём подтверждение от Kaspi…');
      later(payOk, 1200);
      break;
    case 'otp-ok': {
      const o = $('#otp');
      if (!o || !/^\d{4,6}$/.test(o.value)) {
        S.pay.err = 'Введите 4–6 цифр';
        renderPhone();
        break;
      }
      S.pay.err = '';
      step('proc', 'Подтверждаем платёж…');
      later(payOk, 900);
      break;
    }
    case 'pay-x':
      payX();
      break;
    case 'trip-start':
      S.sel.bk = v;
      S.photos = [];
      S.unlocking = false;
      go('unlock');
      break;
    case 'trip-cancel': {
      const b = findB(v);
      b.status = 'cancel';
      const u = fleet.find((x) => x.id === b.unit);
      if (u && u.status === 'booked') u.status = 'free';
      toast('Бронь отменена, деньги вернутся на карту');
      renderPhone();
      break;
    }
    case 'trip-open':
      openRide(v);
      break;
    case 'photo': {
      const i = +v;
      S.photos = S.photos.includes(i) ? S.photos.filter((x) => x !== i) : [...S.photos, i];
      renderPhone();
      break;
    }
    case 'unlock':
      S.unlocking = true;
      renderPhone();
      setTimeout(() => {
        S.unlocking = false;
        startRide(findB(S.sel.bk));
        toast('Замок открыт — хорошей поездки!');
        S.hist = ['trips'];
        go('ride', false);
      }, 1200);
      break;
    case 'speed':
      S.ride.fast = !S.ride.fast;
      renderPhone();
      break;
    case 'extend': {
      const m = MD[S.ride.b.m];
      S.ride.extra += 60;
      S.ride.b.sum += m.ph;
      toast('Продлено на час · ' + fmt(m.ph));
      renderPhone();
      break;
    }
    case 'finish':
      S.ret = null;
      go('finish');
      break;
    case 'ret':
      S.ret = v;
      renderPhone();
      break;
    case 'endride':
      endRide();
      S.hist = [];
      go('summary', false);
      break;
    case 'rate':
      S.rate = +v;
      renderPhone();
      if (+v >= 4) toast('Спасибо за оценку!');
      break;
    case 'say':
      userSay(el.dataset.t);
      break;
    case 'demo':
      S.showTrace = false;
      S.hist = [];
      go('ai', false);
      userSay(el.dataset.t);
      break;
    case 'adm-give': {
      const b = findB(v);
      b.status = 'active';
      const u = fleet.find((x) => x.id === b.unit);
      if (u) u.status = 'rent';
      toast('Велосипед выдан · ' + b.id);
      renderMain();
      break;
    }
    case 'adm-take': {
      const b = findB(v);
      b.status = 'done';
      const u = fleet.find((x) => x.id === b.unit);
      if (u) u.status = 'free';
      if (S.ride && S.ride.b === b) S.ride = null;
      toast('Велосипед принят · ' + b.id);
      renderMain();
      break;
    }
    case 'adm-move': {
      const x = moves()[+v];
      if (!x) break;
      const pref = ['s8', 's7'].includes(x.to) ? ['ebike', 'mtb'] : [];
      const pool = fleet
        .filter((u) => u.st === x.from && u.status === 'free')
        .sort(
          (a, b) => (pref.includes(MD[b.m].type) ? 1 : 0) - (pref.includes(MD[a.m].type) ? 1 : 0)
        );
      pool.slice(0, x.k).forEach((u) => (u.st = x.to));
      toast(`Задача курьеру: ${x.k} вел. ${STM[x.from].short} → ${STM[x.to].short}`);
      renderMain();
      break;
    }
    case 'adm-svc': {
      const u = fleet.find((x) => x.id === v);
      if (u.status === 'service') {
        u.status = 'free';
        u.km = 0;
        toast(u.id + ' вернулся в строй');
      } else {
        u.status = 'service';
        toast(u.id + ' отправлен на ТО');
      }
      renderMain();
      break;
    }
    case 'adm-ff':
      S.fleetF = v;
      renderMain();
      break;
    case 'fc-w':
    case 'fc-t':
    case 'fc-r': {
      if (!window.FCS) break;
      FCS[a === 'fc-w' ? 'wk' : a === 'fc-t' ? 't' : 'r'] = +v;
      fcApply();
      renderMain();
      break;
    }
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'aiform') {
    e.preventDefault();
    const i = $('#aiin');
    const t = i.value;
    i.value = '';
    userSay(t);
    setTimeout(() => {
      const n = $('#aiin');
      if (n) n.focus();
    }, 760);
  }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'promo') S.promoIn = t.value;
  else if (t.id === 'cn') {
    const d = t.value.replace(/\D/g, '').slice(0, 16);
    t.value = d.replace(/(\d{4})(?=\d)/g, '$1 ');
    S.pay.card.n = t.value;
  } else if (t.id === 'ce') {
    let d = t.value.replace(/\D/g, '').slice(0, 4);
    if (d.length > 2) d = d.slice(0, 2) + '/' + d.slice(2);
    t.value = d;
    S.pay.card.e = d;
  } else if (t.id === 'cc') {
    t.value = t.value.replace(/\D/g, '').slice(0, 3);
    S.pay.card.c = t.value;
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'promo') {
    e.preventDefault();
    const b = document.querySelector('[data-a="promo"]');
    if (b) b.click();
  }
});
renderMain();
