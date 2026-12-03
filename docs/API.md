# Проект REST API (целевая версия)

Базовый адрес: `/api/v1`. Формат — JSON. Авторизация — `Authorization: Bearer <JWT>` после входа по SMS-коду.

## Аутентификация

| Метод | Путь | Описание |
|---|---|---|
| POST | `/auth/sms` | отправить код на номер `{phone}` |
| POST | `/auth/verify` | `{phone, code}` → `{token}` |

## Каталог и станции

| Метод | Путь | Описание |
|---|---|---|
| GET | `/stations` | список станций с количеством свободных велосипедов |
| GET | `/stations/{id}` | станция, модели и остатки по размерам |
| GET | `/stations/{id}/availability?model=&size=` | свободные единицы |
| GET | `/models?type=` | каталог моделей и тарифы |
| GET | `/accessories` | экипировка |

## Цены и брони

| Метод | Путь | Описание |
|---|---|---|
| POST | `/pricing/quote` | `{model_id, tariff, accessories[], insurance, promo}` → разбивка суммы и залог |
| POST | `/bookings` | создать бронь (резервирует единицу парка на 15 минут до оплаты) |
| GET | `/bookings/my` | брони пользователя |
| POST | `/bookings/{id}/cancel` | отмена и возврат |

## Оплата

| Метод | Путь | Описание |
|---|---|---|
| POST | `/payments` | `{booking_id, method}` → ссылка или QR провайдера |
| POST | `/payments/webhook` | уведомление провайдера (подпись проверяется) |

## Поездки

| Метод | Путь | Описание |
|---|---|---|
| POST | `/rides/{booking_id}/photos` | фото-осмотр (4 фото) |
| POST | `/rides/{booking_id}/unlock` | `{qr}` → открыть замок, старт поездки |
| POST | `/rides/{id}/extend` | продлить на час |
| POST | `/rides/{id}/finish` | `{station_id, photos[]}` → итог, доплата, снятие холда, бонусы |

## AI-агент

| Метод | Путь | Описание |
|---|---|---|
| POST | `/agent/messages` | `{conversation_id, text}` → ответ, карточка рекомендации, журнал вызовов инструментов |

## Панель сотрудника

| Метод | Путь | Описание |
|---|---|---|
| GET | `/admin/dashboard` | KPI: выручка, загрузка, статусы парка |
| GET | `/admin/bookings?date=` | брони и аренды |
| POST | `/admin/bookings/{id}/issue` | выдать велосипед |
| POST | `/admin/bookings/{id}/accept` | принять велосипед |
| GET | `/admin/rebalance` | предложения по перевозке велосипедов |
| POST | `/admin/tasks` | задача курьеру `{from, to, bikes[]}` |
| PATCH | `/admin/bikes/{id}` | статус: ТО / в строй |

## Пример: расчёт цены

```http
POST /api/v1/pricing/quote
{
  "model_id": "m5",
  "tariff": "3h",
  "accessories": ["helmet", "water", "pads", "light"],
  "insurance": true,
  "promo": "IITU"
}
```

```json
{
  "rent": 13500,
  "accessories": 2000,
  "insurance": 490,
  "discount": 2025,
  "total": 13965,
  "deposit_hold": 40000,
  "currency": "KZT"
}
```
