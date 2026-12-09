/* TauRide · 3D-история «От рамы до Медеу».

   КАК ЭТО УСТРОЕНО ПРОСТЫМИ СЛОВАМИ
   • Это обычный код на JavaScript + библиотека Three.js (лежит в js/vendor/three.min.js). Она рисует 3D прямо в браузере на видеокарте
     (технология WebGL). Blender и готовых 3D-моделей нет: велосипед, город, горы и достопримечательности «нарисованы» кодом из простых фигур
     (цилиндры, коробки, шары, кольца). Поэтому весь файл работает из одного HTML и велосипед можно пересобирать под рост и вес клиента.
   • Страница очень длинная, а сама 3D-сцена приклеена к экрану (sticky). Пока человек крутит страницу, код считает число p от 0 до 1
     («сколько прокручено») и по нему решает, что показывать: разбор → сборка → подбор → поездка по остановкам → итог.
   • Всё остальное (подписи деталей, карточки мест, панель роста и веса, HUD, мини-карта) — обычные HTML-элементы поверх канваса;
     код каждый кадр двигает их в нужные места (проекция 3D-точки на экран).
   • Связь с продуктом: станции и высоты (ST), свободные велосипеды (fleet), прогноз спроса ML (DEM), тарифы (priceOf), размер рамы (sizeFor).
   • Три главные функции: renderBike3D() — разметка, initBike3D() — вся сцена и анимация, frame() — главный цикл (≈60 раз в секунду).

   Фазы прокрутки p∈[0,1]: 0–.20 разбор · .20–.27 сборка · .27–.37 подбор под рост и вес · .37–.95 поездка с остановками · .95–1 итог.
   Three.js r149 (MIT). Факты в карточках мест — справочные, см. docs/3D.md. */
