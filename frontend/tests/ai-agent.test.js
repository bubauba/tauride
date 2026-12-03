const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./harness');

const app = loadApp();
const parse = (s) => app(`parse(${JSON.stringify(s.toLowerCase())})`);

test('агент извлекает рост, опыт, цель, длительность и станцию', () => {
  const f = parse('Мне 182 см, первый раз на Медеу, на 3 часа вечером');
  assert.equal(f.height, 182);
  assert.equal(f.exp, 'beg');
  assert.equal(f.purpose, 'mountain');
  assert.equal(f.hours, 3);
  assert.equal(f.evening, true);
});

test('сумма в тенге не принимается за рост', () => {
  const f = parse('бюджет 150 тг, катаюсь регулярно');
  assert.equal(f.height, undefined);
  assert.equal(f.exp, 'pro');
  assert.equal(f.cheap, true);
});

test('диапазон роста усредняется, ребёнок → детская цель', () => {
  const f = parse('для сына, рост 130-140');
  assert.equal(f.height, 135);
  assert.equal(f.purpose, 'kids');
});

test('поездка на учёбу распознаётся как commute, «полдня» → 4 часа', () => {
  const f = parse('доехать до универа, на полдня');
  assert.equal(f.purpose, 'commute');
  assert.equal(f.hours, 4);
});
