# Архитектура

## 1. Архитектура MVP (этот репозиторий)

Одностраничное веб-приложение без сборки. Скрипты подключаются по порядку в `index.html` и делят общее глобальное пространство имён.

```
index.html
   │
   ├── data/      демо-данные и состояние  ─────────────┐
   ├── services/  бизнес-логика                         │  читают и меняют
   │     ├── pricing.js         тарифы, цены, слоты     │  объект состояния S
   │     ├── ai-agent.js        агент подбора           │
   │     └── booking-payment.js оплата, бронь, поездка  │
   ├── ui/        рендер экранов (строки HTML)  ◄───────┘
   ├── admin/     панель сотрудника
   └── app.js     делегирование событий (data-a="действие:значение")
```

**Принципы:**

- Однонаправленный поток: событие → изменение состояния `S` → полный перерендер `renderMain()`.
- Все кнопки размечены атрибутом `data-a="action:value"`, один обработчик `click` на документе разбирает действие.
- Адаптивность через **container queries**: на ширине от 900 px включается ноутбучная раскладка, ниже — мобильная. Те же экраны рендерятся в раскадровке для Figma на ширине 392 px.
- Пользовательский ввод экранируется (`esc()`) перед вставкой в HTML.

## 2. Целевая архитектура

```
┌────────────────────┐   ┌────────────────────┐
│ Мобильное приложение│   │ Панель сотрудника  │
│ PWA (JS, ES-модули) │   │ Web, тот же код    │
└─────────┬──────────┘   └─────────┬──────────┘
          │ HTTPS, JWT              │
          ▼                         ▼
┌─────────────────────────────────────────────┐
│ API-сервер (FastAPI)                        │
│  ├── Auth (SMS-код)                          │
│  ├── Каталог и станции                       │
│  ├── Бронирование (блокировка единицы парка) │
│  ├── Поездки (старт по QR, таймер, возврат)  │
│  ├── Платежи ───────► Kaspi Pay / эквайринг  │
│  │                    вебхуки, ОФД           │
│  ├── AI-агент ──────► LLM (function calling) │
│  │                    инструменты = API выше │
│  └── Аналитика: прогноз спроса, ребалансировка│
└──────────────┬──────────────────────────────┘
               ▼
        PostgreSQL · Redis (брони, сессии) · S3 (фото-осмотр)
```

## 3. Модель данных (основные сущности)

| Сущность | Поля |
|---|---|
| `Station` | id, name, address, lat, lng, elevation_m, open_hours |
| `BikeModel` | id, name, type (city/mtb/ebike/kids/road), price_hour, price_4h, price_day, deposit |
| `Bike` (единица парка) | id, model_id, size, station_id, status (free/booked/rent/service), km_since_service, lock_qr |
| `Accessory` | id, name, price |
| `Booking` | id, user_id, bike_id, station_id, start_at, tariff, accessories[], insurance, promo, total, status |
| `Payment` | id, booking_id, method (kaspi/card/apple), amount, hold_amount, status (hold/captured/released/refunded), provider_ref |
| `Ride` | id, booking_id, started_at, ended_at, return_station_id, km, overtime_amount, photos_before[], photos_after[] |
| `User` | id, phone, name, bonus_balance |

## 4. Статусы

**Единица парка:** `free → booked → rent → free`, отдельно `service` (ТО).

**Бронь:** `booked → active → done`, или `booked → cancel`.

**Платёж:** `created → hold (залог) + captured (аренда) → released (залог) | captured (ремонт по фото) → refunded (отмена)`.

## 5. Почему так в MVP

- Без сборки и фреймворков — открывается двойным кликом на любой машине, комиссии не нужно ничего устанавливать.
- Логика разделена по слоям так же, как в целевой системе: при переходе на бэкенд `services/*` заменяются вызовами API, а `ui/*` переносится в мобильное приложение.
