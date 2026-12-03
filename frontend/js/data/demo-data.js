/* TauRide · Демо-данные: модели велосипедов, станции, остатки, брони; генерация парка */
const TYPES = {
  city: 'Городской',
  mtb: 'Горный',
  ebike: 'Электро',
  kids: 'Детский',
  road: 'Шоссейный',
};
const MODELS = [
  {
    id: 'm1',
    name: 'Merida Crossway 20',
    type: 'city',
    ph: 1500,
    p4: 5000,
    pd: 7000,
    color: '#2a6df4',
    w: '13,5 кг',
    drive: '24 скорости',
    desc: 'Гибрид для города и парков: прямая посадка, мягкая вилка, багажник.',
  },
  {
    id: 'm2',
    name: 'Giant Escape 3',
    type: 'city',
    ph: 1300,
    p4: 4500,
    pd: 6000,
    color: '#0f766e',
    w: '11,8 кг',
    drive: '21 скорость',
    desc: 'Лёгкий фитнес-байк: быстро по ровному, удобно на учёбу и работу.',
  },
  {
    id: 'm3',
    name: 'Trek Marlin 5',
    type: 'mtb',
    ph: 2500,
    p4: 8500,
    pd: 12000,
    color: '#1f2937',
    w: '14,2 кг',
    drive: '16 скоростей, гидравлика',
    desc: 'Хардтейл для тропинок Медеу и Кок-Тобе, уверенные тормоза на спусках.',
  },
  {
    id: 'm4',
    name: 'Format 1413',
    type: 'mtb',
    ph: 2000,
    p4: 7000,
    pd: 10000,
    color: '#b45309',
    w: '14,8 кг',
    drive: '18 скоростей',
    desc: 'Надёжный горный велосипед по доступной цене.',
  },
  {
    id: 'm5',
    name: 'Cube Reaction Hybrid',
    type: 'ebike',
    ph: 4500,
    p4: 15000,
    pd: 22000,
    color: '#ff4b1f',
    w: '24 кг',
    drive: 'Мотор 85 Н·м, до 100 км',
    desc: 'Электро-MTB: подъём к Медеу без отдышки, даже если давно не катались.',
  },
  {
    id: 'm6',
    name: 'Himo C26',
    type: 'ebike',
    ph: 3000,
    p4: 10000,
    pd: 15000,
    color: '#0ea5e9',
    w: '22 кг',
    drive: '250 Вт, до 60 км',
    desc: 'Городской электровелосипед: в гору по Достык и Фурманова без пота.',
  },
  {
    id: 'm7',
    name: 'Stels Pilot 20″',
    type: 'kids',
    ph: 800,
    p4: 2800,
    pd: 4000,
    color: '#eab308',
    w: '10 кг',
    drive: '6 скоростей',
    desc: 'Для детей 7–11 лет, рост 120–145 см.',
  },
  {
    id: 'm8',
    name: 'Merida Scultura 200',
    type: 'road',
    ph: 3000,
    p4: 10000,
    pd: 14000,
    color: '#e11d48',
    w: '9,4 кг',
    drive: '16 скоростей',
    desc: 'Шоссейник для тренировок за городом.',
  },
];
const MD = Object.fromEntries(MODELS.map((m) => [m.id, m]));
const SIZES = {
  city: ['S', 'M', 'L'],
  mtb: ['S', 'M', 'L', 'XL'],
  ebike: ['M', 'L'],
  kids: ['20″'],
  road: ['M', 'L'],
};
const SZH = {
  S: '155–165 см',
  M: '165–178 см',
  L: '178–190 см',
  XL: '190+ см',
  '20″': '120–145 см',
};
const ST = [
  {
    id: 's1',
    name: 'Арбат',
    short: 'Арбат',
    addr: 'Жибек Жолы / Панфилова',
    x: 150,
    y: 72,
    el: 790,
    kw: /арбат|жибек/,
  },
  {
    id: 's2',
    name: 'Парк 28 панфиловцев',
    short: 'Панфиловцы',
    addr: 'ул. Гоголя / Зенкова',
    x: 236,
    y: 52,
    el: 780,
    kw: /панфилов/,
  },
  {
    id: 's3',
    name: 'МУИТ',
    short: 'МУИТ',
    addr: 'ул. Манаса, 34/1',
    x: 62,
    y: 188,
    el: 860,
    kw: /муит|iitu|манас/,
  },
  {
    id: 's4',
    name: 'ЦПКО им. Горького',
    short: 'ЦПКО',
    addr: 'ул. Гоголя, 1',
    x: 318,
    y: 84,
    el: 800,
    kw: /цпко|горьк/,
  },
  {
    id: 's5',
    name: 'Esentai',
    short: 'Esentai',
    addr: 'пр. Аль-Фараби, набережная',
    x: 232,
    y: 276,
    el: 930,
    kw: /есентай|esentai/,
  },
  {
    id: 's6',
    name: 'Ботанический сад',
    short: 'Ботсад',
    addr: 'ул. Тимирязева',
    x: 140,
    y: 248,
    el: 900,
    kw: /ботан|ботсад/,
  },
  {
    id: 's7',
    name: 'Парк Первого Президента',
    short: 'Парк Президента',
    addr: 'пр. Аль-Фараби / Навои',
    x: 66,
    y: 340,
    el: 1080,
    kw: /президент/,
  },
  {
    id: 's8',
    name: 'Медеу',
    short: 'Медеу',
    addr: 'Горельник, нижняя станция',
    x: 312,
    y: 418,
    el: 1690,
    kw: /медеу/,
  },
];
const STM = Object.fromEntries(ST.map((s) => [s.id, s]));
const STOCK = {
  s1: { m1: 4, m2: 3, m6: 3, m7: 1, m8: 1 },
  s2: { m1: 3, m2: 2, m7: 3, m6: 1 },
  s3: { m2: 4, m1: 2, m6: 3 },
  s4: { m1: 4, m7: 3, m3: 1, m6: 1 },
  s5: { m1: 3, m6: 2, m8: 2, m5: 1 },
  s6: { m1: 2, m3: 2, m7: 2 },
  s7: { m3: 3, m4: 3, m5: 4, m1: 2 },
  s8: { m3: 2, m4: 2, m5: 1 },
};
const DEM = { s1: 5, s2: 4, s3: 6, s4: 6, s5: 4, s6: 3, s7: 7, s8: 9 };
const BONUS = ['s8', 's7', 's5'];
const ACC = [
  { id: 'helmet', n: 'Шлем', p: 500 },
  { id: 'lock', n: 'Замок', p: 300 },
  { id: 'light', n: 'Фонари', p: 400 },
  { id: 'water', n: 'Гидратор 1,5 л', p: 600 },
  { id: 'pads', n: 'Защита колен', p: 500 },
  { id: 'rain', n: 'Дождевик', p: 300 },
  { id: 'holder', n: 'Держатель телефона', p: 200 },
  { id: 'seat', n: 'Детское кресло', p: 800 },
];
const ACM = Object.fromEntries(ACC.map((a) => [a.id, a]));
const PROMOS = { DIPLOM: 0.2, IITU: 0.15, TAU10: 0.1 };
const WEATHER = { t: '+9°', d: 'ясно', wind: '3 м/с', aqi: 74, aqiT: 'умеренно' };
const DUR = [
  ['1', '1 час'],
  ['2', '2 часа'],
  ['3', '3 часа'],
  ['4', '4 часа · пакет'],
  ['24', 'Сутки'],
];
const durName = (d) =>
  ({ 1: '1 час', 2: '2 часа', 3: '3 часа', 4: '4 часа (пакет)', 24: 'Сутки' })[d];
