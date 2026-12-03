/* TauRide · Тарифы, расчёт стоимости, проверка карты (алгоритм Луна), слоты времени */
function totals(c) {
  const m = MD[c.m];
  const bike = priceOf(m, c.dur);
  const acc = c.acc.reduce((a, id) => a + ACM[id].p, 0);
  const ins = c.ins ? 490 : 0;
  const disc = S.promo ? Math.round(bike * PROMOS[S.promo]) : 0;
  return {
    bike,
    acc,
    ins,
    disc,
    total: bike + acc + ins - disc,
    dep: m.type === 'ebike' ? 40000 : m.type === 'kids' ? 10000 : 20000,
  };
}
function luhn(n) {
  n = n.replace(/\D/g, '');
  if (n.length < 13) return false;
  let s = 0,
    alt = false;
  for (let i = n.length - 1; i >= 0; i--) {
    let d = +n[i];
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    s += d;
    alt = !alt;
  }
  return s % 10 === 0;
}
function slots(day) {
  const now = new Date(),
    out = [];
  for (let h = 8; h <= 20; h++)
    for (const mi of [0, 30]) {
      const t = new Date();
      if (day === 'tomorrow') t.setDate(t.getDate() + 1);
      t.setHours(h, mi, 0, 0);
      if (t < now) continue;
      out.push({ t: pad(h) + ':' + pad(mi), busy: (h * 7 + mi) % 11 === 0 });
    }
  return out;
}
function defSlot(day) {
  const d = day || (slots('today').some((x) => !x.busy) ? 'today' : 'tomorrow');
  const f = slots(d).find((x) => !x.busy);
  return { day: d, time: f ? f.t : '10:00' };
}
function startCart(o) {
  const sl = defSlot();
  S.cart = Object.assign({ dur: '2', acc: ['helmet'], ins: true, day: sl.day, time: sl.time }, o);
  S.promo = null;
  S.promoIn = '';
  S.promoErr = '';
}
