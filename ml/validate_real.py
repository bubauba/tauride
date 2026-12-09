"""Проверка метода на РЕАЛЬНЫХ данных: Capital Bikeshare (Вашингтон), 2011–2012, почасовой прокат.
Источник: UCI Machine Learning Repository, Bike Sharing Dataset (CC BY 4.0), Fanaee-T & Gama, 2013.
Идея: тот же пайплайн (LightGBM, poisson, разделение по времени, сравнение с базой), что и для TauRide.
Запуск: python3 ml/validate_real.py
"""
import json, os, numpy as np, pandas as pd, lightgbm as lgb
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt

HERE = os.path.dirname(os.path.abspath(__file__))
df = pd.read_csv(os.path.join(HERE, 'data', 'uci_bike_hour.csv'), parse_dates=['dteday'])
# t — точное время (дата + час); по нему сортируем и режем «учебник» и «экзамен»
df['t'] = df['dteday'] + pd.to_timedelta(df['hr'], unit='h')
df = df.sort_values('t').reset_index(drop=True)

# CUT — граница: всё ДО неё модель видит при обучении, всё ПОСЛЕ — экзамен (окт–дек 2012)
CUT = pd.Timestamp('2012-10-01')           # всё до — учебник, после — экзамен (окт–дек 2012)
# Признаки реального набора: час, день недели, рабочий/праздник, месяц, температура, влажность, ветер, погода (1 ясно … 4 ливень)
FEATS = ['hr', 'weekday', 'workingday', 'holiday', 'mnth', 'temp', 'hum', 'windspeed', 'weathersit']
tr, te = df[df.t < CUT], df[df.t >= CUT]

# База: среднее по (час × рабочий день) на учебной части — то, что сделал бы менеджер «по опыту»
base = tr.groupby(['hr', 'workingday'])['cnt'].mean().rename('base')
te = te.join(base, on=['hr', 'workingday'])
# Поправка на рост спроса (в 2012 прокат вырос): база масштабируется на средний уровень последних 8 недель обучения
# В 2012 прокат вырос по сравнению с 2011. Чтобы база была честной, масштабируем её на уровень последних 8 недель обучения.
lvl = tr[tr.t >= CUT - pd.Timedelta(weeks=8)]['cnt'].mean() / tr['cnt'].mean()
te['base_adj'] = te['base'] * lvl

P = dict(objective='poisson', learning_rate=0.05, num_leaves=63, min_data_in_leaf=20,
         feature_fraction=0.9, bagging_fraction=0.9, bagging_freq=1, verbose=-1, seed=42)
# Тренд роста: добавляем «номер дня» — иначе дерево не знает, что спрос растёт со временем
# day_n — «сколько дней прошло с начала данных»: даёт модели понять, что спрос со временем растёт
for d in (tr, te): d['day_n'] = (d['t'] - df['t'].min()).dt.days
F2 = FEATS + ['day_n']
m = lgb.train(P, lgb.Dataset(tr[F2], tr['cnt']), num_boost_round=600)
te['pred'] = m.predict(te[F2])

# Три способа измерить качество:
#   MAE  — средняя ошибка в штуках; WAPE — ошибка в процентах от общего спроса; R² — доля объяснённых колебаний (1 = идеально)
def mae(a, b): return float(np.mean(np.abs(a - b)))
def wape(a, b): return float(np.sum(np.abs(a - b)) / np.sum(a))
def r2(a, b): return float(1 - np.sum((a - b) ** 2) / np.sum((a - a.mean()) ** 2))

# Ошибка на окне 3 часа (как менеджер планирует перевозку)
def win3(col):
    x = te.set_index('t')[[col, 'cnt']].resample('3h').sum()
    return x
w = {c: win3(c) for c in ['pred', 'base_adj']}
res = {
  'dataset': 'Capital Bikeshare (Washington DC), UCI Bike Sharing, 2011–2012, 17 379 часов',
  'train_rows': int(len(tr)), 'test_rows': int(len(te)), 'test_period': '2012-10-01 … 2012-12-31',
  'hour': {'mae_base': mae(te.cnt, te.base_adj), 'mae_model': mae(te.cnt, te.pred),
           'wape_base': wape(te.cnt, te.base_adj), 'wape_model': wape(te.cnt, te.pred),
           'r2_base': r2(te.cnt, te.base_adj), 'r2_model': r2(te.cnt, te.pred)},
  'win3h': {'mae_base': mae(w['base_adj'].cnt, w['base_adj'].base_adj), 'mae_model': mae(w['pred'].cnt, w['pred'].pred)},
}
res['hour']['improvement_pct'] = round(100 * (1 - res['hour']['mae_model'] / res['hour']['mae_base']), 1)
imp = sorted(zip(F2, m.feature_importance('gain')), key=lambda x: -x[1]); tot = sum(v for _, v in imp)
res['importance'] = [{'f': k, 'pct': round(100 * v / tot, 1)} for k, v in imp]
json.dump(res, open(os.path.join(HERE, 'real_validation.json'), 'w'), ensure_ascii=False, indent=1)
open(os.path.join(HERE, '..', 'frontend', 'js', 'data', 'real_validation.js'), 'w').write('window.REAL_VALIDATION=' + json.dumps(res, ensure_ascii=False) + ';\n')

print('Реальные данные, экзамен: окт–дек 2012 (%d часов)' % len(te))
print('MAE/час   база %.1f → модель %.1f  (лучше на %.1f%%)' % (res['hour']['mae_base'], res['hour']['mae_model'], res['hour']['improvement_pct']))
print('WAPE      база %.1f%% → модель %.1f%%' % (100*res['hour']['wape_base'], 100*res['hour']['wape_model']))
print('R²        база %.2f → модель %.2f' % (res['hour']['r2_base'], res['hour']['r2_model']))
print('MAE/3ч    база %.1f → модель %.1f' % (res['win3h']['mae_base'], res['win3h']['mae_model']))
print('Важность:', ', '.join('%s %.0f%%' % (x['f'], x['pct']) for x in res['importance'][:6]))

# Дальше — только картинка для защиты: одна неделя «экзамена», факт против модели и базы «экзамена», светлая тема
wk = te[(te.t >= '2012-11-12') & (te.t < '2012-11-19')]
fig, ax = plt.subplots(figsize=(10, 3.8), dpi=140); fig.patch.set_facecolor('white')
ax.plot(wk.t, wk.cnt, color='#1f2937', lw=1.6, label='Факт')
ax.plot(wk.t, wk.pred, color='#16a34a', lw=1.6, label='Модель (LightGBM)')
ax.plot(wk.t, wk.base_adj, color='#f59e0b', lw=1.2, ls='--', label='База (среднее по часу)')
ax.set_title('Реальный прокат (Capital Bikeshare), неделя, которую модель не видела при обучении', fontsize=10)
ax.set_ylabel('Прокатов в час'); ax.grid(alpha=.25); ax.legend(frameon=False, fontsize=8)
for s in ('top', 'right'): ax.spines[s].set_visible(False)
fig.tight_layout(); fig.savefig(os.path.join(HERE, '..', 'docs', 'screenshots', 'ml_real_week.png'))
