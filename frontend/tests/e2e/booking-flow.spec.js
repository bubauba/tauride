// Сквозной сценарий защиты: AI-подбор → бронь → оплата картой → бронь видна сотруднику.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.errors = errors;
  await page.goto('/');
});

test.afterEach(async ({ page }) => {
  expect(page.errors, 'в консоли не должно быть ошибок').toEqual([]);
});

test('главная открывается и показывает AI-подбор', async ({ page }) => {
  await expect(page.getByText('Куда поедем?')).toBeVisible();
  await expect(page.getByText('Подобрать велосипед с AI').first()).toBeVisible();
});

test('AI-агент разбирает запрос и даёт рекомендацию', async ({ page }) => {
  await page.locator('[data-a="nav:ai"]:visible').first().click();
  await page.locator('#aiin').fill('Мне 182 см, первый раз на Медеу, на 3 часа вечером');
  await page.locator('#aiin').press('Enter');
  await expect(page.locator('#aiin')).toHaveValue('');
  await expect(page.getByText(/размер L|рама L|L\b/).first()).toBeVisible();
});

test('бронь и оплата картой (3-D Secure) → бронь в панели сотрудника', async ({ page }) => {
  await page.locator('[data-a^="bike:"]:visible').first().click();
  await page.locator('[data-a="book"]:visible').first().click();
  await page.locator('[data-a="topay"]:visible').click();
  await page.locator('[data-a="pm:card"]').click();
  await page.locator('[data-a="paynow"]:visible').click(); // тестовая карта уже подставлена
  await page.locator('#otp').fill('1234');
  await page.locator('[data-a="otp-ok"]').click();
  await expect(page.getByRole('heading', { name: 'Велосипед забронирован' })).toBeVisible({
    timeout: 10_000,
  });
  // на телефоне панель сотрудника открывается из профиля, на ноутбуке — из шапки
  const adminTab = page.locator('[data-a="tab:admin"]:visible');
  if (!(await adminTab.count())) await page.locator('[data-a="nav:profile"]:visible').first().click();
  await page.locator('[data-a="tab:admin"]:visible').first().click();
  await expect(page.getByText('Айдана (вы)').first()).toBeVisible();
});

test('Kaspi QR: оплата подтверждается из приложения банка', async ({ page }) => {
  await page.locator('[data-a^="bike:"]:visible').first().click();
  await page.locator('[data-a="book"]:visible').first().click();
  await page.locator('[data-a="topay"]:visible').click();
  await page.locator('[data-a="pm:kaspi"]').click();
  await page.locator('[data-a="paynow"]:visible').click();
  await page.locator('[data-a="kaspi-ok"]').click();
  await expect(page.getByRole('heading', { name: 'Велосипед забронирован' })).toBeVisible({
    timeout: 10_000,
  });
});

test('неверный номер карты не пропускается (алгоритм Луна)', async ({ page }) => {
  await page.locator('[data-a^="bike:"]:visible').first().click();
  await page.locator('[data-a="book"]:visible').first().click();
  await page.locator('[data-a="topay"]:visible').click();
  await page.locator('[data-a="pm:card"]').click();
  await page.locator('#cn').fill('4242 4242 4242 4241');
  await page.locator('[data-a="paynow"]:visible').click();
  await expect(page.getByText('Неверный номер карты')).toBeVisible();
});
