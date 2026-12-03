const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./harness');

const app = loadApp();

test('luhn: валидная тестовая карта проходит', () => {
  assert.equal(app('luhn("4242 4242 4242 4242")'), true);
});

test('luhn: ошибка в одной цифре и короткий номер отклоняются', () => {
  assert.equal(app('luhn("4242 4242 4242 4241")'), false);
  assert.equal(app('luhn("4242")'), false);
});

test('priceOf: почасовой, пакет 4 часа и сутки', () => {
  assert.equal(app('priceOf(MD.m2, "2")'), 2600); // 1300 × 2
  assert.equal(app('priceOf(MD.m2, "4")'), 4500); // пакет дешевле 4 × 1300
  assert.equal(app('priceOf(MD.m5, "24")'), 22000);
});

test('durFor: длительность из запроса превращается в тариф', () => {
  assert.equal(app('durFor(1.5)'), '2');
  assert.equal(app('durFor(4)'), '4');
  assert.equal(app('durFor(6)'), '24');
});

test('sizeFor: размер рамы по росту', () => {
  assert.equal(app('sizeFor(160, "city")'), 'S');
  assert.equal(app('sizeFor(182, "ebike")'), 'L');
  assert.equal(app('sizeFor(130, "kids")'), '20″');
});

test('totals: аренда + экипировка + страховка − промокод, залог по типу', () => {
  const t = app(`(() => {
    S.promo = 'DIPLOM';
    const r = totals({ m: 'm5', dur: '2', acc: ['helmet'], ins: true });
    S.promo = null;
    return { ...r, helmet: ACM.helmet.p };
  })()`);
  assert.equal(t.bike, 9000);
  assert.equal(t.disc, 1800); // 20 %
  assert.equal(t.total, 9000 + t.helmet + 490 - 1800);
  assert.equal(t.dep, 40000); // электро — повышенный залог
});