const durMin = (d) => (d === '24' ? 1440 : +d * 60);
const dayName = (d) => (d === 'today' ? 'Сегодня' : 'Завтра');
const priceOf = (m, d) => (d === '4' ? m.p4 : d === '24' ? m.pd : m.ph * +d);
const durFor = (h) => (h <= 3 ? String(Math.max(1, Math.ceil(h))) : h <= 4 ? '4' : '24');
const sizeFor = (h, type) => {
  if (type === 'kids') return '20″';
  if (!h) return null;
  let s = h < 165 ? 'S' : h < 178 ? 'M' : h < 190 ? 'L' : 'XL';
  const av = SIZES[type];
  if (!av.includes(s)) s = s === 'S' ? av[0] : av[av.length - 1];
  return s;
};

let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fleet = [];
let un = 101;
for (const st of ST)
  for (const [m, c] of Object.entries(STOCK[st.id])) {
    const sz = SIZES[MD[m].type];
    for (let i = 0; i < c; i++) {
      const r = rnd();
      fleet.push({
        id: 'TR-' + un++,
        m,
        st: st.id,
        size: sz[i % sz.length],
        status: r < 0.2 ? 'rent' : r < 0.27 ? 'service' : 'free',
        km: Math.floor(rnd() * 330),
      });
    }
  }
fleet.forEach((u) => {
  if (u.m === 'm5') u.status = u.st === 's8' ? 'rent' : 'free';
});
for (const m of MODELS)
  for (const z of SIZES[m.type]) {
    if (!fleet.some((u) => u.m === m.id && u.size === z && u.status === 'free')) {
      const u = fleet.find((u) => u.m === m.id && u.size === z);
      if (u) u.status = 'free';
    }
  }
const freeAt = (st) => fleet.filter((u) => u.st === st && u.status === 'free').length;
const freeCount = (m, st, size) =>
  fleet.filter((u) => u.m === m && u.st === st && u.status === 'free' && (!size || u.size === size))
    .length;

const BK = [
  {
    id: 'TR-4471',
    who: 'Айгерим К.',
    m: 'm1',
    size: 'S',
    st: 's4',
    time: '10:30',
    dur: '2',
    sum: 3500,
    status: 'done',
  },
  {
    id: 'TR-4476',
    who: 'Даурен С.',
    m: 'm5',
    size: 'L',
    st: 's7',
    time: '11:00',
    dur: '4',
    sum: 16100,
    status: 'done',
  },
  {
    id: 'TR-4483',
    who: 'Мадина Т.',
    m: 'm6',
    size: 'M',
    st: 's3',
    time: '13:00',
    dur: '3',
    sum: 9500,
    status: 'active',
  },
  {
    id: 'TR-4490',
    who: 'Арман Ж.',
    m: 'm3',
    size: 'L',
    st: 's8',
    time: '14:30',
    dur: '24',
    sum: 13100,
    status: 'active',
  },
  {
    id: 'TR-4495',
    who: 'Камила Е.',
    m: 'm7',
    size: '20″',
    st: 's2',
    time: '16:00',
    dur: '2',
    sum: 2100,
    status: 'booked',
  },
  {
    id: 'TR-4502',
    who: 'Ерлан Б.',
    m: 'm2',
    size: 'M',
    st: 's1',
    time: '17:30',
    dur: '1',
    sum: 1800,
    status: 'booked',
  },
];
const HIST = [
  { m: 'm1', d: '22 ноября', st: 's4', min: 84, km: 11.6, sum: 3700 },
  { m: 'm6', d: '15 ноября', st: 's3', min: 40, km: 9.8, sum: 3500 },
  { m: 'm3', d: '2 ноября', st: 's8', min: 180, km: 21.4, sum: 8900 },
];
