/* TauRide · Оплата (Kaspi QR, карта + 3-D Secure, Apple Pay), создание брони, поездка и возврат */
let tmr = [];
const later = (f, ms) => tmr.push(setTimeout(f, ms));
function step(s, msg) {
  S.pay.step = s;
  S.pay.msg = msg || '';
  renderPhone();
}
function payX() {
  tmr.forEach(clearTimeout);
  tmr = [];
  S.pay.err = '';
  step(null);
}
function payOk() {
  step('ok');
  later(() => {
    S.pay.step = null;
    createBooking();
    S.hist = ['home'];
    go('done', false);
  }, 900);
}
function startPay() {
  const p = S.pay;
  p.err = '';
  if (p.method === 'card') {
    const c = p.card;
    if (!luhn(c.n)) {
      p.err = 'Неверный номер карты';
      return renderPhone();
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(c.e)) {
      p.err = 'Срок действия — в формате ММ/ГГ';
      return renderPhone();
    }
    if (!/^\d{3}$/.test(c.c)) {
      p.err = 'CVC — три цифры';
      return renderPhone();
    }
    step('proc', 'Проверяем карту…');
    later(() => {
      S.pay.err = '';
      step('3ds');
    }, 1100);
  } else if (p.method === 'kaspi') step('qr');
  else {
    step('face');
    later(() => {
      step('proc', 'Оплата и холд залога…');
      later(payOk, 1000);
    }, 1400);
  }
}
function createBooking() {
  const c = S.cart,
    t = totals(c);
  const u = fleet.find(
    (u) => u.m === c.m && u.st === c.st && u.size === c.size && u.status === 'free'
  );
  if (u) u.status = 'booked';
  const b = {
    id: 'TR-' + (4600 + Math.floor(Math.random() * 390)),
    who: 'Айдана (вы)',
    m: c.m,
    size: c.size,
    st: c.st,
    day: c.day,
    time: c.time,
    dur: c.dur,
    acc: [...c.acc],
    ins: c.ins,
    sum: t.total,
    dep: t.dep,
    t,
    status: 'booked',
    unit: u ? u.id : null,
    pm: S.pay.method,
    mine: true,
  };
  BK.unshift(b);
  S.my.unshift(b);
  S.sel.bk = b.id;
  toast('Бронь ' + b.id + ' создана — она уже видна в панели сотрудника');
}
function startRide(b) {
  b.status = 'active';
  const u = fleet.find((x) => x.id === b.unit);
  if (u) u.status = 'rent';
  S.ride = { b, sim: 0, extra: 0, fast: true };
}
function openRide(id) {
  const b = findB(id);
  if (!b) return;
  if (!S.ride || S.ride.b !== b) {
    if (b.status !== 'active') b.status = 'active';
    const u = fleet.find((x) => x.id === b.unit);
    if (u) u.status = 'rent';
    S.ride = { b, sim: 0, extra: 0, fast: true };
  }
  S.hist = ['trips'];
  go('ride', false);
}
function endRide() {
  const r = S.ride,
    b = r.b,
    v = rideVals();
  const u = fleet.find((x) => x.id === b.unit);
  if (u) {
    u.status = 'free';
    u.st = S.ret;
    u.km += Math.round(v.km);
  }
  const bonus = BONUS.includes(S.ret) ? 300 : 0;
  b.status = 'done';
  b.res = { km: v.km, over: v.overSum };
  S.user.rides++;
  S.user.km += v.km;
  S.user.co2 += v.km * 0.15;
  S.user.bonus += bonus;
  S.last = {
    time: v.time.replace(':', ' ч ') + ' мин',
    km: v.km,
    total: b.sum + v.overSum,
    over: v.overSum,
    dep: b.dep,
    bonus,
    ret: S.ret,
  };
  S.ride = null;
  S.rate = 0;
  toast('Залог освобождён' + (bonus ? ' · +300 бонусов' : ''));
}
setInterval(() => {
  const e = $('#sbt');
  if (e) e.textContent = clock();
  const r = S.ride;
  if (!r) return;
  r.sim += r.fast ? 1 : 1 / 60;
  if (S.tab === 'client' && S.scr === 'ride') {
    const v = rideVals();
    const q = (id, t) => {
      const x = $('#' + id);
      if (x) x.textContent = t;
    };
    q('r-time', v.time);
    q('r-left', v.left);
    q('r-km', num(v.km) + ' км');
    q('r-co2', num(v.km * 0.15, 2) + ' кг');
    q('r-over', fmt(v.overSum));
    const bar = $('#r-bar');
    if (bar) bar.style.width = v.pct + '%';
  }
}, 1000);
