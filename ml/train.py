"""Обучение модели прогноза спроса по станции и часу и экспорт прогноза для панели сотрудников."""
import json, numpy as np, pandas as pd, lightgbm as lgb
from sklearn.metrics import mean_absolute_error
from generate_data import make, STATIONS, HOURS

df = make()
df["station_id"] = df.station.str[1:].astype(int)
df["weekend"] = (df.dow >= 5).astype(int)
FEATS = ["station_id", "hour", "dow", "month", "temp", "precip", "weekend"]

# Разделение ПО ВРЕМЕНИ: учимся на прошлом, проверяем на последних ~6 неделях (не перемешиваем!)
cut = pd.Timestamp("2025-09-20")
train, test = df[df.date < cut], df[df.date >= cut]

# Базовая линия: средний спрос по станции и часу за прошлое (без погоды)
base = train.groupby(["station", "hour"]).rentals.mean().rename("base")
test = test.join(base, on=["station", "hour"])
mae_base = mean_absolute_error(test.rentals, test.base)

# Модель
model = lgb.LGBMRegressor(objective="poisson", n_estimators=300, learning_rate=0.05, num_leaves=15,
                          min_child_samples=30, random_state=42, verbose=-1)
model.fit(train[FEATS], train.rentals)
test = test.assign(pred=model.predict(test[FEATS]))
mae_model = mean_absolute_error(test.rentals, test.pred)
# MAE на уровне «станция × 3 часа» — так прогноз реально используется менеджером
g = test.assign(blk=test.hour // 3)
agg = g.groupby(["date", "station", "blk"])[["rentals", "pred", "base"]].sum()
mae3_model = mean_absolute_error(agg.rentals, agg.pred)
mae3_base = mean_absolute_error(agg.rentals, agg.base)

imp = dict(sorted(zip(FEATS, model.feature_importances_.tolist()), key=lambda x: -x[1]))
print(f"MAE по часу:      базовая линия {mae_base:.3f} | модель {mae_model:.3f}  (лучше на {100*(1-mae_model/mae_base):.0f}%)")
print(f"MAE по 3 часам:   базовая линия {mae3_base:.3f} | модель {mae3_model:.3f}  (лучше на {100*(1-mae3_model/mae3_base):.0f}%)")
print("Важность признаков:", imp)

# Прогноз на «завтра»: +12°, без осадков (как в панели), дата — следующий день после даты запуска демо
tomorrow = pd.Timestamp("2025-10-04")
rows = [(int(s[1:]), h, tomorrow.dayofweek, tomorrow.month, 12.0, 0.0, int(tomorrow.dayofweek >= 5))
        for s in STATIONS for h in HOURS]
fx = pd.DataFrame(rows, columns=FEATS)
fx["pred"] = model.predict(fx).clip(0)
out = {
    "note": "Прогноз построен моделью LightGBM на СИНТЕТИЧЕСКИХ данных (журнала аренд пока нет).",
    "scenario": {"temp": 12.0, "precip": 0.0, "dow": int(tomorrow.dayofweek)},
    "hours": HOURS,
    "by_hour_total": [round(float(fx[fx.hour == h].pred.sum()), 1) for h in HOURS],
    "by_station": {f"s{sid}": [round(float(v), 2) for v in fx[fx.station_id == sid].pred] for sid in range(1, 9)},
    "metrics": {"mae_hour_baseline": round(mae_base, 3), "mae_hour_model": round(mae_model, 3),
                "mae_3h_baseline": round(mae3_base, 3), "mae_3h_model": round(mae3_model, 3),
                "train_rows": int(len(train)), "test_rows": int(len(test))},
    "feature_importance": imp,
}

# Сценарии «а что если»: день (будни/выходной) × температура × дождь — панель сотрудника переключает их без Python
SC = {}
for wk, dow in ((0, 1), (1, 5)):               # вторник / суббота
    for t in (-5, 0, 5, 10, 15, 20, 25, 30):
        for r in (0, 1):
            rows = [(int(s[1:]), h, dow, 10, float(t), 4.0 if r else 0.0, wk) for s in STATIONS for h in HOURS]
            f = pd.DataFrame(rows, columns=FEATS); f["pred"] = model.predict(f).clip(0)
            SC[f"w{wk}_t{t}_r{r}"] = {
                "tot": [round(float(f[f.hour == h].pred.sum()), 1) for h in HOURS],
                "st": {f"s{i}": [round(float(v), 2) for v in f[f.station_id == i].pred] for i in range(1, 9)}}
out["scenarios"] = SC
json.dump(out, open("forecast.json", "w"), ensure_ascii=False, indent=1)
# для открытия index.html двойным кликом (fetch по file:// не работает) — тот же прогноз как JS-файл
open("../frontend/js/data/forecast.js", "w").write("window.FORECAST=" + json.dumps(out, ensure_ascii=False) + ";\n")
print("OK: ml/forecast.json и frontend/js/data/forecast.js")
