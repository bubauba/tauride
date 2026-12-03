/* Загружает классические скрипты приложения в изолированный контекст Node,
   как их загружает браузер (общая глобальная область), без DOM. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const FILES = [
  'js/core/helpers.js',
  'js/data/demo-data.js',
  'js/data/state.js',
  'js/services/pricing.js',
  'js/services/ai-agent.js',
];

function loadApp() {
  const ctx = vm.createContext({
    console,
    document: { querySelector: () => null, addEventListener: () => {} },
    window: { addEventListener: () => {}, scrollTo: () => {} },
    setTimeout,
    clearTimeout,
  });
  for (const f of FILES) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  return (expr) => vm.runInContext(expr, ctx);
}

module.exports = { loadApp };
