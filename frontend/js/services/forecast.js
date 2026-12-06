/* TauRide · Прогноз спроса из ML-модели (ml/train.py → js/data/forecast.js).
   Модель заранее посчитала 32 сценария (будни/выходной × температура × дождь) — панель сотрудника переключает их мгновенно.
   Если файл прогноза не загрузился — остаются демо-значения из demo-data.js. */
(function () {
  const F = window.FORECAST;
  if (!F || !F.scenarios) return;
  const TEMPS = [-5, 0, 5, 10, 15, 20, 25, 30];
  const tm = new Date(Date.now() + 864e5),
    tw = tm.getDay(),
    tt = parseInt(String(WEATHER.t).replace('+', ''), 10) || 10;
  // старт: завтрашний день недели и ближайшая к текущей погоде температура, без дождя
  window.FCS = {
    wk: tw === 0 || tw === 6 ? 1 : 0,
    t: TEMPS.reduce((a, b) => (Math.abs(b - tt) < Math.abs(a - tt) ? b : a)),
    r: 0,
  };
  window.FC_TEMPS = TEMPS;
  const sc = (wk, t, r) => F.scenarios['w' + wk + '_t' + t + '_r' + r];
  window.fcApply = function () {
    const c = window.FCS,
      s = sc(c.wk, c.t, c.r),
      ref = sc(c.wk, 10, 0);
    for (const id in s.st) {
      // прогноз на 3 часа по станции = самое «горячее» окно из 3 подряд идущих часов
      const a = s.st[id];
      let best = 0;
      for (let i = 0; i + 2 < a.length; i++) best = Math.max(best, a[i] + a[i + 1] + a[i + 2]);
      DEM[id] = Math.max(1, Math.round(best));
    }
    window.FC_HOURS = F.hours;
    window.FC_DEMAND = s.tot.map((v) => Math.max(1, Math.round(v)));
    const sum = (a) => a.reduce((x, y) => x + y, 0),
      mx = Math.max(...s.tot);
    window.FC_TOTAL = Math.round(sum(s.tot));
    window.FC_PEAK = F.hours[s.tot.indexOf(mx)];
    window.FC_VS = sum(s.tot) / sum(ref.tot); // во сколько раз спрос выше/ниже, чем при +10° без дождя в тот же тип дня
  };
  // Динамическая цена: спрос на 3 часа против свободных великов на станции. Это рекомендация сотруднику, не автоматическое списание.
  window.priceK = function (id) {
    const f = freeAt(id),
      r = DEM[id] / Math.max(1, f);
    return r >= 1.5 ? 1.2 : r >= 1 ? 1.1 : r <= 0.35 ? 0.9 : 1;
  };
  window.priceTxt = (k) =>
    k > 1
      ? '+' + Math.round((k - 1) * 100) + '%'
      : k < 1
        ? '−' + Math.round((1 - k) * 100) + '%'
        : 'тариф';
  window.fcApply();
  window.FC_NOTE =
    'Модель LightGBM: ошибка на отложенной выборке ' +
    F.metrics.mae_3h_model.toFixed(2) +
    ' аренды на станцию за 3 часа против ' +
    F.metrics.mae_3h_baseline.toFixed(2) +
    ' у среднего по истории. Данные TauRide пока синтетические; метод проверен на реальных данных (см. «Качество прогноза»).';
})();
