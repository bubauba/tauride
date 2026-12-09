"""Обучение модели прогноза спроса по станции и часу и экспорт прогноза для панели сотрудников.

КАК ЭТО РАБОТАЕТ ПРОСТЫМИ СЛОВАМИ
  1. Берём таблицу прошлых аренд (станция, час, день недели, температура, дождь → сколько взяли).
  2. Прячем от модели последние ~6 недель: это «экзамен».
  3. Модель (LightGBM) учится на остальном: строит сотни маленьких деревьев «если..., то...».
  4. Проверяем на спрятанных неделях: сравниваем с простой базой («среднее по станции и часу»).
  5. Считаем прогноз для 32 сценариев (будни/выходной × температура × дождь) и сохраняем в файл,
     который читает приложение. Сама модель в браузер не попадает — туда уходят только её ответы.

Запуск:  cd ml && python3 train.py
"""
import json, numpy as np, pandas as pd, lightgbm as lgb
from sklearn.metrics import mean_absolute_error
from generate_data import make, STATIONS, HOURS

# ── 1. ДАННЫЕ ────────────────────────────────────────────────────────────────
# make() — наш генератор синтетического журнала аренд (реальной истории пока нет).
# Когда она появится, эту строку заменяют на pd.read_csv("настоящий_файл.csv") с теми же колонками.
df = make()

# Модель умеет работать только с числами, поэтому "s3" превращаем в 3,
# а «выходной или нет» — в 0/1 (колонка dow: 0 = понедельник … 6 = воскресенье).
df["station_id"] = df.station.str[1:].astype(int)
df["weekend"] = (df.dow >= 5).astype(int)

# FEATS — «признаки»: то, по чему модель угадывает спрос. Ответ (rentals) в этот список не входит.
FEATS = ["station_id", "hour", "dow", "month", "temp", "precip", "weekend"]

# ── 2. РАЗДЕЛЕНИЕ НА «УЧЕБНИК» И «ЭКЗАМЕН» ─────────────────────────────────────
# Разделяем ПО ВРЕМЕНИ: учимся на прошлом, проверяем на будущем. Строки НЕ перемешиваем:
# иначе модель «подсмотрит» соседние часы того же дня, и точность будет нечестно высокой.
cut = pd.Timestamp("2025-09-20")
train, test = df[df.date < cut], df[df.date >= cut]

# ── 3. БАЗОВАЯ ЛИНИЯ ─────────────────────────────────────────────────────────
# База — то, что сделал бы менеджер «по опыту», без ML: среднее по станции и часу за прошлое.
# Если модель не лучше базы, то ML здесь не нужен. Поэтому всегда сравниваем с ней.
base = train.groupby(["station", "hour"]).rentals.mean().rename("base")
test = test.join(base, on=["station", "hour"])
mae_base = mean_absolute_error(test.rentals, test.base)  # MAE = средняя ошибка в штуках

# ── 4. МОДЕЛЬ ────────────────────────────────────────────────────────────────
# LightGBM — ансамбль решающих деревьев. Каждое следующее дерево исправляет ошибки предыдущих.
#   objective="poisson"  — считаем штуки (0, 1, 2 велика), а не плавные числа; прогноз не бывает отрицательным
#   n_estimators=300     — сколько деревьев строим
#   learning_rate=0.05   — насколько сильно каждое дерево поправляет ответ (мало = аккуратно)
#   num_leaves=15        — «размер» одного дерева; маленький, чтобы не заучивать шум (переобучение)
#   min_child_samples=30 — правило в дереве должно опираться минимум на 30 примеров
#   random_state=42      — чтобы результат повторялся при каждом запуске
model = lgb.LGBMRegressor(objective="poisson", n_estimators=300, learning_rate=0.05, num_leaves=15,
                          min_child_samples=30, random_state=42, verbose=-1)
model.fit(train[FEATS], train.rentals)  # fit = «учись»: подбирает деревья под учебные данные

# predict = «ответь»: модель видит только признаки теста и угадывает rentals, не зная настоящего ответа.
test = test.assign(pred=model.predict(test[FEATS]))
mae_model = mean_absolute_error(test.rentals, test.pred)

