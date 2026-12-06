"""Генератор СИНТЕТИЧЕСКОГО журнала аренд TauRide (реального журнала нет, см. Milestone 1, риск №2).

Сезон: 1 апреля – 31 октября 2025, станции из прототипа, часы 8–21.
Спрос = базовый уровень станции × профиль часа × день недели × погода × случайный шум (Пуассон).
Правила написаны нами, поэтому модель «открывает» именно их — это нужно говорить на защите прямо.
"""
import numpy as np, pandas as pd

STATIONS = {  # id: (название, базовый спрос в час, доля выходных-бонуса, чувствительность к температуре)
    "s1": ("Арбат", 1.6, 1.3, 0.8), "s2": ("Парк 28 панфиловцев", 1.3, 1.5, 1.0),
    "s3": ("МУИТ", 1.7, 0.7, 0.6), "s4": ("ЦПКО им. Горького", 1.9, 1.7, 1.1),
    "s5": ("Esentai", 1.2, 1.4, 0.9), "s6": ("Ботанический сад", 1.0, 1.5, 1.0),
    "s7": ("Парк Первого Президента", 2.0, 1.6, 1.0), "s8": ("Медеу", 2.6, 1.9, 1.2),
}
HOURS = list(range(8, 22))
# профиль по часам: утро слабый, пик 15-18
HOUR_PROFILE = dict(zip(HOURS, [.25, .4, .6, .7, .75, .85, .95, 1.1, 1.25, 1.2, 1.0, .8, .5, .3]))

def make(seed=42):
    rng = np.random.default_rng(seed)
    days = pd.date_range("2025-04-01", "2025-10-31")
    rows = []
    for d in days:
        doy = d.dayofyear
        # температура: сезонная кривая + шум дня (Алматы, пик в июле)
        t_day = 6 + 20 * np.sin(np.pi * (doy - 60) / 200) + rng.normal(0, 3.5)
        rain = rng.random() < (0.22 if d.month in (4, 5, 10) else 0.12)
        precip = rng.gamma(2, 2) if rain else 0.0
        weekend = d.dayofweek >= 5
        for h in HOURS:
            t = t_day + 4 * np.sin(np.pi * (h - 8) / 14) - 2  # теплее днём
            for sid, (name, base, wk, tsens) in STATIONS.items():
                lam = base * HOUR_PROFILE[h]
                # МУИТ — учебные дни, утро/вечер; парки — выходные и пик
                if sid == "s3":
                    lam *= (0.6 if weekend else 1.0) * (1.3 if h in (8, 9, 17, 18) and not weekend else 1.0)
                else:
                    lam *= wk if weekend else 1.0
                # температура: комфорт 18–27°, холод и жара режут
                comfort = np.exp(-((t - 22.5) / (9 / tsens)) ** 2)
                lam *= 0.25 + 0.95 * comfort
                if precip > 0:
                    lam *= 0.2 if precip > 3 else 0.55
                if h >= 20 and d.month == 10:
                    lam *= 0.5  # рано темнеет осенью
                rows.append((d, sid, h, d.dayofweek, d.month, round(t, 1), round(precip, 1), int(rng.poisson(max(lam, 0.01)))))
    return pd.DataFrame(rows, columns=["date", "station", "hour", "dow", "month", "temp", "precip", "rentals"])

if __name__ == "__main__":
    df = make()
    df.to_csv("rentals_synthetic.csv", index=False)
    print(df.shape, "всего аренд:", df.rentals.sum())
    print(df.groupby("station").rentals.sum())