// Детали велосипеда для режима «разбор». Поля: id — имя группы деталей в 3D; n — подпись; spec — текст (зависит от настроек клиента c);
// tie — как деталь связана с продуктом; dir — в какую сторону деталь «разлетается» при разборе; at — куда прикрепить подпись (перезаписывается в buildBike).
const B3_PARTS = [
  {
    id: 'frame',
    n: 'Рама',
    spec: (c) => `Алюминий 6061, размер ${c.size}${c.heavy ? ', трубы усиленные' : ''}.`,
    tie: () => 'AI подбирает размер по росту — попробуйте ползунок после сборки',
    dir: [0, 0, 0],
    at: [-0.05, 0.75, 0],
  },
  {
    id: 'fork',
    n: 'Вилка',
    spec: (c) =>
      `Ход 100 мм, настройка «${c.fork}» под ваш вес (провис 20–25 %)${c.heavy ? ', ноги толще' : ''}.`,
    tie: () => 'Для тропинок Медеу и Кок-Тобе',
    dir: [1.3, 0.25, 0],
    at: [0.9, 0.75, 0],
  },
  {
    id: 'fw',
    n: 'Переднее колесо',
    spec: (c) =>
      `27,5″, покрышка ${c.tire}″, ${c.spokes} ${c.heavy ? 'спиц — усиленное колесо' : 'спицы'}.`,
    tie: () => 'Прокол? Заменим колесо на станции',
    dir: [2.4, 0, 0.2],
    at: [0.95, 0.2, 0],
  },
  {
    id: 'rw',
    n: 'Заднее колесо',
    spec: (c) => `27,5″, ${c.spokes} ${c.heavy ? 'спиц' : 'спицы'}, кассета на 10 скоростей.`,
    tie: () => 'Пробег колёс учитывается в ТО',
    dir: [-2.4, 0, 0.2],
    at: [-0.95, 0.2, 0],
  },
  {
    id: 'bar',
    n: 'Руль и вынос',
    spec: (c) => `Руль ${c.bar} мм, вынос ${c.stem} мм — под ваш рост. На руле дисплей.`,
    tie: () => 'Уровень помощи — на экране в поездке',
    dir: [1.0, 1.7, 0],
    at: [0.76, 1.28, 0.3],
  },
  {
    id: 'seat',
    n: 'Седло и штырь',
    spec: (c) => `Высота седла ≈${c.saddle} см от каретки (0,883 × длина ноги).`,
    tie: () => 'Высоту настроим при выдаче по вашему росту',
    dir: [-1.0, 1.7, 0],
    at: [-0.33, 1.42, 0],
  },
  {
    id: 'motor',
    n: 'Мотор',
    spec: 'Центральный, 85 Н·м. Датчик педалирования плавно включает помощь.',
    tie: () =>
      `От Арбата до Медеу набор высоты ≈ ${STM.s8.el - STM.s1.el} м — мотор берёт это на себя`,
    dir: [0, 0.2, 1.6],
    at: [-0.12, 0.36, 0.1],
  },
  {
    id: 'batt',
    n: 'Батарея',
    spec: (c) => `500 Вт·ч. С вашим весом запас хода ≈${c.range} км (оценка).`,
    tie: () => 'В поездке видно, на что уходит заряд — смотрите панель слева',
    dir: [0.2, 1.5, 1.4],
    at: [0.28, 0.62, 0.12],
  },
  {
    id: 'drive',
    n: 'Трансмиссия',
    spec: (c) =>
      `Шатуны ${c.crank} мм, звезда ${c.ring}T${c.heavy ? ' — легче крутить в гору' : ''}.`,
    tie: () => 'Пробег после ТО виден в панели сотрудника',
    dir: [-0.2, 0.25, -1.6],
    at: [-0.12, 0.36, -0.2],
  },
  {
    id: 'brake',
    n: 'Дисковые тормоза',
    spec: (c) =>
      `Гидравлика, ротор ${c.rotor} мм${c.heavy ? ' — больше тормозной силы под вес' : ''}.`,
    tie: () => 'Проверяются при каждом плановом ТО',
    dir: [0.5, 0.6, -1.8],
    at: [0.95, 0.55, -0.1],
  },
];
// Старт маршрута (не станция проката, а точка интереса). x, y — координаты на схеме города; el — высота над морем в метрах.
const B3_POI = { id: 'poi', name: 'Роща Баума', x: 160, y: -108, el: 700, poi: true };
// Порядок остановок: id станции из ST/STM (s1…s8) идут от Рощи Баума (poi) до Медеу (s8). По ним строится маршрут.
const B3_ORDER = ['poi', 's1', 's2', 's4', 's5', 's6', 's3', 's7', 's8'];
// Какая достопримечательность стоит у каждой остановки (в том же порядке, что B3_ORDER).
const B3_STOPLM = [
  'grove',
  'arbat',
  'zenkov',
  'ferris',
  'esentai',
  'botsad',
  'iitu',
  'pond',
  'medeu',
];
// Камера на каждом отрезке пути: [угол, расстояние, высота] относительно велосипеда. Между остановками значения плавно смешиваются (mix).
const B3_CAM = [
  [0.9, 6.2, 1.8],
  [-2.5, 5.8, 1.5],
  [1.55, 7, 2.0],
  [-0.9, 5.5, 1.2],
  [2.2, 6.5, 2.2],
  [-1.6, 6, 1.6],
  [0.3, 5, 1.4],
  [1.2, 6.8, 2.6],
  [-0.5, 7.5, 2.2],
];
/* Остановки: что за место. Факты — справочные (см. docs/3D.md) */
const B3_INFO = {
  poi: {
    k: 'Старт · памятник природы',
    t: 'Роща Баума',
    d: 'Старый лесной массив на севере города: тень, тишина и ровные дорожки. Хорошее место, чтобы спокойно начать поездку.',
    f: ['137,7 га', 'памятник природы с 2001 г.'],
  },
  s1: {
    k: 'Пешеходная улица',
    t: 'Арбат · Жибек Жолы',
    d: 'Пешеходная улица в центре: уличные музыканты, художники, кафе. Станция у входа — удобно начать прогулку по центру.',
    f: ['пешеходная зона', 'центр города'],
  },
  s2: {
    k: 'Парк 28 панфиловцев',
    t: 'Вознесенский собор',
    d: 'Деревянный собор начала XX века в центре парка. Пережил сильное землетрясение 1911 года и стал одним из символов города.',
    f: ['построен в 1907 г.', '≈56 м высотой', 'дерево'],
  },
  s4: {
    k: 'Парк культуры и отдыха',
    t: 'ЦПКО им. Горького',
    d: 'Один из старейших парков Алматы: длинные аллеи, пруд с лодками и колесо обозрения. Ровно и тенисто — подойдёт городской велосипед.',
    f: ['основан в 1856 г.', 'аллеи и пруд'],
  },
  s5: {
    k: 'Деловой район',
    t: 'Esentai · набережная',
    d: 'Проспект Аль-Фараби: башня Esentai Tower и прогулочная набережная вдоль реки Есентай.',
    f: ['Esentai Tower ≈162 м', 'набережная'],
  },
  s6: {
    k: 'Сад и оранжереи',
    t: 'Главный ботанический сад',
    d: 'Большой сад с оранжереями и растениями со всего мира. Тихие дорожки без машин.',
    f: ['основан в 1932 г.', '≈100 га'],
  },
  s3: {
    k: 'Студенческая станция',
    t: 'МУИТ',
    d: 'Станция у университета: поездки до учёбы и обратно. Для студентов действует промокод IITU.',
    f: ['промокод IITU · −15%', 'у кампуса'],
  },
  s7: {
    k: 'Парк у подножия гор',
    t: 'Парк Первого Президента',
    d: 'Большой парк с фонтанами и видом на Заилийский Алатау. Отсюда начинается настоящий подъём — включайте помощь мотора.',
    f: ['фонтаны', 'вид на горы'],
  },
  s8: {
    k: 'Финиш · высокогорный каток',
    t: 'Медеу',
    d: 'Знаменитый каток в ущелье Заилийского Алатау. Верхняя станция сети: сюда стоит ехать только на электро-MTB.',
    f: ['≈1691 м над морем', 'бонус за возврат наверх'],
  },
};
const B3_EXTRA = {
  hotel: {
    k: 'По пути · символ города',
    t: 'Гостиница «Казахстан»',
    d: 'Высотка с «короной» на крыше — её видно почти из любой точки центра.',
    f: ['1977 г.', '≈102 м'],
    near: 3,
  },
  koktobe: {
    k: 'По пути · гора над городом',
    t: 'Кок-Тобе',
    d: 'Гора с телебашней и смотровой площадкой. Наверх ходит канатная дорога — её видно с маршрута.',
    f: ['телебашня ≈372 м', 'канатная дорога'],
    near: 4,
  },
};
// Список точек маршрута: данные станций берём из приложения (STM), чтобы 3D показывал те же станции, что и экран «Приложение».
function b3pts() {
  return B3_ORDER.map((id) => (id === 'poi' ? B3_POI : STM[id]));
}
// Возвращает HTML-каркас вкладки: canvas для 3D и обычные блоки поверх него. Код в initBike3D() находит их по id и управляет ими.
function renderBike3D() {
  return `<section class="b3" id="b3"><div class="b3s" id="b3s"><canvas id="b3c" aria-label="3D-сцена: разбор электровелосипеда и поездка по Алматы"></canvas>
 <div class="b3h"><span class="b3k">Электро-MTB · TauRide</span><h1>От рамы до<br>Медеу</h1><p>Листайте вниз: велосипед разберётся, соберётся под ваш рост и поедет по Алматы с остановками у главных мест. Потяните мышью — повернуть.</p></div>
 <div id="b3l"></div><div id="b3pins"></div>
 <aside class="b3c" id="b3card"><b id="b3n"></b><p id="b3t"></p><em id="b3tie"></em></aside>
 <aside class="b3c st" id="b3st"></aside>
 <aside class="b3pnl" id="b3pnl"><b>Соберём под вас</b><label>Рост: <strong id="b3h">178</strong> см<input id="b3rng" type="range" min="150" max="200" value="178"></label><label>Вес: <strong id="b3wv">75</strong> кг<input id="b3w" type="range" min="40" max="140" value="75"></label><div class="b3spec" id="b3sz"></div>
  <div class="b3cols" id="b3cols"></div><button class="sbtn o" id="b3go">Забронировать Cube Reaction Hybrid</button></aside>
 <aside class="b3hud" id="b3hud"></aside>
 <div class="b3map"><svg id="b3svg" viewBox="-30 -140 420 610"></svg></div>
 <aside class="b3sum" id="b3sum"></aside>
 <button class="b3pl" id="b3pl">▶ Показать</button>
 <div class="b3p"><i id="b3bar"></i></div></div></section>`;
}
// Запускается после того, как вкладка отрисована. Строит сцену (небо, рельеф, дорога, город, велосипед), вешает обработчики и запускает цикл frame().
// Если уже была запущена старая сцена (вернулись на вкладку), её сначала останавливаем.
function initBike3D() {
  if (window.__b3 && window.__b3.stop) window.__b3.stop();
  const $$ = (id) => document.getElementById(id);
  const cv = $$('b3c'),
    sec = $$('b3'),
    stage = $$('b3s');
  if (!cv || !window.THREE) return;
  const T = THREE;
  T.ColorManagement.enabled = true;
  // Масштабы сцены (подобраны на глаз): K — перевод координат схемы в 3D-единицы; YS — вертикальное сжатие рельефа (38 м высоты = 1 единица);
  // KM — километров в одной единице схемы (для км и расхода батареи); LIFT — на сколько велосипед приподнят над дорогой, чтобы шина не «тонула».
  const V = (x, y, z) => new T.Vector3(x, y, z),
    K = 0.35,
    YS = 38,
    KM = 0.03,
    LIFT = 0.145;
  // Три маленькие математические помощницы: clamp — зажать число в границы; sm — плавный переход 0→1 (smoothstep: без рывков в начале и конце);
  // mix — смешать два числа (t=0 даёт a, t=1 даёт b). Ими сделана почти вся плавность: камера, разлёт деталей, появление подписей.
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    sm = (a, b, x) => {
      x = clamp((x - a) / (b - a));
      return x * x * (3 - 2 * x);
    },
    mix = (a, b, t) => a + (b - a) * t;
  // Рендерер — «художник»: берёт сцену и камеру и рисует кадр на canvas. Тени и антиалиасинг (сглаживание краёв) включены; плотность пикселей ограничена 2, чтобы не тормозить.
  const renderer = new T.WebGLRenderer({ canvas: cv, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.1, 700);
  const HORIZ = 0xe9f0f6;
  scene.fog = new T.Fog(HORIZ, 110, 520);
  /* ---------- небо и окружение ---------- */
  // Небо: огромная сфера с градиентом от горизонта к зениту. Градиент считает маленькая программа для видеокарты (шейдер, GLSL) — это текст в строках ниже.
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new T.Color(0x7fb2e5) }, bot: { value: new T.Color(HORIZ) } },
    vertexShader:
      'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform vec3 top;uniform vec3 bot;varying vec3 p;void main(){float h=clamp(normalize(p).y*1.6,0.,1.);gl_FragColor=vec4(pow(mix(bot,top,pow(h,.7)),vec3(1./2.2)),1.);}',
  });
  const sky = new T.Mesh(new T.SphereGeometry(500, 24, 16), skyMat);
  sky.renderOrder = -1;
  scene.add(sky);
  {
    // Окружение для отражений: маленькая сцена с тремя светлыми панелями превращается в карту отражений (PMREM). Благодаря ей металл и лак рамы блестят естественно.
    const es = new T.Scene();
    es.add(new T.Mesh(new T.SphereGeometry(50, 24, 16), skyMat.clone()));
    const pan = (x, y, z, w, h, c) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      es.add(m);
    };
    pan(20, 30, 20, 26, 18, 0xffffff);
    pan(-30, 15, 10, 14, 30, 0xdde8f3);
    pan(0, 10, -35, 30, 10, 0xffd9c7);
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(es, 0.02).texture;
    pm.dispose();
  }
  // Свет: мягкий общий (небо сверху, земля снизу) + «солнце» с тенями. Солнце каждый кадр едет за велосипедом, чтобы тень всегда была рядом.
  scene.add(new T.HemisphereLight(0xdfeaf5, 0x8a9a7c, 0.34));
  const sun = new T.DirectionalLight(0xfff1dc, 1.05);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 1,
    far: 140,
  });
  scene.add(sun, sun.target);
  /* ---------- маршрут, шум, рельеф ---------- */
  // Шум для рельефа: hash — псевдослучайное число по координатам, vn — плавная интерполяция между ними, fbm — сумма 4 слоёв (крупные холмы + мелкие неровности).
  const hash = (x, y) => {
    let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const vn = (x, y) => {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = x - ix,
      fy = y - iy,
      u = fx * fx * (3 - 2 * fx),
      v = fy * fy * (3 - 2 * fy);
    return mix(
      mix(hash(ix, iy), hash(ix + 1, iy), u),
      mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), u),
      v
    );
  };
  const fbm = (x, y) => {
    let a = 0.5,
      s = 0,
      f = 1;
    for (let i = 0; i < 4; i++) {
      s += a * vn(x * f, y * f);
      f *= 2.03;
      a *= 0.5;
    }
    return s;
  };
  // Высота города над морем по линии «с севера на юг» (в метрах): пары [координата, высота]. Значения у станций настоящие (Арбат ≈ 800 м, Медеу ≈ 1690 м), между ними — линейно.
  const PROFILE = [
    [-400, 640],
    [-108, 700],
    [52, 780],
    [72, 790],
    [84, 800],
    [188, 860],
    [248, 900],
    [276, 930],
    [340, 1080],
    [418, 1690],
    [480, 2300],
    [560, 2900],
    [720, 3500],
  ];
  // Базовая высота в точке по профилю (линейная интерполяция между соседними записями PROFILE).
  const baseM = (sy) => {
    if (sy <= PROFILE[0][0]) return PROFILE[0][1];
    for (let i = 1; i < PROFILE.length; i++) {
      if (sy <= PROFILE[i][0]) {
        const [a, b] = [PROFILE[i - 1], PROFILE[i]];
        return mix(a[1], b[1], (sy - a[0]) / (b[0] - a[0]));
      }
    }
    return PROFILE[PROFILE.length - 1][1];
  };
  const pts = b3pts(),
    N = pts.length;
  // Маршрут: гладкая кривая, проходящая через все станции по порядку (сплайн Катмулла–Рома). По ней едет велосипед и по ней нарисована дорога.
  const curve = new T.CatmullRomCurve3(
    pts.map((p) => V(p.x, 0, p.y)),
    false,
    'catmullrom',
    0.5
  );
  const NS = 900,
    cs = [];
  for (let i = 0; i <= NS; i++) {
    const q = curve.getPoint(i / NS);
    cs.push([q.x, q.z]);
  }
  // Ближайшая точка дороги к заданной точке: нужна, чтобы дома и деревья не вырастали на дороге и чтобы поднимать рельеф только вдали от неё.
  const nearPath = (x, y) => {
    let m = 1e9,
      k = 0;
    for (let i = 0; i < cs.length; i += 2) {
      const dx = cs[i][0] - x,
        dy = cs[i][1] - y,
        d = dx * dx + dy * dy;
      if (d < m) {
        m = d;
        k = i;
      }
    }
    return [Math.sqrt(m), k];
  };
  const distPath = (x, y) => nearPath(x, y)[0];
  const KT = [376, 190];
  // Высота рельефа в точке (метры): базовый профиль + холмы шумом (вдали от дороги сильнее) + бугор Кок-Тобе + ровные площадки под достопримечательности.
  // Вдоль самой дороги рельеф ровный (w≈0), поэтому она не прыгает вверх-вниз.
  const elevM = (sx, sy, dp) => {
    const d = dp === undefined ? distPath(sx, sy) : dp,
      w = sm(10, 48, d),
      moun = sm(380, 560, sy),
      amp = (30 + moun * 260) * w;
    let e = baseM(sy) + (fbm(sx * 0.011 + 3, sy * 0.011) - 0.5) * 2 * amp;
    const side = Math.max(0, Math.abs(sx - 170) - 230);
    e += side * side * 0.012 * w;
    const dk = Math.hypot(sx - KT[0], sy - KT[1]);
    e += 290 * Math.exp(-(dk / 40) * (dk / 40)) * w;
    if (typeof LMS !== 'undefined')
      for (const k of FLAT) {
        const m = LMS[k],
          d2 = Math.hypot(sx - m.x, sy - m.y);
        if (d2 < m.clear + 12) e = mix(e, m.plat, 1 - sm(m.clear - 2, m.clear + 12, d2));
      }
    return e;
  };
  // Места, где рельеф выравнивается в «площадку», чтобы здания не стояли на склоне.
  const FLAT = ['zenkov', 'ferris', 'hotel', 'esentai', 'botsad', 'iitu', 'pond', 'medeu'];
  // Метры высоты → высота в 3D-единицах (700 м — нулевой уровень, YS метров = 1 единица).
  const W = (v) => (v - 700) / YS;
  /* места достопримечательностей (координаты схемы); отодвигаем от дороги */
  const LMDEF = {
    grove: [172, -124, 8, 0],
    arbat: [150, 58, 10, 10],
    zenkov: [238, 30, 14, 15],
    ferris: [340, 64, 13, 15],
    hotel: [266, 150, 14, 13],
    koktobe: [KT[0], KT[1], 0, 60],
    esentai: [256, 296, 14, 15],
    botsad: [120, 268, 13, 16],
    iitu: [40, 172, 12, 13],
    pond: [44, 326, 14, 17],
    medeu: [330, 396, 15, 22],
  };
  // LMS — итоговые места достопримечательностей: если точка слишком близко к дороге, отодвигаем её на минимальное расстояние (mn);
  // plat — высота площадки под зданием.
  const LMS = {};
  for (const k in LMDEF) {
    let [x, y, mn, cl] = LMDEF[k];
    if (mn) {
      const [d, i] = nearPath(x, y);
      if (d < mn) {
        const c = cs[i],
          dx = x - c[0],
          dy = y - c[1],
          l = Math.hypot(dx, dy) || 1;
        x = c[0] + (dx / l) * mn;
        y = c[1] + (dy / l) * mn;
      }
    }
    LMS[k] = { x, y, clear: cl, plat: baseM(cs[nearPath(x, y)[1]][1]) - 3 };
  }
  const nearLM = (x, y, pad = 0) => {
    for (const k in LMS) {
      const m = LMS[k];
      if (m.clear && Math.hypot(m.x - x, m.y - y) < m.clear + pad) return true;
    }
    return false;
  };
  // сетка рельефа
  // Сетка рельефа: 170×230 клеток на участке схемы. Для каждого узла считаем высоту (elevM), цвет по высоте (трава → камень → снег) и чуть шума, чтобы не было однотонно.
  const X0 = -230,
    X1 = 560,
    Y0 = -330,
    Y1 = 700,
    GX = 170,
    GY = 230,
    hm = new Float32Array((GX + 1) * (GY + 1));
  const geo = new T.PlaneGeometry(1, 1, GX, GY);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position,
    col = new Float32Array(pos.count * 3);
  const cl = (h) => new T.Color(h);
  const cA = cl(0x9fbf8e),
    cB = cl(0x86ac74),
    cC = cl(0x658a62),
    cD = cl(0x9b9a92),
    cE = cl(0xf6f9fc),
    tmpc = new T.Color();
  for (let j = 0; j <= GY; j++)
    for (let i = 0; i <= GX; i++) {
      const k = j * (GX + 1) + i,
        sx = X0 + ((X1 - X0) * i) / GX,
        sy = Y0 + ((Y1 - Y0) * j) / GY,
        e = elevM(sx, sy);
      hm[k] = e;
      pos.setXYZ(k, (sx - 170) * K, W(e), sy * K);
      if (e < 1000) tmpc.copy(cA).lerp(cB, sm(780, 1000, e));
      else if (e < 1900) tmpc.copy(cB).lerp(cC, sm(1000, 1900, e));
      else
        tmpc
          .copy(cC)
          .lerp(cD, sm(1900, 2500, e))
          .lerp(cE, sm(2600, 3000, e));
      const n = (vn(sx * 0.09, sy * 0.09) - 0.5) * 0.07;
      col[k * 3] = clamp(tmpc.r + n, 0, 1);
      col[k * 3 + 1] = clamp(tmpc.g + n, 0, 1);
      col[k * 3 + 2] = clamp(tmpc.b + n, 0, 1);
    }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const terrain = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 1,
      metalness: 0,
      envMapIntensity: 0.2,
    })
  );
  terrain.receiveShadow = true;
  scene.add(terrain);
  // Высота земли в любой точке мира: берём 4 ближайших узла сетки и смешиваем (билинейная интерполяция). Нужна, чтобы ставить деревья и камеру на землю.
  const hAt = (wx, wz) => {
    const sx = wx / K + 170,
      sy = wz / K,
      fi = clamp((sx - X0) / (X1 - X0)) * GX,
      fj = clamp((sy - Y0) / (Y1 - Y0)) * GY,
      i = Math.min(GX - 1, Math.floor(fi)),
      j = Math.min(GY - 1, Math.floor(fj)),
      u = fi - i,
      v = fj - j,
      g = (a, b) => hm[b * (GX + 1) + a];
    return W(mix(mix(g(i, j), g(i + 1, j), u), mix(g(i, j + 1), g(i + 1, j + 1), u), v));
  };
  // Точка маршрута по параметру t от 0 (старт) до 1 (Медеу), уже в мировых координатах. Главная функция положения велосипеда.
  const wp = (t) => {
    const q = curve.getPoint(clamp(t));
    return V((q.x - 170) * K, W(baseM(q.z)), q.z * K);
  };
  const roadY = (sy) => W(baseM(sy)) + 0.14;
  {
    const NR = 900;
    // Дорога — не модель, а «лента» из треугольников вдоль кривой маршрута (ширина wd). Вторая такая лента узкая и прерывистая — это разметка.
    const mkRibbon = (wd, lift, skip) => {
      const P = [],
        I = [];
      for (let i = 0; i <= NR; i++) {
        const t = i / NR,
          a = wp(t),
          b = wp(Math.min(1, t + 0.002)),
          c0 = wp(Math.max(0, t - 0.002)),
          dx = b.x - c0.x,
          dz = b.z - c0.z,
          l = Math.hypot(dx, dz) || 1,
          nx = (-dz / l) * wd,
          nz = (dx / l) * wd;
        P.push(a.x + nx, a.y + lift, a.z + nz, a.x - nx, a.y + lift, a.z - nz);
        if (i < NR && (!skip || Math.floor(i / 5) % 2 === 0)) {
          const o = i * 2;
          I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setIndex(I);
      g.computeVertexNormals();
      return g;
    };
    const road = new T.Mesh(
      mkRibbon(0.42, 0.14, false),
      new T.MeshStandardMaterial({
        color: 0x3c444d,
        roughness: 0.95,
        envMapIntensity: 0.2,
        side: T.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    road.receiveShadow = true;
    scene.add(road);
    scene.add(
      new T.Mesh(
        mkRibbon(0.028, 0.142, true),
        new T.MeshBasicMaterial({
          color: 0xf3f5f7,
          side: T.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        })
      )
    );
  }
  /* ---------- общие помощники для моделей ---------- */
  // Помощники для построения моделей: LMm — материал (цвет, шероховатость); box/cyl/sph/ico — коробка, цилиндр, шар, многогранник; tube — труба между двумя точками;
  // sign — табличка с текстом (рисуется на 2D-канвасе и натягивается как текстура).
  const LMm = (c, o = {}) =>
    new T.MeshStandardMaterial({
      color: c,
      roughness: 0.7,
      metalness: 0,
      envMapIntensity: 0.35,
      ...o,
    });
  const sh = (o) => {
    o.castShadow = true;
    o.receiveShadow = true;
    return o;
  };
  const box = (w, h, d, m, x, y, z) => {
    const o = sh(new T.Mesh(new T.BoxGeometry(w, h, d), m));
    o.position.set(x, y, z);
    return o;
  };
  const cyl = (rt, rb, h, sg, m, x, y, z) => {
    const o = sh(new T.Mesh(new T.CylinderGeometry(rt, rb, h, sg), m));
    o.position.set(x, y, z);
    return o;
  };
  const sph = (r, m, x, y, z, sy = 1) => {
    const o = sh(new T.Mesh(new T.SphereGeometry(r, 16, 12), m));
    o.position.set(x, y, z);
    o.scale.y = sy;
    return o;
  };
  const tube = (a, b, r, m) => {
    a = V(...a);
    b = V(...b);
    const d = b.clone().sub(a),
      len = d.length();
    const me = new T.Mesh(new T.CylinderGeometry(r, r, len, 12), m);
    me.position.copy(a).add(b).multiplyScalar(0.5);
    me.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    me.castShadow = true;
    return me;
  };
  const sign = (txt, w, bg = '#101820') => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = bg;
    x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#fff';
    x.font = 'bold 64px Onest, Arial, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(txt, 256, 68);
    const tx = new T.CanvasTexture(c);
    tx.encoding = T.sRGBEncoding;
    tx.anisotropy = 4;
    const m = new T.MeshBasicMaterial({ map: tx });
    const g = new T.Group();
    const a = new T.Mesh(new T.PlaneGeometry(w, w / 4), m),
      b = a.clone();
    b.rotation.y = Math.PI;
    b.position.z = -0.01;
    g.add(a, b);
    return g;
  };
  const anim = [];
  const ico = (r, m, x, y, z) => {
    const o = sh(new T.Mesh(new T.IcosahedronGeometry(r, 0), m));
    o.position.set(x, y, z);
    return o;
  };
  const toW = (sx, sy) => {
    const x = (sx - 170) * K,
      z = sy * K;
    return V(x, hAt(x, z), z);
  };
  /* ---------- достопримечательности ---------- */
  // Достопримечательности: каждая функция собирает группу из простых фигур (собор, колесо обозрения, гостиница, каток и т.д.). Это стилизация, а не точные копии.
  // anim.push(...) добавляет мелкую анимацию (вращение колеса, мигание, фонтан).
  const MAKE = {
    grove() {
      const g = new T.Group(),
        wood = LMm(0x8a6240);
      const s = sign('Роща Баума', 1.6, '#2f6b4a');
      s.position.y = 1.15;
      g.add(s, box(0.07, 1.0, 0.07, wood, -0.6, 0.5, 0), box(0.07, 1.0, 0.07, wood, 0.6, 0.5, 0));
      const cr = LMm(0x4f8a4a, { flatShading: true, roughness: 1 });
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          r = 1.6 + (i % 7) * 0.45;
        const x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        g.add(cyl(0.05, 0.07, 0.8, 6, wood, x, 0.4, z), ico(0.45 + (i % 3) * 0.12, cr, x, 1.05, z));
      }
      return g;
    },
    arbat() {
      const g = new T.Group(),
        dk = LMm(0x2b333c, { metalness: 0.5, roughness: 0.4 }),
        glow = new T.MeshBasicMaterial({ color: 0xffd58a });
      for (let i = -3; i <= 3; i++) {
        g.add(
          cyl(0.025, 0.03, 1.1, 6, dk, i * 0.9, 0.55, -0.7),
          sph(0.08, glow, i * 0.9, 1.12, -0.7),
          cyl(0.025, 0.03, 1.1, 6, dk, i * 0.9, 0.55, 0.7),
          sph(0.08, glow, i * 0.9, 1.12, 0.7)
        );
      }
      const cols = [0xff4b1f, 0x2a6df4, 0xf5c542, 0x19c2a0, 0xe879b9];
      for (let i = 0; i < 14; i++) {
        const x = -3 + ((i * 0.47) % 6),
          z = (i % 2 ? 0.35 : -0.35) + (((i * 7) % 5) - 2) * 0.05;
        g.add(
          cyl(0.07, 0.07, 0.28, 8, LMm(cols[i % 5]), x, 0.14, z),
          sph(0.06, LMm(0xe8c9a8), x, 0.34, z)
        );
      }
      g.add(
        box(1.4, 0.5, 0.8, LMm(0xf3e3c3), 0, 0.25, -1.6),
        box(1.5, 0.08, 0.9, LMm(0xff4b1f), 0, 0.54, -1.6)
      );
      return g;
    },
    zenkov() {
      const g = new T.Group(),
        wall = LMm(0xf3d79a),
        wh = LMm(0xffffff),
        gold = LMm(0xd9a634, { metalness: 0.6, roughness: 0.3 }),
        tea = LMm(0x2f8f8a);
      g.add(
        box(2.4, 1.3, 1.6, wall, 0, 0.65, 0),
        box(2.55, 0.14, 1.75, wh, 0, 1.34, 0),
        cyl(0.42, 0.48, 0.8, 8, wall, 0, 1.8, 0),
        sph(0.46, gold, 0, 2.35, 0, 1.35),
        cyl(0, 0.05, 0.5, 6, gold, 0, 2.95, 0)
      );
      [
        [-0.95, -0.6],
        [0.95, -0.6],
        [-0.95, 0.6],
        [0.95, 0.6],
      ].forEach(([x, z]) =>
        g.add(cyl(0.16, 0.16, 0.35, 8, wall, x, 1.55, z), sph(0.17, tea, x, 1.8, z, 1.3))
      );
      for (let i = -2; i <= 2; i++)
        g.add(
          box(0.16, 0.5, 0.02, LMm(0x7a5a3a), i * 0.42, 0.75, 0.81),
          box(0.16, 0.5, 0.02, LMm(0x7a5a3a), i * 0.42, 0.75, -0.81)
        );
      g.add(
        box(0.8, 2.4, 0.8, wall, 1.55, 1.2, 0),
        box(0.88, 0.12, 0.88, wh, 1.55, 2.42, 0),
        cyl(0, 0.42, 1.1, 4, tea, 1.55, 3.0, 0),
        sph(0.12, gold, 1.55, 3.62, 0, 1.3)
      );
      const tr = LMm(0x5c9450, { flatShading: true });
      [
        [-2.4, 1.2],
        [2.8, 1.3],
        [-2.6, -1.4],
        [3, -1.2],
      ].forEach(([x, z]) =>
        g.add(cyl(0.05, 0.07, 0.6, 6, LMm(0x6b4f35), x, 0.3, z), ico(0.55, tr, x, 0.95, z))
      );
      return g;
    },
    ferris() {
      const g = new T.Group(),
        st = LMm(0xdfe5ea, { metalness: 0.5, roughness: 0.4 }),
        R = 1.9,
        H = 2.3;
      [
        [-0.7, 0.45],
        [0.7, 0.45],
        [-0.7, -0.45],
        [0.7, -0.45],
      ].forEach(([x, z]) => g.add(tube([x, 0, z], [0, H, z * 0.4], 0.04, st)));
      const wh = new T.Group();
      wh.position.set(0, H, 0);
      g.add(wh);
      [-0.18, 0.18].forEach((z) => {
        const r = sh(new T.Mesh(new T.TorusGeometry(R, 0.035, 8, 48), st));
        r.position.z = z;
        wh.add(r);
      });
      const cabs = [],
        cols = [0xff4b1f, 0x2a6df4, 0x19c2a0, 0xf5c542];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        [-0.18, 0.18].forEach((z) =>
          wh.add(tube([0, 0, z], [Math.cos(a) * R, Math.sin(a) * R, z], 0.012, st))
        );
        const c = new T.Group();
        c.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
        c.add(box(0.26, 0.3, 0.3, LMm(cols[i % 4]), 0, -0.2, 0));
        wh.add(c);
        cabs.push(c);
      }
      const w = new T.Mesh(
        new T.CircleGeometry(1, 32),
        new T.MeshStandardMaterial({
          color: 0x6fb2dd,
          roughness: 0.12,
          metalness: 0.2,
          envMapIntensity: 1,
        })
      );
      w.rotation.x = -Math.PI / 2;
      w.scale.set(2.2, 1.3, 1);
      w.position.set(-3, 0.05, 1.5);
      g.add(w);
      anim.push((now) => {
        wh.rotation.z = now * 0.00025;
        cabs.forEach((c) => (c.rotation.z = -wh.rotation.z));
      });
      return g;
    },
    hotel() {
      const g = new T.Group(),
        w = LMm(0xf1ede4),
        dk = LMm(0x5b6d80, { roughness: 0.3, metalness: 0.4 }),
        gold = LMm(0xd9a634, { metalness: 0.7, roughness: 0.3 });
      g.add(box(2.8, 0.6, 1.8, w, 0, 0.3, 0), box(2.4, 7.4, 1.15, w, 0, 4.1, 0));
      for (let i = -5; i <= 5; i++)
        g.add(
          box(0.1, 6.9, 0.04, dk, i * 0.21, 4.1, 0.58),
          box(0.1, 6.9, 0.04, dk, i * 0.21, 4.1, -0.58)
        );
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        g.add(box(0.05, 1.1, 0.05, gold, Math.cos(a) * 0.72, 8.35, Math.sin(a) * 0.45));
      }
      [7.85, 8.9].forEach((y) => {
        const r = new T.Mesh(new T.TorusGeometry(0.72, 0.035, 6, 32), gold);
        r.rotation.x = Math.PI / 2;
        r.scale.set(1, 0.62, 1);
        r.position.y = y;
        g.add(r);
      });
      return g;
    },
    koktobe() {
      const g = new T.Group(),
        red = LMm(0xd9412b),
        wh = LMm(0xf4f4f4),
        st = LMm(0xb9c2cb, { metalness: 0.6, roughness: 0.4 });
      [0, 1, 2].forEach((i) => {
        const a = (i / 3) * Math.PI * 2;
        g.add(tube([Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3], [0, 8, 0], 0.07, st));
      });
      [2, 4, 6].forEach((y) => {
        const t = new T.Mesh(new T.TorusGeometry(1.3 * (1 - y / 8), 0.035, 6, 24), st);
        t.rotation.x = Math.PI / 2;
        t.position.y = y;
        g.add(t);
      });
      g.add(cyl(0.55, 0.55, 0.4, 16, wh, 0, 5.2, 0));
      for (let i = 0; i < 6; i++)
        g.add(
          cyl(0.1 - 0.012 * i, 0.11 - 0.012 * i, 0.85, 8, i % 2 ? wh : red, 0, 8.4 + i * 0.85, 0)
        );
      const lamp = new T.Mesh(
        new T.SphereGeometry(0.12, 10, 8),
        new T.MeshBasicMaterial({ color: 0xff2a2a })
      );
      lamp.position.y = 13.6;
      g.add(lamp);
      anim.push((now) => {
        lamp.visible = Math.sin(now * 0.004) > -0.3;
      });
      return g;
    },
    esentai() {
      const g = new T.Group(),
        gl = new T.MeshPhysicalMaterial({
          color: 0x8db9d8,
          metalness: 0.5,
          roughness: 0.08,
          clearcoat: 1,
          envMapIntensity: 1,
        }),
        w = LMm(0xeef1f4);
      g.add(
        box(4.4, 1.1, 2.6, w, 0, 0.55, 1.4),
        box(4.5, 0.1, 2.7, LMm(0xc9a97a), 0, 1.12, 1.4),
        box(1.7, 9.2, 1.7, gl, 0, 4.6, -0.8)
      );
      [
        [-0.86, -0.86],
        [0.86, -0.86],
        [-0.86, 0.86],
        [0.86, 0.86],
      ].forEach(([x, z]) => g.add(box(0.07, 9.3, 0.07, w, x, 4.65, -0.8 + z)));
      const top = box(1.72, 0.9, 1.72, gl, 0, 9.55, -0.8);
      top.rotation.x = 0.25;
      g.add(top);
      const rv = new T.Mesh(
        new T.PlaneGeometry(10, 0.7),
        new T.MeshStandardMaterial({ color: 0x6fb2dd, roughness: 0.15, metalness: 0.2 })
      );
      rv.rotation.x = -Math.PI / 2;
      rv.position.set(0, 0.04, 3.6);
      g.add(rv);
      return g;
    },
    botsad() {
      const g = new T.Group(),
        gl = new T.MeshPhysicalMaterial({
          color: 0xcfeee6,
          metalness: 0.1,
          roughness: 0.05,
          transparent: true,
          opacity: 0.45,
          envMapIntensity: 1,
        }),
        fr = LMm(0xffffff, { metalness: 0.4 });
      const d = new T.Mesh(new T.SphereGeometry(1.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), gl);
      g.add(d);
      for (let i = 0; i < 6; i++) {
        const r = new T.Mesh(new T.TorusGeometry(1.4, 0.025, 6, 24, Math.PI), fr);
        r.rotation.y = (i / 6) * Math.PI;
        g.add(r);
      }
      const pl = LMm(0x3f8f4a, { flatShading: true });
      g.add(ico(0.6, pl, 0, 0.6, 0));
      const cols = [0xe5484d, 0xf5c542, 0xe879b9, 0xffffff];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.add(cyl(0.3, 0.3, 0.1, 12, LMm(cols[i % 4]), Math.cos(a) * 2.4, 0.05, Math.sin(a) * 2.4));
      }
      return g;
    },
    iitu() {
      const g = new T.Group(),
        w = LMm(0xe9eef3),
        o = LMm(0xff4b1f),
        gl = LMm(0x40566c, { roughness: 0.25, metalness: 0.4 });
      g.add(box(3.4, 2.2, 1.6, w, 0, 1.1, 0), box(3.45, 0.22, 1.65, o, 0, 2.05, 0));
      for (let i = 0; i < 3; i++)
        g.add(
          box(3.0, 0.18, 0.02, gl, 0, 0.5 + i * 0.5, 0.81),
          box(3.0, 0.18, 0.02, gl, 0, 0.5 + i * 0.5, -0.81)
        );
      const s = sign('IITU · МУИТ', 1.8);
      s.position.y = 2.65;
      g.add(s, box(0.05, 0.35, 0.05, gl, -0.7, 2.3, 0), box(0.05, 0.35, 0.05, gl, 0.7, 2.3, 0));
      return g;
    },
    pond() {
      const g = new T.Group(),
        wat = new T.MeshStandardMaterial({
          color: 0x5fa8d9,
          roughness: 0.12,
          metalness: 0.2,
          envMapIntensity: 1,
        });
      const w = new T.Mesh(new T.CircleGeometry(1, 40), wat);
      w.rotation.x = -Math.PI / 2;
      w.scale.set(2.6, 1.6, 1);
      w.position.y = 0.05;
      g.add(w);
      const b = new T.Mesh(new T.RingGeometry(1, 1.08, 40), LMm(0xd9dde1));
      b.rotation.x = -Math.PI / 2;
      b.scale.set(2.6, 1.6, 1);
      b.position.y = 0.06;
      g.add(b);
      const jm = new T.MeshStandardMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.75,
          roughness: 0.2,
        }),
        jets = [];
      for (let i = 0; i < 5; i++) {
        const j = new T.Mesh(new T.ConeGeometry(0.08, 1, 8), jm);
        j.position.set((i - 2) * 0.8, 0.5, 0);
        g.add(j);
        jets.push(j);
      }
      anim.push((now) =>
        jets.forEach((j, i) => {
          const s = 0.6 + 0.4 * Math.sin(now * 0.003 + i);
          j.scale.y = s;
          j.position.y = 0.06 + s * 0.5;
        })
      );
      return g;
    },
    medeu() {
      const g = new T.Group(),
        ice = new T.MeshStandardMaterial({
          color: 0xe6f6ff,
          roughness: 0.08,
          metalness: 0.1,
          envMapIntensity: 1.2,
        }),
        gr = LMm(0xbfc6cd),
        bl = LMm(0x2a6df4);
      const el = (m, y, ring) => {
        const o = new T.Mesh(
          ring ? new T.RingGeometry(1, ring, 48) : new T.CircleGeometry(1, 48),
          m
        );
        o.rotation.x = -Math.PI / 2;
        o.scale.set(3.2, 2, 1);
        o.position.y = y;
        o.receiveShadow = true;
        return o;
      };
      g.add(el(ice, 0.08), el(bl, 0.09, 1.05));
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < 44; i++) {
          const a = (i / 44) * Math.PI * 2,
            r = 1.18 + row * 0.16,
            b = box(
              0.5,
              0.25 + row * 0.25,
              0.42,
              gr,
              Math.cos(a) * 3.2 * r,
              0.12 + row * 0.12 + (row ? 0.1 : 0),
              Math.sin(a) * 2 * r
            );
          b.rotation.y = -Math.atan2(Math.sin(a) * 2, Math.cos(a) * 3.2) + Math.PI / 2;
          g.add(b);
        }
      const s = sign('МЕДЕУ', 2.4, '#2a6df4');
      s.position.set(0, 1.1, -2.75);
      g.add(s);
      const dam = box(10, 2.8, 2.2, LMm(0x8f8a7c, { flatShading: true }), 0, 1.4, 7);
      dam.rotation.y = 0.15;
      g.add(dam);
      return g;
    },
  };
  // Для каждого места: [высота точки, на которую смотрит камера; размер места]. Камера на остановке подбирает расстояние по размеру.
  const LMH = {
    grove: [1, 4],
    arbat: [0.8, 3.5],
    zenkov: [2, 4.2],
    ferris: [2.4, 5],
    hotel: [5, 8],
    koktobe: [7, 14],
    esentai: [5, 9.5],
    botsad: [1, 4.2],
    iitu: [1.4, 4.2],
    pond: [0.6, 5],
    medeu: [0.8, 8],
  };
  // Расставляем места по рельефу: берём самую низкую точку вокруг, чтобы здание не «висело» над склоном, и поворачиваем лицом к дороге.
  const lmW = {};
  for (const k in LMS) {
    const m = LMS[k],
      g = MAKE[k](),
      p0 = toW(m.x, m.y);
    let base = p0.y;
    if (k !== 'koktobe' && k !== 'grove' && k !== 'arbat') {
      const r = 1.6;
      for (const [dx, dz] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ])
        base = Math.min(base, hAt(p0.x + dx, p0.z + dz));
    }
    if (k === 'arbat') base = roadY(m.y) - 0.14;
    g.position.set(p0.x, base, p0.z);
    const c = cs[nearPath(m.x, m.y)[1]];
    g.rotation.y = Math.atan2(m.x - c[0], m.y - c[1]);
    scene.add(g);
    lmW[k] = { pos: V(p0.x, base, p0.z), h: LMH[k][0], size: LMH[k][1] };
  }
  // канатная дорога на Кок-Тобе
  {
    const bs = LMS.koktobe,
      ang = Math.atan2(300 - bs.y, 318 - bs.x);
    let bx = bs.x + Math.cos(ang) * 48,
      by = bs.y + Math.sin(ang) * 48;
    const [d, i] = nearPath(bx, by);
    if (d < 12) {
      const c = cs[i];
      const l = Math.hypot(bx - c[0], by - c[1]) || 1;
      bx = c[0] + ((bx - c[0]) / l) * 12;
      by = c[1] + ((by - c[1]) / l) * 12;
    }
    const A = toW(bx, by),
      B = lmW.koktobe.pos.clone();
    const st = LMm(0x9aa5b1, { metalness: 0.6 });
    scene.add(box(0.9, 0.9, 0.9, LMm(0xeef1f4), A.x, A.y + 0.45, A.z));
    A.y += 1.1;
    B.y += 1.0;
    B.x -= (B.x - A.x) * 0.04;
    B.z -= (B.z - A.z) * 0.04;
    const M = A.clone().lerp(B, 0.5);
    M.y -= 1.6;
    const cc = new T.QuadraticBezierCurve3(A, M, B);
    scene.add(new T.Mesh(new T.TubeGeometry(cc, 48, 0.02, 4), st));
    const cabs = [0, 1, 2].map(() => {
      const c = box(0.32, 0.26, 0.26, LMm(0xd9412b), 0, 0, 0);
      scene.add(c);
      return c;
    });
    anim.push((now) =>
      cabs.forEach((c, i) => {
        const t = (now * 0.00004 + i / 3) % 1;
        c.position.copy(cc.getPoint(t));
        c.position.y -= 0.2;
      })
    );
  }
  /* ---------- город, деревья, тополя ---------- */
  {
    // Свой генератор случайных чисел с фиксированным началом (7): город получается одинаковым при каждом открытии (обычный Math.random давал бы новый каждый раз).
    const rnd = (() => {
      let s = 7;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })();
    const m4 = new T.Matrix4(),
      q = new T.Quaternion(),
      cc = new T.Color();
    const bl = [];
    for (let i = 0; i < 7000 && bl.length < 1500; i++) {
      const sx = -10 + rnd() * 340,
        sy = -20 + rnd() * 350,
        dp = distPath(sx, sy);
      if (dp < 11) continue;
      if (pts.some((p) => Math.hypot(p.x - sx, p.y - sy) < 16) || nearLM(sx, sy, 4)) continue;
      bl.push([sx, sy]);
    }
    // InstancedMesh — одна фигура, нарисованная тысячу раз за один вызов видеокарте. Так 1500 домов и тысячи деревьев не тормозят. Каждому экземпляру задаём положение, размер и цвет.
    const bi = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, envMapIntensity: 0.25 }),
      bl.length
    );
    bl.forEach(([sx, sy], i) => {
      const x = (sx - 170) * K,
        z = sy * K,
        y = hAt(x, z),
        h = 0.22 + rnd() * 0.95 * (1 - clamp((sy - 60) / 300) * 0.55),
        w = 0.32 + rnd() * 0.5,
        d = 0.32 + rnd() * 0.5;
      m4.compose(
        V(x, y + h / 2 - 0.05, z),
        q.setFromEuler(new T.Euler(0, rnd() * 0.6, 0)),
        V(w, h, d)
      );
      bi.setMatrixAt(i, m4);
      bi.setColorAt(
        i,
        cc.setHSL(rnd() < 0.2 ? 0.08 : 0.58, rnd() < 0.2 ? 0.25 : 0.08, 0.8 + rnd() * 0.15)
      );
    });
    bi.castShadow = true;
    bi.receiveShadow = true;
    scene.add(bi);
    // хвойные: в роще и в горах
    const tr = [];
    for (let i = 0; i < 4500 && tr.length < 1300; i++) {
      let sx, sy;
      if (i % 3 === 0) {
        sx = B3_POI.x + (rnd() - 0.5) * 110;
        sy = B3_POI.y + (rnd() - 0.5) * 90;
      } else {
        sx = -30 + rnd() * 400;
        sy = -60 + rnd() * 540;
      }
      if (distPath(sx, sy) < 11 || nearLM(sx, sy)) continue;
      const e = elevM(sx, sy);
      if (e > 2250) continue;
      tr.push([sx, sy]);
    }
    const ti = new T.InstancedMesh(
      new T.ConeGeometry(0.22, 0.85, 6),
      new T.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 1,
        flatShading: true,
        envMapIntensity: 0.2,
      }),
      tr.length
    );
    tr.forEach(([sx, sy], i) => {
      const s = 0.7 + rnd() * 0.8,
        x = (sx - 170) * K,
        z = sy * K;
      m4.compose(V(x, hAt(x, z) + 0.4 * s, z), q.identity(), V(s, s, s));
      ti.setMatrixAt(i, m4);
      ti.setColorAt(i, cc.setHSL(0.3 + rnd() * 0.05, 0.35, 0.26 + rnd() * 0.12));
    });
    ti.castShadow = true;
    scene.add(ti);
    // лиственные (карагачи) в городе
    const dt = [];
    for (let i = 0; i < 4000 && dt.length < 700; i++) {
      const sx = -20 + rnd() * 360,
        sy = -30 + rnd() * 360;
      if (distPath(sx, sy) < 7 || nearLM(sx, sy)) continue;
      dt.push([sx, sy]);
    }
    const di = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.34, 0),
      new T.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 1,
        flatShading: true,
        envMapIntensity: 0.2,
      }),
      dt.length
    );
    dt.forEach(([sx, sy], i) => {
      const s = 0.7 + rnd() * 0.7,
        x = (sx - 170) * K,
        z = sy * K;
      m4.compose(V(x, hAt(x, z) + 0.42 * s, z), q.identity(), V(s, s * 0.9, s));
      di.setMatrixAt(i, m4);
      di.setColorAt(i, cc.setHSL(0.27 + rnd() * 0.06, 0.4, 0.33 + rnd() * 0.1));
    });
    di.castShadow = true;
    scene.add(di);
    // тополя вдоль дорог — алматинская классика
    const pp = [];
    for (let i = 4; i < NS - 4; i += 4) {
      const [cx, cy] = cs[i];
      if (cy > 330) continue;
      if (pts.some((p) => Math.hypot(p.x - cx, p.y - cy) < 15) || nearLM(cx, cy, 2)) continue;
      const dx = cs[i + 2][0] - cs[i - 2][0],
        dy = cs[i + 2][1] - cs[i - 2][1],
        l = Math.hypot(dx, dy) || 1;
      for (const sd of [-1, 1]) pp.push([cx - (dy / l) * 4.1 * sd, cy + (dx / l) * 4.1 * sd, cy]);
    }
    const pi = new T.InstancedMesh(
      new T.ConeGeometry(0.15, 1.25, 7),
      new T.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 1,
        flatShading: true,
        envMapIntensity: 0.2,
      }),
      pp.length
    );
    pp.forEach(([sx, sy, ry], i) => {
      const s = 0.85 + rnd() * 0.35;
      m4.compose(V((sx - 170) * K, roadY(ry) - 0.14 + 0.6 * s, sy * K), q.identity(), V(s, s, s));
      pi.setMatrixAt(i, m4);
      pi.setColorAt(i, cc.setHSL(0.29, 0.38, 0.24 + rnd() * 0.07));
    });
    pi.castShadow = true;
    scene.add(pi);
  }
  /* ---------- станции: столбы сбоку от дороги ---------- */
  // Столбы-«булавки» станций: ставим рядом с дорогой (сбоку, в сторону достопримечательности), чтобы велосипед не проезжал сквозь столб.
  const stT = pts.map((_, i) => i / (N - 1)),
    pinMat = new T.MeshStandardMaterial({
      color: 0xff4b1f,
      roughness: 0.4,
      emissive: 0xff4b1f,
      emissiveIntensity: 0.25,
    }),
    pinG = [];
  pts.forEach((p, k) => {
    const g = new T.Group(),
      h = 3.4,
      m = p.poi
        ? new T.MeshStandardMaterial({
            color: 0x2f9e6b,
            emissive: 0x2f9e6b,
            emissiveIntensity: 0.3,
          })
        : pinMat;
    g.add(cyl(0.022, 0.022, h, 8, m, 0, h / 2, 0), cyl(0.13, 0.13, 0.02, 16, m, 0, 0.01, 0));
    const top = new T.Mesh(new T.SphereGeometry(0.13, 16, 12), m);
    top.position.y = h;
    g.add(top);
    const a = wp(stT[k]),
      b = wp(stT[k] + 0.003),
      c0 = wp(stT[k] - 0.003),
      dx = b.x - c0.x,
      dz = b.z - c0.z,
      l = Math.hypot(dx, dz) || 1,
      L = lmW[B3_STOPLM[k]].pos;
    let nx = -dz / l,
      nz = dx / l;
    if ((L.x - a.x) * nx + (L.z - a.z) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    g.position.set(a.x + nx * 1.05, a.y + 0.14, a.z + nz * 1.05);
    scene.add(g);
    pinG.push(g);
  });
  /* ---------- велосипед: геометрия собирается под рост и вес клиента ---------- */
  // rig — «каркас» велосипеда: группа, внутри которой лежат все детали. Двигая rig, двигаем весь велосипед; двигая детали внутри — делаем разбор.
  const rig = new T.Group();
  scene.add(rig);
  const M = (c, r = 0.45, m = 0.2) =>
    new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  // Материалы велосипеда: рама — лакированный металл (clearcoat), шины — резина, обод и сталь — металл, батарея, бирюзовые акценты и т.д.
  const mat = {
    frame: new T.MeshPhysicalMaterial({
      color: 0xf03a0c,
      roughness: 0.3,
      metalness: 0.45,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      envMapIntensity: 0.7,
    }),
    dark: M(0x1a222b, 0.5, 0.4),
    tire: M(0x14181d, 0.9, 0),
    rim: M(0xcfd6dd, 0.3, 0.85),
    steel: M(0x9aa5b1, 0.3, 0.85),
    batt: new T.MeshPhysicalMaterial({
      color: 0x1f2f3d,
      roughness: 0.4,
      metalness: 0.3,
      clearcoat: 0.6,
    }),
    acc: new T.MeshStandardMaterial({
      color: 0x19c2a0,
      roughness: 0.4,
      emissive: 0x19c2a0,
      emissiveIntensity: 0.55,
    }),
    rubber: M(0x0e1216, 0.9, 0),
    seat: M(0x2a323b, 0.8, 0.1),
  };
  let grp = {},
    spin = [],
    crank = null,
    flow = [],
    fa = V(0, 0, 0),
    fb = V(0, 0, 0),
    parts = [];
  const hiMat = new Map();
  /* Правила подбора (упрощённые, по типичным таблицам производителей; см. docs/3D.md) */
  const bikeCfg = (h, w) => {
    // Конфигуратор: из роста h и веса w считаем параметры. size — размер рамы (та же функция sizeFor, что у AI-агента); saddle — высота седла (0,883 × длина ноги ≈ 0,47 × рост);
    // bar/stem/crank — руль, вынос, шатуны по росту; heavy (≥95 кг) — усиленный комплект; range — запас хода (чем тяжелее, тем меньше); wf — коэффициент расхода батареи.
    const size = sizeFor(h, 'ebike'),
      k = size === 'L' ? 1 : 0.95,
      heavy = w >= 95;
    const saddle = Math.round(0.883 * 0.47 * h),
      bar = h < 170 ? 720 : h < 185 ? 740 : 760,
      stem = (size === 'L' ? 60 : 50) + (h >= 192 ? 10 : 0),
      crankL = h < 168 ? 165 : h < 185 ? 170 : 175;
    return {
      h,
      w,
      size,
      k,
      heavy,
      saddle,
      bar,
      stem,
      crank: crankL,
      tire: heavy ? '2,6' : '2,35',
      spokes: heavy ? 36 : 32,
      rotor: heavy ? 203 : 180,
      ring: heavy ? 32 : 34,
      fork: w < 60 ? 'мягкая' : w < 95 ? 'стандарт' : 'жёсткая',
      range: Math.round(clamp((100 * 95) / (w + 20), 40, 100)),
      wf: (w + 20) / 95,
      over: w > 130,
      lowSeat: h < 160,
      highSeat: h > 198,
    };
  };
  let cfg = bikeCfg(178, 75);
  // Строит велосипед заново под настройки c. Вызывается при каждом движении ползунков (не чаще кадра). Старые детали сначала удаляем и освобождаем память.
  const buildBike = (c) => {
    rig.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
    });
    rig.clear();
    grp = {};
    spin = [];
    flow = [];
    hiMat.clear();
    const tube = (a, b, r, m) => {
      a = V(...a);
      b = V(...b);
      const d = b.clone().sub(a),
        len = d.length();
      const me = new T.Mesh(new T.CylinderGeometry(r, r, len, 12), m);
      me.position.copy(a).add(b).multiplyScalar(0.5);
      me.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      return me;
    };
    const mk = (id) => {
      const g = new T.Group();
      grp[id] = g;
      rig.add(g);
      return g;
    };
    // Опорные точки рамы (в единицах сцены): BB — каретка, SC — верх подседельной трубы, HT/HB — верх и низ рулевой, RH — задняя втулка, FX/RX — оси колёс.
    // Рама L длиннее и выше (k=1), M чуть меньше (0,95). Усиленный комплект (heavy) — трубы толще в tr раз.
    const k = c.k,
      tr = c.heavy ? 1.25 : 1,
      R = 0.555,
      FX = 0.95 + (k - 1) * 0.8,
      RX = -0.95,
      BB = [-0.12, 0.36, 0],
      SC = [-0.12 - 0.22 * k, 0.36 + 0.76 * k, 0],
      HT = [FX - 0.21, SC[1], 0],
      HB = [FX - 0.15, SC[1] - 0.24, 0],
      RH = [RX, R, 0];
    // Рама: четыре главные трубы + задние перья. tube() соединяет две точки цилиндром нужной толщины.
    const fr = mk('frame');
    [
      [BB, SC, 0.035],
      [SC, HT, 0.034],
      [HB, BB, 0.045],
      [HT, HB, 0.05],
    ].forEach(([a, b, r]) => fr.add(tube(a, b, r * tr, mat.frame)));
    [-0.05, 0.05].forEach((z) => {
      fr.add(
        tube([BB[0], BB[1], z * 0.6], [RH[0], RH[1], z], 0.018 * tr, mat.frame),
        tube([SC[0], SC[1], z * 0.4], [RH[0], RH[1], z], 0.016 * tr, mat.frame)
      );
    });
    const fk = mk('fork'),
      crown = [HB[0] - 0.02, HB[1] + 0.02];
    fk.add(tube([crown[0], HT[1] - 0.1, 0], [crown[0], HT[1] + 0.1, 0], 0.02, mat.steel));
    [-0.07, 0.07].forEach((z) =>
      fk.add(
        tube([crown[0], crown[1], z * 0.6], [FX, R, z], 0.028 * (c.heavy ? 1.15 : 1), mat.dark)
      )
    );
    fk.add(tube([crown[0], crown[1], -0.04], [crown[0], crown[1], 0.04], 0.03, mat.dark));
    const tt = c.heavy ? 0.07 : 0.055;
    // Колесо: покрышка (тор) + протектор (маленькие коробки по кругу) + обод + втулка + спицы (их число зависит от веса: 32 или 36). Группа sp вращается при езде.
    const wheel = (id, cx) => {
      const g = mk(id),
        sp = new T.Group();
      sp.position.set(cx, R, 0);
      g.add(sp);
      spin.push(sp);
      sp.add(new T.Mesh(new T.TorusGeometry(R - tt, tt, 16, 48), mat.tire));
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2,
          kn = new T.Mesh(new T.BoxGeometry(0.022, 0.014, tt * 1.6), mat.tire);
        kn.position.set(Math.cos(a) * (R - 0.002), Math.sin(a) * (R - 0.002), 0);
        kn.rotation.z = a;
        sp.add(kn);
      }
      const rr = R - 2 * tt - 0.004;
      sp.add(new T.Mesh(new T.TorusGeometry(rr, 0.012, 8, 48), mat.rim));
      const hub = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.12, 16), mat.steel);
      hub.rotation.x = Math.PI / 2;
      sp.add(hub);
      for (let i = 0; i < c.spokes; i++) {
        const a = (i / c.spokes) * Math.PI * 2,
          z = (i % 2 ? 1 : -1) * 0.025;
        sp.add(tube([0, 0, z], [Math.cos(a) * rr, Math.sin(a) * rr, 0], 0.003, mat.rim));
      }
    };
    wheel('fw', FX);
    wheel('rw', RX);
    const BX = HT[0] + (c.stem - 50) * 0.004,
      BY = HT[1] + 0.18,
      BW = (0.32 * c.bar) / 740,
      br = mk('bar');
    br.add(
      tube([crown[0], HT[1] + 0.08, 0], [BX, BY, 0], 0.022, mat.dark),
      tube([BX, BY, -BW], [BX, BY, BW], 0.014, mat.dark)
    );
    [-BW, BW].forEach((z) =>
      br.add(tube([BX, BY, z * 0.88], [BX, BY, z * 1.14], 0.02, mat.rubber))
    );
    const disp = new T.Mesh(new T.BoxGeometry(0.1, 0.04, 0.07), mat.acc);
    disp.position.set(BX, BY + 0.04, 0);
    br.add(disp);
    // Высота седла: считаем из сантиметров конфигуратора и зажимаем в разумные границы, чтобы штырь не вылезал из рамы.
    let SY = BB[1] + (c.saddle / 100) * 1.45;
    SY = clamp(SY, SC[1] + 0.1, SC[1] + 0.62);
    const SX = SC[0] - (SY - SC[1]) * 0.25;
    const st = mk('seat');
    st.add(tube([SC[0], SC[1] - 0.05, 0], [SX, SY - 0.04, 0], 0.018, mat.steel));
    const sd = new T.Mesh(new T.CapsuleGeometry(0.05, 0.24, 6, 12), mat.seat);
    sd.rotation.z = Math.PI / 2;
    sd.position.set(SX, SY, 0);
    sd.scale.set(1, 1, 1.6);
    st.add(sd);
    // Мотор, батарея и трансмиссия — отдельные группы, чтобы при разборе они разлетались независимо.
    const mo = mk('motor');
    const mb = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.2, 24), mat.dark);
    mb.rotation.x = Math.PI / 2;
    mb.position.set(...BB);
    mo.add(mb);
    const mc = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.22, 24), mat.acc);
    mc.rotation.x = Math.PI / 2;
    mc.position.set(BB[0], BB[1], 0);
    mo.add(mc);
    const bt = mk('batt'),
      bv = V(...HB).sub(V(...BB)),
      bm = new T.Mesh(new T.BoxGeometry(bv.length() * 0.72, 0.075, 0.1), mat.batt);
    bm.position.set((BB[0] + HB[0]) / 2 + 0.01, (BB[1] + HB[1]) / 2 + 0.06, 0.075);
    bm.rotation.z = Math.atan2(bv.y, bv.x);
    bt.add(bm);
    const bl = new T.Mesh(new T.BoxGeometry(bv.length() * 0.5, 0.012, 0.102), mat.acc);
    bl.position.copy(bm.position);
    bl.position.y += 0.039;
    bl.rotation.z = bm.rotation.z;
    bt.add(bl);
    const dr = mk('drive');
    crank = new T.Group();
    crank.position.set(...BB);
    dr.add(crank);
    const CL = (0.17 * c.crank) / 170,
      CR = (0.11 * c.ring) / 34;
    const ring = new T.Mesh(new T.CylinderGeometry(CR, CR, 0.015, 32), mat.steel);
    ring.rotation.x = Math.PI / 2;
    ring.position.z = -0.1;
    crank.add(ring);
    crank.add(
      tube([0, 0, -0.13], [-CL, 0, -0.13], 0.014, mat.dark),
      tube([0, 0, 0.13], [CL, 0, 0.13], 0.014, mat.dark)
    );
    [
      [-CL, 0, -0.17],
      [CL, 0, 0.17],
    ].forEach((q) => {
      const pd = new T.Mesh(new T.BoxGeometry(0.1, 0.015, 0.07), mat.dark);
      pd.position.set(...q);
      crank.add(pd);
    });
    const cas = new T.Mesh(new T.CylinderGeometry(0.075, 0.04, 0.05, 20), mat.steel);
    cas.rotation.x = Math.PI / 2;
    cas.position.set(RX, R, -0.06);
    dr.add(cas);
    dr.add(
      tube([BB[0], BB[1] + CR, -0.1], [RX, R + 0.075, -0.06], 0.006, mat.dark),
      tube([BB[0], BB[1] - CR, -0.1], [RX, R - 0.075, -0.06], 0.006, mat.dark)
    );
    const bk = mk('brake'),
      RR = c.rotor / 1000;
    [FX, RX].forEach((x) => {
      const sp = new T.Group();
      sp.position.set(x, R, -0.05);
      bk.add(sp);
      spin.push(sp);
      const rt = new T.Mesh(new T.CylinderGeometry(RR, RR, 0.006, 32), mat.steel);
      rt.rotation.x = Math.PI / 2;
      sp.add(rt);
      const cl = new T.Mesh(new T.BoxGeometry(0.07, 0.05, 0.04), mat.acc);
      cl.position.set(x, R + RR - 0.01, -0.05);
      bk.add(cl);
    });
    for (let i = 0; i < 7; i++) {
      const m = new T.Mesh(
        new T.SphereGeometry(0.022, 8, 6),
        new T.MeshBasicMaterial({ color: 0x7dffe6 })
      );
      m.visible = false;
      rig.add(m);
      flow.push(m);
    }
    fa = V(bm.position.x - 0.18, bm.position.y - 0.02, 0.11);
    fb = V(BB[0] + 0.02, BB[1] + 0.03, 0.11);
    rig.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    // Точки, куда крепятся подписи деталей (в координатах велосипеда).
    const AT = {
      frame: [(SC[0] + HB[0]) / 2, (SC[1] + HB[1]) / 2 - 0.15, 0],
      fork: [FX - 0.05, 0.75, 0],
      fw: [FX, 0.2, 0],
      rw: [RX, 0.2, 0],
      bar: [BX + 0.02, BY - 0.02, BW * 0.9],
      seat: [SX + 0.01, SY, 0],
      motor: [BB[0], BB[1], 0.1],
      batt: [bm.position.x, bm.position.y, 0.12],
      drive: [BB[0], BB[1], -0.2],
      brake: [FX, R, -0.1],
    };
    parts = B3_PARTS.map((p) => ({ ...p, g: grp[p.id], at: AT[p.id] }));
    parts.forEach((p) =>
      p.g.traverse((o) => {
        if (o.isMesh) o.userData.m0 = o.material;
      })
    );
  };
  buildBike(cfg);
  // Подсветка детали: временно подменяем материал на копию со свечением. Оригинал хранится в userData.m0, чтобы вернуть.
  const hi = (o, on) => {
    if (!o.isMesh) return;
    if (on) {
      let m = hiMat.get(o.userData.m0);
      if (!m) {
        m = o.userData.m0.clone();
        m.emissive = new T.Color(0xff4b1f);
        m.emissiveIntensity = 0.45;
        hiMat.set(o.userData.m0, m);
      }
      o.material = m;
    } else o.material = o.userData.m0;
  };
  /* ---------- данные маршрута ---------- */
  // Таблица маршрута: для 900 точек считаем пройденный путь d (км), затраченную энергию wh и уклон. Расчёт упрощённый: плоская дорога ≈3 Вт·ч/км, в гору добавляется пропорционально уклону.
  // По индексу точки потом берём высоту, уклон, батарею и км для HUD.
  const TAB = [];
  {
    let d = 0,
      wh = 0,
      prev = curve.getPoint(0);
    for (let i = 0; i <= NS; i++) {
      const q = curve.getPoint(i / NS),
        seg = Math.hypot(q.x - prev.x, q.z - prev.z) * KM,
        e = baseM(q.z),
        pe = baseM(prev.z);
      const slope = seg > 0 ? (e - pe) / (seg * 1000) : 0;
      d += seg;
      wh += seg * (3 + 90 * Math.max(0, slope));
      TAB.push({ d, wh, e, slope });
      prev = q;
    }
  }
  const TOT = TAB[NS],
    smoothSlope = (i) => {
      let s = 0,
        n = 0;
      for (let k = -12; k <= 12; k++) {
        s += TAB[clamp(i + k, 0, NS)].slope;
        n++;
      }
      return s / n;
    };
  /* ---------- интерфейс ---------- */
  // Интерфейс поверх 3D: находим элементы по id, создаём кнопки-подписи деталей (labs) и булавки станций (pinL), палитру цветов рамы.
  const labBox = $$('b3l'),
    pinBox = $$('b3pins'),
    card = $$('b3card'),
    cn = $$('b3n'),
    ct = $$('b3t'),
    ctie = $$('b3tie'),
    bar = $$('b3bar'),
    stc = $$('b3st'),
    hud = $$('b3hud'),
    sum = $$('b3sum'),
    pnl = $$('b3pnl'),
    hd = document.querySelector('.b3h');
  labBox.innerHTML = parts
    .map((p, i) => `<button class="b3d" data-i="${i}"><i></i><span>${p.n}</span></button>`)
    .join('');
  const labs = [...labBox.children];
  const PINS = [
    ...pts.map((p, k) => ({
      key: 's' + k,
      name: p.poi ? p.name : p.name,
      cls: p.poi ? 'poi' : '',
      w: () => pinG[k].position.clone().add(V(0, 3.9, 0)),
      go: k,
      max: 70,
    })),
    ...Object.keys(B3_EXTRA).map((id) => ({
      key: 'l:' + id,
      name: B3_EXTRA[id].t.replace(/«|»/g, ''),
      cls: 'lmk',
      w: () => lmW[id].pos.clone().add(V(0, lmW[id].size * (id === 'koktobe' ? 1.02 : 1.1), 0)),
      go: B3_EXTRA[id].near,
      max: 160,
    })),
  ];
  pinBox.innerHTML = PINS.map(
    (p, i) =>
      `<button class="b3d pin ${p.cls}" data-i="${i}"><i></i><span>${p.name}</span></button>`
  ).join('');
  const pinL = [...pinBox.children];
  const COLS = [
    ['#f03a0c', 'Огонь'],
    ['#1a222b', 'Графит'],
    ['#19c2a0', 'Мята'],
    ['#2a6df4', 'Синий'],
  ];
  $$('b3cols').innerHTML = COLS.map(
    ([c, n], i) =>
      `<button class="b3col ${i ? '' : 'on'}" data-c="${c}" title="${n}" style="background:${c}"></button>`
  ).join('');
  const rng = $$('b3rng'),
    wrng = $$('b3w'),
    szTxt = $$('b3sz');
  let rbPend = false;
  const specHTML = (c) => {
    const r = (n, v, hl) => `<div${hl ? ' class="hl"' : ''}><span>${n}</span><b>${v}</b></div>`;
    return (
      r('Рама', `${c.size} · ${SZH[c.size]}`) +
      r('Седло от каретки', `≈${c.saddle} см`) +
      r('Руль / вынос', `${c.bar} / ${c.stem} мм`) +
      r('Шатуны', `${c.crank} мм`) +
      r('Колёса', c.heavy ? `36 спиц · ${c.tire}″` : `32 спицы · ${c.tire}″`, c.heavy) +
      r('Тормоза', `ротор ${c.rotor} мм`, c.heavy) +
      r('Звезда', `${c.ring}T${c.heavy ? ' · легче в гору' : ''}`, c.heavy) +
      r('Настройка вилки', c.fork, c.heavy) +
      r('Запас хода', `≈${c.range} км`) +
      (c.over
        ? '<p class="warn">Больше 130 кг — выше нагрузки, на которую рассчитан прокатный парк. Менеджер подберёт вариант лично.</p>'
        : c.lowSeat
          ? '<p class="warn">Рост ниже 160 см: седло опущено до упора — AI предложит примерку на станции.</p>'
          : c.highSeat
            ? '<p class="warn">Рост выше 198 см: штырь на максимуме — нужна примерка.</p>'
            : '')
    );
  };
  // Ползунки роста и веса: считаем конфиг, обновляем текст в панели и пересобираем велосипед. requestAnimationFrame + флаг rbPend не дают пересобирать чаще одного раза за кадр.
  const upd = () => {
    const h = +rng.value,
      w = +wrng.value;
    $$('b3h').textContent = h;
    $$('b3wv').textContent = w;
    cfg = bikeCfg(h, w);
    szTxt.innerHTML = specHTML(cfg);
    sum._r = 0;
    if (!rbPend) {
      rbPend = true;
      requestAnimationFrame(() => {
        rbPend = false;
        buildBike(cfg);
        active = -2;
      });
    }
  };
  rng.addEventListener('input', upd);
  wrng.addEventListener('input', upd);
  szTxt.innerHTML = specHTML(cfg);
  $$('b3cols').addEventListener('click', (ev) => {
    const b = ev.target.closest('.b3col');
    if (!b) return;
    [...$$('b3cols').children].forEach((x) => x.classList.toggle('on', x === b));
    mat.frame.color.set(b.dataset.c);
    const h = hiMat.get(mat.frame);
    if (h) h.color.set(b.dataset.c);
  });
  $$('b3go').addEventListener('click', () => {
    S.sel.m = 'm5';
    S.sel.size = cfg.size;
    go('bike');
  });
  // Состояние сцены: pin — какую деталь закрепили; p — сырое значение прокрутки (0…1); pS — сглаженное значение (его «догоняет» p); yaw — поворот мышью;
  // head/pitch — направление и наклон велосипеда; present — режим автопоказа; first — первый кадр (без плавных переходов).
  let pin = null,
    active = -1,
    hoverKey = null,
    p = 0,
    pS = 0,
    e = 0,
    yaw = 0,
    tYaw = 0,
    drag = null,
    raf = 0,
    alive = true,
    present = false,
    presAcc = 0,
    head = null,
    pitch = 0,
    tPrev = 0,
    first = true,
    cardKey = '';
  // Выделить деталь номер i: подсветить её в 3D, подсветить подпись и показать карточку с описанием (spec зависит от текущего конфига).
  const setActive = (i) => {
    if (i === active) return;
    active = i;
    parts.forEach((q, k) => q.g.traverse((o) => hi(o, k === i)));
    labs.forEach((l, k) => l.classList.toggle('on', k === i));
    if (i >= 0) {
      cn.textContent = parts[i].n;
      ct.textContent = typeof parts[i].spec === 'function' ? parts[i].spec(cfg) : parts[i].spec;
      ctie.textContent = parts[i].tie();
    }
  };
  labs.forEach((l, i) => {
    l.addEventListener('click', () => {
      pin = i;
      setActive(i);
    });
    l.addEventListener('mouseenter', () => {
      pin = i;
      setActive(i);
    });
  });
  // Границы фаз: RS — начало поездки (p), RE — конец; rideP(k) — значение p, при котором велосипед у остановки k. Нужны, чтобы клик по булавке прокручивал страницу к нужной остановке.
  const RS = 0.37,
    RE = 0.95,
    rideP = (k) => RS + ((RE - RS) * k) / (N - 1);
  // Плавно прокрутить страницу так, чтобы прогресс стал pp (используется кликами по булавкам и мини-карте).
  const scrollToP = (pp) => {
    const r = sec.getBoundingClientRect(),
      h = r.height - innerHeight,
      top = scrollY + r.top + pp * h;
    scrollTo({ top, behavior: 'smooth' });
  };
  pinL.forEach((l, i) => {
    l.addEventListener('click', () => scrollToP(rideP(PINS[i].go)));
    l.addEventListener('mouseenter', () => {
      hoverKey = PINS[i].key;
    });
    l.addEventListener('mouseleave', () => {
      hoverKey = null;
    });
  });
  {
    const sv = $$('b3svg'),
      line = [];
    for (let i = 0; i <= 120; i++) {
      const q = curve.getPoint(i / 120);
      line.push(q.x.toFixed(1) + ',' + q.z.toFixed(1));
    }
    sv.innerHTML = `<polyline points="${line.join(' ')}" fill="none" stroke="#9aa6b2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><polyline id="b3done" points="" fill="none" stroke="#ff4b1f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  ${Object.keys(B3_EXTRA)
    .map(
      (id) =>
        `<rect x="${LMS[id].x - 6}" y="${LMS[id].y - 6}" width="12" height="12" rx="3" fill="#7d94aa"/>`
    )
    .join('')}
  ${pts.map((q, k) => `<g class="mm" data-k="${k}"><circle cx="${q.x}" cy="${q.y}" r="${q.poi ? 11 : 9}" fill="${q.poi ? '#2f9e6b' : '#fff'}" stroke="${q.poi ? '#2f9e6b' : '#101820'}" stroke-width="4"/></g>`).join('')}<circle id="b3dot" r="9" fill="#ff4b1f" stroke="#fff" stroke-width="4"/>`;
    sv.addEventListener('click', (ev) => {
      const g = ev.target.closest('.mm');
      if (g) scrollToP(rideP(+g.dataset.k));
    });
  }
  const dot = $$('b3dot'),
    done = $$('b3done');
  // ГЛАВНАЯ СВЯЗЬ «ПРОКРУТКА → 3D»: положение блока на странице превращаем в число p от 0 до 1. Дальше frame() выбирает по p, что происходит в сцене.
  const onScroll = () => {
    const r = sec.getBoundingClientRect(),
      h = r.height - innerHeight;
    p = clamp(-r.top / Math.max(1, h));
    pin = null;
  };
  // Подгоняем размер canvas под экран (и под высоту шапки) и обновляем соотношение сторон камеры.
  const resize = () => {
    const hh = (document.querySelector('.ah') || { offsetHeight: 58 }).offsetHeight;
    stage.style.top = hh + 'px';
    stage.style.height = `calc(100vh - ${hh}px)`;
    const w = stage.clientWidth,
      h = stage.clientHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  // Вращение сцены мышью/пальцем: горизонтальный жест меняет yaw. touchAction='pan-y' оставляет вертикальный жест странице, чтобы можно было листать.
  cv.style.touchAction = 'pan-y';
  cv.addEventListener('pointerdown', (ev) => {
    drag = { x: ev.clientX, y: tYaw };
    cv.setPointerCapture(ev.pointerId);
  });
  cv.addEventListener('pointermove', (ev) => {
    if (drag) tYaw = drag.y + (ev.clientX - drag.x) * 0.008;
  });
  cv.addEventListener('pointerup', () => {
    drag = null;
  });
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', resize);
  const plb = $$('b3pl'),
    stopPresent = () => {
      present = false;
      plb.textContent = '▶ Показать';
    };
  plb.addEventListener('click', () => {
    if (present) {
      stopPresent();
      return;
    }
    present = true;
    plb.textContent = '❚❚ Стоп';
    if (p > 0.98) scrollTo({ top: sec.offsetTop - 10 });
  });
  ['wheel', 'touchstart', 'keydown'].forEach((ev) =>
    addEventListener(ev, stopPresent, { passive: true })
  );
  cv.addEventListener('pointerdown', stopPresent);
  // HTML карточки места: описание из B3_INFO + живые данные приложения (высота, свободные велосипеды, прогноз ML на 3 часа) + кнопка «Велосипеды на станции».
  const cardHTML = (key) => {
    if (key.startsWith('l:')) {
      const x = B3_EXTRA[key.slice(2)];
      return `<small>${x.k}</small><b>${x.t}</b><p>${x.d}</p><div class="b3tags">${x.f.map((t) => `<span>${t}</span>`).join('')}</div>`;
    }
    const k = +key.slice(1),
      pt = pts[k],
      x = B3_INFO[pt.id];
    return (
      `<small>Остановка ${k + 1} из ${N} · ${x.k}</small><b>${x.t}</b><p>${x.d}</p><div class="b3tags">${x.f.map((t) => `<span>${t}</span>`).join('')}</div>` +
      (pt.poi
        ? ''
        : `<div class="b3stn">Станция «${pt.name}» · ${pt.addr}</div><div class="b3kv"><span><i>${pt.el} м</i>высота</span><span><i>${freeAt(pt.id)}</i>свободно</span><span><i>${DEM[pt.id]}</i>аренд за 3 ч · ML</span></div><button class="sbtn o" data-a="station:${pt.id}">Велосипеды на станции</button>`)
    );
  };
  /* ---------- камеры ---------- */
  // КАМЕРА. L2W переводит «позицию относительно велосипеда» (угол, расстояние, высота) в мировую точку с учётом его направления.
  const L2W = (q, a, r, h) => {
    const c = Math.cos(head),
      sn = Math.sin(head),
      lx = Math.sin(a) * r,
      lz = Math.cos(a) * r;
    return V(q.x + lx * c + lz * sn, q.y + h, q.z - lx * sn + lz * c);
  };
  const stopPos = stT.map((t) => {
    const a = wp(t);
    a.y += LIFT;
    return a;
  });
  // Кинематографичная камера на остановке k: ставим камеру сбоку от велосипеда так, чтобы в кадре были и он, и достопримечательность; drift — лёгкий дрейф вокруг.
  const stopCam = (k, drift) => {
    const B = stopPos[k],
      L = lmW[B3_STOPLM[k]];
    let dx = B.x - L.pos.x,
      dz = B.z - L.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    const ang = 0.42 + drift + yaw,
      cx = dx * Math.cos(ang) - dz * Math.sin(ang),
      cz = dx * Math.sin(ang) + dz * Math.cos(ang),
      D = 7 + L.size * 0.55;
    return [
      V(B.x + cx * D, B.y + 2.1 + L.size * 0.28, B.z + cz * D),
      V(mix(B.x, L.pos.x, 0.5), mix(B.y + 0.7, L.pos.y + L.h * 0.7, 0.5), mix(B.z, L.pos.z, 0.5)),
    ];
  };
  const tmp = V(0, 0, 0),
    camP = V(0, 5, 10),
    camL = V(0, 1, 0);
  // ГЛАВНЫЙ ЦИКЛ: вызывается браузером перед каждым кадром (≈60 раз/с). Каждый кадр: 1) считаем сглаженный прогресс, 2) двигаем велосипед и детали,
  // 3) ставим камеру, 4) двигаем подписи и карточки, 5) обновляем HUD и мини-карту, 6) рисуем сцену. dt — время с прошлого кадра, чтобы скорость не зависела от мощности устройства.
  const frame = (now) => {
    if (!alive) return;
    if (!document.body.contains(cv)) {
      stop();
      return;
    }
    const dt = tPrev ? Math.min(0.1, Math.max(0.001, (now - tPrev) / 1000)) : 0.016;
    tPrev = now;
    if (present) {
      const r = sec.getBoundingClientRect(),
        h = r.height - innerHeight;
      if (-r.top < h - 2) {
        presAcc += (h / 90) * dt;
        const s = Math.floor(presAcc);
        if (s >= 1) {
          scrollBy(0, s);
          presAcc -= s;
        }
      } else stopPresent();
    }
    // Сглаживание: pS «догоняет» p по экспоненте (формула 1−e^(−dt·k) не зависит от fps). Из-за неё движение плавное, а не дёргается вместе с колесом мыши.
    const kS = 1 - Math.exp(-dt * 5);
    pS += (p - pS) * kS;
    if (Math.abs(p - pS) < 1e-5) pS = p;
    const P = first ? p : pS;
    e = sm(0.02, 0.09, P) * (1 - sm(0.2, 0.27, P));
    yaw += (tYaw - yaw) * (1 - Math.exp(-dt * 8));
    if (!drag) tYaw *= Math.pow(0.5, dt / 2.5);
    // Где мы на маршруте: rq — доля поездки (0…1), i0 — номер текущего отрезка между остановками, f — доля отрезка, fe — та же доля, но сглаженная (велосипед тормозит у остановки).
    // u — итоговый параметр точки на кривой.
    const rq = clamp((P - RS) / (RE - RS)),
      s = rq * (N - 1),
      i0 = Math.min(N - 2, Math.floor(s)),
      f = s - i0,
      fe = sm(0.24, 0.76, f),
      u = P < RS ? 0 : (i0 + fe) / (N - 1);
    const idx = Math.round(u * NS),
      q = wp(u),
      q2 = wp(u + 0.003),
      q0 = wp(u - 0.003),
      hx = q2.x - q0.x,
      hz = q2.z - q0.z,
      hy = q2.y - q0.y,
      hl = Math.hypot(hx, hz) || 1;
    // Направление движения: считаем из соседних точек маршрута; поворот сглаживаем, чтобы на изгибах велосипед не дёргался.
    const hh = Math.atan2(-hz, hx);
    if (head === null) head = hh;
    let dh = hh - head;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    head += dh * (first ? 1 : 1 - Math.exp(-dt * 6));
    const tp = P < RS ? 0 : Math.atan2(hy, hl) * 0.45;
    pitch += (tp - pitch) * (1 - Math.exp(-dt * 6));
    // Ставим велосипед на дорогу в точку q, поворачиваем по ходу и наклоняем по уклону (pitch).
    rig.position.set(q.x, q.y + LIFT, q.z);
    rig.rotation.order = 'YZX';
    rig.rotation.set(0, head, pitch);
    // Колёса и педали крутятся строго по пройденному пути (du), а не по времени: остановил прокрутку — колёса стоят; вниз-вверх — крутятся назад-вперёд.
    const du = TAB[idx].d;
    spin.forEach((sp) => {
      sp.rotation.z = ((-du / KM) * K) / 0.555;
    });
    crank.rotation.z = -du * 38;
    const riding = P >= RS - 0.005 && P < RE + 0.02,
      slope = smoothSlope(idx),
      assist = riding ? clamp(slope / 0.1) : 0;
    parts.forEach((qp) => {
      // Разбор деталей: смещение детали = её направление dir × коэффициент e (e растёт от 0 до 1 при разборе и обратно при сборке).
      const d = qp.dir;
      qp.g.position.set(d[0] * e, d[1] * e, d[2] * e);
    });
    flow.forEach((m, i) => {
      const on = assist > 0.05 && e < 0.02;
      m.visible = on;
      if (on) m.position.lerpVectors(fa, fb, (now * 0.0012 * (0.7 + assist) + i / flow.length) % 1);
    });
    anim.forEach((a) => a(now));
    // камера
    // cP — куда поставить камеру, cL — куда она смотрит. До поездки камера облетает велосипед; при поездке смешиваем пресет отрезка (B3_CAM) с кинематографичным видом остановки (stopCam).
    let cP, cL;
    const ex = sm(0.2, 0.27, P),
      pn = sm(0.27, RS, P);
    if (P < RS) {
      const a = -0.55 + Math.min(P, 0.2) * 3.2 + ex * 0.66 + yaw,
        r = 6.2 + e * 3.4 - ex,
        h = 1.7 + e * 0.9 - ex * 0.2;
      cP = L2W(q, a, r, h);
      cL = V(q.x, q.y + 0.85, q.z);
      if (pn > 0) {
        const [sp, sl] = stopCam(0, 0);
        cP.lerp(sp, pn);
        cL.lerp(sl, pn);
      }
    } else {
      const A = B3_CAM[i0],
        B = B3_CAM[i0 + 1];
      cP = L2W(q, mix(A[0], B[0], fe) + yaw, mix(A[1], B[1], fe), mix(A[2], B[2], fe));
      cL = V(q.x, q.y + 0.85, q.z);
      const kk = f < 0.5 ? i0 : i0 + 1,
        sw = f < 0.5 ? 1 - sm(0.06, 0.3, f) : sm(0.7, 0.94, f),
        drift = (f < 0.5 ? f : f - 1) * 0.7;
      if (sw > 0) {
        const [sp, sl] = stopCam(kk, drift);
        cP.lerp(sp, sw);
        cL.lerp(sl, sw);
      }
    }
    // Финал (p>0.955): камера поднимается над городом, показывая весь маршрут целиком.
    const wf = sm(0.955, 1, P);
    if (wf > 0) {
      const mid = wp(0.55),
        ml = wp(0.62);
      cP.lerp(V(mid.x + 4, mid.y + 78, mid.z - 150), wf);
      cL.lerp(V(ml.x, ml.y + 8, ml.z), wf);
    }
    // Камера не должна уйти под землю: минимум 1,3 единицы над рельефом.
    cP.y = Math.max(cP.y, hAt(cP.x, cP.z) + 1.3);
    if (first) {
      camP.copy(cP);
      camL.copy(cL);
    } else {
      camP.lerp(cP, 1 - Math.exp(-dt * 6));
      camL.lerp(cL, 1 - Math.exp(-dt * 7));
    }
    // Камера не прыгает в новую точку, а плавно «подтягивается» к ней (camP, camL) — это и даёт киношную плавность.
    cam.position.copy(camP);
    cam.lookAt(camL);
    sky.position.copy(cam.position);
    sun.position.set(rig.position.x + 26, rig.position.y + 44, rig.position.z + 18);
    sun.target.position.copy(rig.position);
    // детали
    // Детали при разборе: если пользователь не закрепил деталь, подсвечиваем по очереди по мере прокрутки (p от 0.09 до 0.2).
    if (pin === null)
      setActive(
        P > 0.09 && P < 0.2
          ? Math.min(parts.length - 1, Math.floor(((P - 0.09) / 0.11) * parts.length))
          : -1
      );
    else setActive(pin);
    card.classList.toggle('on', active >= 0 && P < 0.21);
    const w = stage.clientWidth,
      hgt = stage.clientHeight;
    parts.forEach((qp, i) => {
      tmp.set(qp.at[0] + qp.g.position.x, qp.at[1] + qp.g.position.y, qp.at[2] + qp.g.position.z);
      rig.localToWorld(tmp);
      tmp.project(cam);
      labs[i].style.transform =
        `translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * hgt}px)`;
      const on = P < 0.21 && e > 0.1;
      labs[i].style.opacity = on ? String(Math.min(1, e * 1.6)) : '0';
      labs[i].style.pointerEvents = on && e > 0.25 ? 'auto' : 'none';
    });
    // Булавки станций: переводим 3D-точку в экранные пиксели (project) и двигаем HTML-кнопки. Видны только вблизи и в фазе поездки.
    const ridePh = P >= RS - 0.02;
    pinG.forEach((g) => {
      g.visible = g.position.distanceTo(cam.position) > 4;
    });
    PINS.forEach((pp, i) => {
      const wpos = pp.w(),
        dd = wpos.distanceTo(cam.position);
      tmp.copy(wpos).project(cam);
      const vis =
        tmp.z < 1 &&
        ridePh &&
        (dd < pp.max || wf > 0.3 || hoverKey === pp.key) &&
        Math.abs(tmp.x) < 1.05 &&
        Math.abs(tmp.y) < 1.05 &&
        dd > 5;
      pinL[i].style.transform =
        `translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * hgt}px)`;
      pinL[i].style.opacity = vis ? String(clamp(1.3 - dd / pp.max) + 0.25) : '0';
      pinL[i].style.pointerEvents = vis ? 'auto' : 'none';
    });
    // карточка места
    // Какая карточка места нужна сейчас: при наведении мыши — выбранная, иначе — ближайшая остановка, если велосипед рядом с ней.
    let want = '';
    if (hoverKey && ridePh) want = hoverKey;
    else if (riding && wf < 0.4 && P >= RS) {
      const kk = f < 0.5 ? i0 : i0 + 1,
        sw = f < 0.5 ? 1 - sm(0.06, 0.3, f) : sm(0.7, 0.94, f);
      if (sw > 0.6) want = 's' + kk;
    }
    if (want !== cardKey) {
      cardKey = want;
      if (want) stc.innerHTML = cardHTML(want);
    }
    stc.classList.toggle('on', !!want);
    // HUD
    // HUD: батарея = 100% минус энергия пути (wh), умноженная на коэффициент веса клиента (cfg.wf), делённая на ёмкость; часы и тариф считаем через функции продукта (durFor, priceOf).
    // Расчёт упрощённый (оценка), а не измерение.
    const bat = Math.max(0, 100 - (TAB[idx].wh * cfg.wf) / 5),
      hours = TAB[idx].d / 17 + rq * N * 0.02,
      dur = durFor(Math.max(0.2, hours)),
      price = priceOf(MD.m5, dur),
      showHud = riding && P < RE + 0.015;
    hud.classList.toggle('on', showHud);
    if (showHud)
      hud.innerHTML = `<div><i>${Math.round(TAB[idx].e)} м</i><span>высота</span></div><div><i>${Math.max(0, slope * 100).toFixed(0)}%</i><span>уклон</span></div><div><i>${Math.round(bat)}%</i><span>батарея</span><u style="--v:${bat}%"></u></div><div><i>${Math.round(assist * 100)}%</i><span>помощь мотора</span><u style="--v:${assist * 100}%"></u></div><div><i>${TAB[idx].d.toFixed(1)} км</i><span>≈ пройдено</span></div><div><i>${fmt(price)}</i><span>тариф: ${durName(dur)}</span></div>`;
    // Итоговая карточка маршрута: км, набор высоты, остаток заряда и тариф; кнопки «Забронировать» и «Подобрать с AI» ведут обратно в приложение.
    const fin = P > 0.955;
    sum.classList.toggle('on', fin);
    if (fin && !sum._r) {
      sum._r = 1;
      const eb = Math.max(0, Math.round(100 - (TOT.wh * cfg.wf) / 5)),
        dd = durFor(TOT.d / 17 + 0.15);
      sum.innerHTML = `<small>Итог маршрута</small><b>Роща Баума → Медеу</b><div class="b3kv"><span><i>≈${TOT.d.toFixed(0)} км</i>9 остановок</span><span><i>+${STM.s8.el - STM.s1.el} м</i>набор от Арбата до Медеу</span><span><i>${eb}%</i>заряда осталось</span><span><i>${fmt(priceOf(MD.m5, dd))}</i>${durName(dd)}</span></div><p>Без мотора подъём к Медеу — испытание даже для подготовленного райдера. С электро-MTB он по силам новичку. Расчёт по упрощённой модели рельефа и расхода.</p><div class="b3btns"><button class="sbtn o" data-a="bike:m5">Забронировать Cube Reaction Hybrid</button><button class="sbtn" data-a="go:ai">Подобрать с AI</button></div>`;
    }
    pnl.classList.toggle('on', P > 0.235 && P < RS + 0.01);
    hd.style.opacity = String(1 - sm(0, 0.05, P));
    const ci = cs[Math.min(NS, Math.round(u * NS))];
    dot.setAttribute('cx', ci[0]);
    dot.setAttribute('cy', ci[1]);
    {
      const n = Math.round(u * 120),
        arr = [];
      for (let k = 0; k <= n; k++) {
        const c2 = cs[Math.round((k / 120) * NS)];
        arr.push(c2[0].toFixed(0) + ',' + c2[1].toFixed(0));
      }
      done.setAttribute('points', arr.join(' '));
    }
    bar.style.width = p * 100 + '%';
    first = false;
    renderer.render(scene, cam);
    raf = requestAnimationFrame(frame);
  };
  // Остановка сцены при уходе с вкладки: отменяем цикл, снимаем обработчики и освобождаем видеопамять (иначе сцены накапливались бы).
  const stop = () => {
    alive = false;
    cancelAnimationFrame(raf);
    removeEventListener('scroll', onScroll);
    removeEventListener('resize', resize);
    renderer.dispose();
  };
  // Доступ из консоли для проверки и тестов: __b3.stop() и __b3.debug (текущий прогресс, позиции камеры и велосипеда). На работу сцены не влияет.
  window.__b3 = {
    stop,
    debug: {
      get p() {
        return pS;
      },
      info: () => ({
        cam: cam.position.toArray().map((v) => +v.toFixed(2)),
        bike: rig.position.toArray().map((v) => +v.toFixed(2)),
        lm: B3_STOPLM.map((k) => [k, lmW[k].pos.toArray().map((v) => +v.toFixed(1))]),
        stops: stopPos.map((v) => v.toArray().map((x) => +x.toFixed(1))),
      }),
    },
  };
  // Старт: подогнать размер, посчитать прогресс прокрутки и запустить цикл кадров
  resize();
  onScroll();
  raf = requestAnimationFrame(frame);
}