# MAE на уровне «станция × 3 часа» — так прогноз реально используется менеджером
# (он планирует перевозку на окно, а не на отдельный час). hour // 3 склеивает часы в блоки по три.
g = test.assign(blk=test.hour // 3)
agg = g.groupby(["date", "station", "blk"])[["rentals", "pred", "base"]].sum()
mae3_model = mean_absolute_error(agg.rentals, agg.pred)
mae3_base = mean_absolute_error(agg.rentals, agg.base)

# Важность признаков: насколько часто модель опиралась на каждый признак при построении деревьев.
imp = dict(sorted(zip(FEATS, model.feature_importances_.tolist()), key=lambda x: -x[1]))
print(f"MAE по часу:      базовая линия {mae_base:.3f} | модель {mae_model:.3f}  (лучше на {100*(1-mae_model/mae_base):.0f}%)")
print(f"MAE по 3 часам:   базовая линия {mae3_base:.3f} | модель {mae3_model:.3f}  (лучше на {100*(1-mae3_model/mae3_base):.0f}%)")
print("Важность признаков:", imp)

# ── 5. ПРОГНОЗ «НА ЗАВТРА» ─────────────────────────────────────────────────────
# Строим «будущую» таблицу: для каждой станции и каждого часа задаём условия (+12°, без осадков),
# а колонку с ответом не даём — её и предсказывает модель.
tomorrow = pd.Timestamp("2025-10-04")
rows = [(int(s[1:]), h, tomorrow.dayofweek, tomorrow.month, 12.0, 0.0, int(tomorrow.dayofweek >= 5))
        for s in STATIONS for h in HOURS]
fx = pd.DataFrame(rows, columns=FEATS)
fx["pred"] = model.predict(fx).clip(0)  # clip(0): спрос не бывает отрицательным

# out — всё, что уйдёт в приложение: прогнозы, метрики и важность признаков.
out = {
    "note": "Прогноз построен моделью LightGBM на СИНТЕТИЧЕСКИХ данных (журнала аренд пока нет).",
    "scenario": {"temp": 12.0, "precip": 0.0, "dow": int(tomorrow.dayofweek)},
    "hours": HOURS,
    "by_hour_total": [round(float(fx[fx.hour == h].pred.sum()), 1) for h in HOURS],  # сумма по всем станциям, по часам
    "by_station": {f"s{sid}": [round(float(v), 2) for v in fx[fx.station_id == sid].pred] for sid in range(1, 9)},
    "metrics": {"mae_hour_baseline": round(mae_base, 3), "mae_hour_model": round(mae_model, 3),
                "mae_3h_baseline": round(mae3_base, 3), "mae_3h_model": round(mae3_model, 3),
                "train_rows": int(len(train)), "test_rows": int(len(test))},
    "feature_importance": imp,
}

# ── 6. СЦЕНАРИИ «А ЧТО ЕСЛИ» ──────────────────────────────────────────────────
# Модель живёт в Python, а в браузере её нет. Поэтому ВСЕ нужные менеджеру ситуации мы считаем заранее:
#   2 типа дня × 8 температур × 2 варианта (дождь/нет) = 32 сценария.
# Ключ сценария: w1_t25_r0 = выходной (w1), +25° (t25), без дождя (r0).
# Приложение просто достаёт нужную запись по ключу, когда менеджер жмёт кнопки.
SC = {}
for wk, dow in ((0, 1), (1, 5)):               # будни = вторник (dow 1), выходной = суббота (dow 5)
    for t in (-5, 0, 5, 10, 15, 20, 25, 30):    # температуры, на которых строим сценарии
        for r in (0, 1):                        # 0 = без осадков, 1 = дождь
            # 10 — месяц (октябрь); 4.0 мм — «настоящий» дождь (в генераторе порог сильного дождя 3 мм)
            rows = [(int(s[1:]), h, dow, 10, float(t), 4.0 if r else 0.0, wk) for s in STATIONS for h in HOURS]
            f = pd.DataFrame(rows, columns=FEATS); f["pred"] = model.predict(f).clip(0)
            SC[f"w{wk}_t{t}_r{r}"] = {
                "tot": [round(float(f[f.hour == h].pred.sum()), 1) for h in HOURS],  # спрос по часам, все станции вместе
                "st": {f"s{i}": [round(float(v), 2) for v in f[f.station_id == i].pred] for i in range(1, 9)}}  # по станциям
out["scenarios"] = SC

# ── 7. СОХРАНЕНИЕ ────────────────────────────────────────────────────────────
json.dump(out, open("forecast.json", "w"), ensure_ascii=False, indent=1)
# Тот же прогноз как JS-файл: index.html открывается двойным кликом (по file:// браузер не даёт
# читать json через fetch), а подключить обычный <script> можно всегда.
open("../frontend/js/data/forecast.js", "w").write("window.FORECAST=" + json.dumps(out, ensure_ascii=False) + ";\n")
print("OK: ml/forecast.json и frontend/js/data/forecast.js")
