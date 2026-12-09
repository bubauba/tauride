const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// forecast.js кладёт данные в window, поэтому window здесь — сам контекст
function load() {
  const ctx = vm.createContext({ console });
  ctx.window = ctx;
  for (const f of [
    'js/core/helpers.js',
    'js/data/demo-data.js',
    'js/data/forecast.js',
    'js/data/real_validation.js',
    'js/services/forecast.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
  }
  return (expr) => vm.runInContext(expr, ctx);
}
const app = load();

test('прогноз: 32 сценария, у каждого 8 станций × 14 часов', () => {
  const sc = app('FORECAST.scenarios');
  assert.equal(Object.keys(sc).length, 32);
  const one = sc.w1_t20_r0;
  assert.equal(Object.keys(one.st).length, 8);
  assert.equal(one.tot.length, 14);
});

test('прогноз: выходной с жарой даёт больше спроса, чем дождь', () => {
  app('FCS.wk=1;FCS.t=25;FCS.r=0;fcApply()');
  const dry = app('FC_TOTAL');
  app('FCS.r=1;fcApply()');
  const rain = app('FC_TOTAL');
  assert.ok(dry > rain * 2, `сухо ${dry}, дождь ${rain}`);
});

test('прогноз: fcApply обновляет спрос по станциям не ниже 1', () => {
  app('FCS.wk=0;FCS.t=-5;FCS.r=1;fcApply()');
  for (const id of ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']) {
    assert.ok(app(`DEM.${id}`) >= 1);
  }
});

test('цена: надбавка при дефиците, скидка при избытке, иначе тариф', () => {
  const f = app('freeAt("s1")');
  assert.ok(f >= 4, 'в демо-парке на станции s1 должно быть минимум 4 свободных велосипеда');
  const k = (d) => app(`(DEM.s1=${d},priceK("s1"))`);
  assert.equal(k(f * 2), 1.2); // спрос вдвое выше наличия
  assert.equal(k(f), 1.1); // спрос равен наличию
  assert.equal(k(Math.floor(f * 0.6)), 1); // спокойный баланс
  assert.equal(k(1), 0.9); // великов с большим запасом
});

test('цена: подпись для панели', () => {
  assert.equal(app('priceTxt(1.2)'), '+20%');
  assert.equal(app('priceTxt(0.9)'), '−10%');
  assert.equal(app('priceTxt(1)'), 'тариф');
});

test('реальная проверка: модель лучше базы на данных Capital Bikeshare', () => {
  const rv = app('REAL_VALIDATION');
  assert.ok(rv.hour.mae_model < rv.hour.mae_base * 0.6);
  assert.ok(rv.hour.r2_model > 0.8);
});
