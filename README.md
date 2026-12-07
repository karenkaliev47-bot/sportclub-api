# SportClub API — REST API для системы управления спортивным клубом

Курсовая работа по ПМ4 «Разработка браузерных приложений», специальность 06130100 «Программное обеспечение (по видам)».

**Стек:** JavaScript (ES Modules), Node.js, Express.js 4, Prisma ORM 6, PostgreSQL, JWT, bcryptjs, zod, Git/GitHub.

Клуб ведёт каталог тренеров и групповых занятий, выдаёт абонементы (безлимитный `monthly` или пакет посещений `pack`), а пользователи записываются на занятия. Запись возможна только по действующему абонементу, с учётом свободных мест.

## Содержание
1. [ER-диаграмма](#er-диаграмма)
2. [Структура проекта](#структура-проекта)
3. [Установка и запуск](#установка-и-запуск)
4. [Тестовые учётные записи](#тестовые-учётные-записи)
5. [Как получить JWT и проверить права](#как-получить-jwt-и-проверить-права)
6. [Матрица прав](#матрица-прав)
7. [Формат ответов и ошибок](#формат-ответов-и-ошибок)
8. [Документация endpoint'ов](#документация-endpointов)
9. [Бизнес-правила](#бизнес-правила)
10. [Сценарий проверки CRUD и прав](#сценарий-проверки-crud-и-прав)

## ER-диаграмма

![ER-диаграмма](docs/er-diagram.png)

Та же диаграмма в Mermaid (GitHub рисует её автоматически):

```mermaid
erDiagram
  users ||--o{ memberships : "имеет"
  users ||--o{ visits : "записывается"
  trainers ||--o{ classes : "ведёт"
  classes ||--o{ visits : "собирает записи"
  memberships ||--o{ visits : "оплачивает"

  users {
    int id PK
    string email UK
    string name
    string passwordHash
    enum role "user | admin"
    datetime createdAt
  }
  trainers {
    int id PK
    string fullName
    string specialization
    string phone
    datetime createdAt
  }
  classes {
    int id PK
    int trainerId FK
    string title
    string description
    datetime startsAt
    int durationMin
    int capacity
    datetime createdAt
  }
  memberships {
    int id PK
    int userId FK
    enum type "monthly | pack"
    datetime startDate
    datetime endDate
    int visitsLeft
    enum status "active | expired | frozen"
    datetime createdAt
  }
  visits {
    int id PK
    int userId FK
    int classId FK
    int membershipId FK
    datetime bookedAt
  }
```

В `schema.prisma` занятие называется `GymClass` (слово `Class` зарезервировано в JavaScript), таблица в БД — `classes`, маршруты API — `/api/classes`.

## Структура проекта

```
sportclub-api/
├── prisma/
│   ├── schema.prisma        # структура БД
│   └── seed.js              # тестовые данные
├── src/
│   ├── config/              # env.js, prisma.js
│   ├── routes/              # маршруты
│   ├── controllers/         # тонкие обработчики HTTP
│   ├── services/            # бизнес-логика и запросы Prisma
│   ├── middleware/          # requireAuth, requireRole, validate, errorHandler
│   ├── validators/          # схемы zod
│   ├── utils/               # AppError, asyncHandler
│   ├── app.js
│   └── server.js
├── docs/er-diagram.png
├── api.http                 # готовые запросы (VS Code REST Client)
├── .env.example
├── .gitignore
└── README.md
```

## Установка и запуск

### 1. Установите Node.js и PostgreSQL
- Node.js 18+ (LTS): https://nodejs.org. Проверка: `node -v`.
- PostgreSQL 14+: https://www.postgresql.org/download/. При установке запомните пароль пользователя `postgres`. Проверка: `psql --version`.

### 2. Клонируйте репозиторий и установите зависимости
```bash
git clone <URL_вашего_репозитория>
cd sportclub-api
npm install
```

### 3. Создайте базу данных
Через psql:
```bash
psql -U postgres -c "CREATE DATABASE sportclub;"
```
или в pgAdmin: ПКМ на Databases → Create → Database → имя `sportclub`.

### 4. Настройте `.env`
```bash
cp .env.example .env        # Windows (cmd): copy .env.example .env
```
Откройте `.env` и укажите свой пароль PostgreSQL в `DATABASE_URL`, а также свой `JWT_SECRET` (длинная случайная строка):
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Файл `.env` в Git не попадает (см. `.gitignore`).

### 5. Примените миграции и заполните БД
```bash
npx prisma migrate dev --name init   # создаёт таблицы (и папку prisma/migrations — закоммитьте её)
npx prisma db seed                   # тестовые данные
```
Полный сброс БД и повторное заполнение: `npm run db:reset`.
Просмотр данных в браузере: `npm run db:studio`.

### 6. Запустите API
```bash
npm run dev      # с автоперезапуском (nodemon)
# или
npm start
```
Проверка: http://localhost:3000/api/health → `{"status":"ok", ...}`.

## Тестовые учётные записи

| Роль | Email | Пароль | Особенности |
|---|---|---|---|
| admin | admin@sportclub.kz | Admin123! | полный доступ |
| user | anna@sportclub.kz | User12345 | безлимитный абонемент, уже записана на 2 занятия |
| user | boris@sportclub.kz | User12345 | пакет на 10 посещений (осталось 9) |
| user | dana@sportclub.kz | User12345 | абонемент истёк: запись вернёт 403 |

## Как получить JWT и проверить права

1. Войдите:
   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@sportclub.kz","password":"Admin123!"}'
   ```
   В ответе поле `token`.
2. Передавайте токен в заголовке: `Authorization: Bearer <token>`.
3. Проверка прав:
   - без токена `GET /api/visits` → **401**;
   - токен user + `POST /api/classes` → **403**;
   - токен admin + `POST /api/classes` → **201**.

Токен действует `JWT_EXPIRES_IN` (по умолчанию 1 час). В payload: `id` и `role`.

## Матрица прав

| Действие | guest | user | admin |
|---|:--:|:--:|:--:|
| Регистрация, вход | ✅ | ✅ | ✅ |
| Просмотр занятий и тренеров | ✅ | ✅ | ✅ |
| Создание, изменение, удаление занятий и тренеров | ❌ | ❌ | ✅ |
| Свои абонементы и записи | ❌ | ✅ | ✅ |
| Чужие абонементы и записи | ❌ | ❌ | ✅ |
| Запись на занятие (только себя) | ❌ | ✅ | ✅ |
| Отмена записи | ❌ | своей, до начала | любой |
| Выдача, изменение, удаление абонементов | ❌ | ❌ | ✅ |
| Список пользователей, смена ролей | ❌ | ❌ | ✅ |

Владелец ресурса всегда определяется по JWT (`req.user.id`). `userId` из тела запроса для записи на занятие не принимается. Роль `admin` выдаётся только через `PATCH /api/users/:id/role` (или seed), при регистрации поле `role` игнорируется.

## Формат ответов и ошибок

Все запросы и ответы — JSON (`Content-Type: application/json`).

Списки возвращаются с пагинацией: `{ "data": [...], "meta": { "page": 1, "limit": 10, "total": 7 } }` (параметры `?page=1&limit=10`, максимум `limit` = 100).

Ошибка: `{ "error": "Сообщение", "details": [ { "field": "...", "message": "..." } ] }` (`details` только для 400).

| Код | Когда |
|---|---|
| 200 | успешное чтение, изменение, удаление |
| 201 | ресурс создан |
| 400 | ошибка валидации, некорректный JSON |
| 401 | нет, просрочен или недействителен токен; неверный логин/пароль |
| 403 | токен верный, но прав недостаточно (в т.ч. нет действующего абонемента) |
| 404 | ресурс или маршрут не найден |
| 409 | конфликт: дубликат, нет мест, тренер с занятиями, занятие уже началось |
| 500 | внутренняя ошибка (без раскрытия стека) |

## Документация endpoint'ов

Во всех защищённых запросах заголовок `Authorization: Bearer <token>`. Для запросов с телом — `Content-Type: application/json`.

### Auth

#### POST /api/auth/register
**Назначение:** регистрация нового пользователя (всегда с ролью `user`).
**Доступ:** guest. **Параметры:** нет.
**Request Body:**
```json
{ "email": "new@sportclub.kz", "name": "Новый Клиент", "password": "StrongPass1" }
```
Пароль 8–72 символа. Лишние поля (в т.ч. `role`) отбрасываются.
**Response 201:**
```json
{ "id": 5, "email": "new@sportclub.kz", "name": "Новый Клиент", "role": "user", "createdAt": "2026-12-07T10:00:00.000Z" }
```
**Ошибки:** 400 (невалидные данные), 409 (email уже занят).

#### POST /api/auth/login
**Назначение:** вход, получение JWT.
**Доступ:** guest.
**Request Body:**
```json
{ "email": "admin@sportclub.kz", "password": "Admin123!" }
```
**Response 200:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": 1, "email": "admin@sportclub.kz", "name": "Администратор", "role": "admin", "createdAt": "..." }
}
```
**Ошибки:** 400, 401 («Неверный email или пароль»), 429 (слишком много попыток).

#### GET /api/auth/me
**Назначение:** профиль текущего пользователя. **Доступ:** user, admin. **Заголовки:** Authorization.
**Response 200:** объект пользователя (как в register).
**Ошибки:** 401.

### Classes (занятия): основной CRUD

#### GET /api/classes
**Назначение:** список занятий вместе с тренером (Prisma `include`), числом записанных и свободными местами.
**Доступ:** guest, user, admin.
**Query-параметры (необязательные):** `trainerId`, `from`, `to` (даты ISO), `search` (по названию), `page`, `limit`.
**Response 200:**
```json
{
  "data": [
    {
      "id": 1, "title": "Утренняя йога", "description": "Мягкая практика для начинающих",
      "startsAt": "2026-12-08T08:00:00.000Z", "durationMin": 60, "capacity": 15, "trainerId": 1,
      "createdAt": "...",
      "trainer": { "id": 1, "fullName": "Айгерим Касымова", "specialization": "Йога и пилатес", "phone": "+77011234567", "createdAt": "..." },
      "bookedCount": 1, "spotsLeft": 14
    }
  ],
  "meta": { "page": 1, "limit": 10, "total": 7 }
}
```
**Ошибки:** 400 (невалидные query).

#### GET /api/classes/:id
**Назначение:** одно занятие с тренером. **Доступ:** guest, user, admin. **Параметры:** `id` (число).
**Response 200:** объект занятия (как элемент `data` выше). **Ошибки:** 400, 404.

#### POST /api/classes
**Назначение:** создать занятие. **Доступ:** admin. **Заголовки:** Authorization, Content-Type.
**Request Body:**
```json
{
  "title": "Йога для начинающих", "description": "Мягкая практика",
  "startsAt": "2026-12-20T10:00:00Z", "durationMin": 60, "capacity": 15, "trainerId": 1
}
```
`title` 2–150 символов, `durationMin` 5–480, `capacity` 1–500, `startsAt` — дата ISO.
**Response 201:** созданное занятие с `trainer`, `bookedCount: 0`, `spotsLeft`.
**Ошибки:** 400, 401, 403, 404 (тренер не найден).

#### PATCH /api/classes/:id
**Назначение:** частичное изменение занятия. **Доступ:** admin.
**Request Body:** любые поля из POST, минимум одно: `{ "capacity": 20 }`.
**Response 200:** обновлённое занятие.
**Ошибки:** 400, 401, 403, 404, 409 (вместимость меньше числа записавшихся).

#### DELETE /api/classes/:id
**Назначение:** удалить занятие (записи на него удаляются каскадно). **Доступ:** admin.
**Response 200:** `{ "message": "Занятие удалено" }`. **Ошибки:** 400, 401, 403, 404.

### Trainers (тренеры)

#### GET /api/trainers
**Назначение:** список тренеров с числом занятий. **Доступ:** guest, user, admin.
**Query:** `search` (ФИО или специализация), `page`, `limit`.
**Response 200:**
```json
{ "data": [ { "id": 1, "fullName": "Айгерим Касымова", "specialization": "Йога и пилатес", "phone": "+77011234567", "createdAt": "...", "_count": { "classes": 3 } } ],
  "meta": { "page": 1, "limit": 10, "total": 3 } }
```

#### GET /api/trainers/:id
**Назначение:** один тренер. **Доступ:** guest, user, admin. **Ошибки:** 400, 404.

#### GET /api/trainers/:id/classes
**Назначение:** связанное чтение: тренер и все его занятия. **Доступ:** guest, user, admin.
**Response 200:**
```json
{ "id": 1, "fullName": "Айгерим Касымова", "specialization": "Йога и пилатес", "phone": "+77011234567", "createdAt": "...",
  "classes": [ { "id": 1, "title": "Утренняя йога", "startsAt": "...", "capacity": 15, "bookedCount": 1, "spotsLeft": 14 } ] }
```
**Ошибки:** 400, 404.

#### POST /api/trainers
**Доступ:** admin. **Request Body:**
```json
{ "fullName": "Мария Иванова", "specialization": "Групповые программы", "phone": "+77051234567" }
```
**Response 201:** созданный тренер. **Ошибки:** 400, 401, 403.

#### PATCH /api/trainers/:id
**Доступ:** admin. **Request Body:** любые поля из POST, минимум одно. **Response 200:** тренер. **Ошибки:** 400, 401, 403, 404.

#### DELETE /api/trainers/:id
**Доступ:** admin. **Response 200:** `{ "message": "Тренер удалён" }`.
**Ошибки:** 401, 403, 404, 409 (у тренера есть занятия).

### Memberships (абонементы)

#### GET /api/memberships
**Назначение:** список абонементов. user видит только свои, admin видит все.
**Доступ:** user, admin. **Query:** `status` (`active|expired|frozen`), `userId` (только admin), `page`, `limit`.
**Response 200:**
```json
{ "data": [ { "id": 1, "userId": 2, "type": "monthly", "startDate": "...", "endDate": "...", "visitsLeft": null,
              "status": "active", "createdAt": "...", "user": { "id": 2, "name": "Анна Серикова", "email": "anna@sportclub.kz" } } ],
  "meta": { "page": 1, "limit": 10, "total": 1 } }
```
**Ошибки:** 400, 401.

#### GET /api/memberships/:id
**Доступ:** владелец или admin. **Ошибки:** 401, 403 (чужой абонемент), 404.

#### POST /api/memberships
**Назначение:** выдать абонемент пользователю. **Доступ:** admin.
**Request Body:**
```json
{ "userId": 3, "type": "pack", "startDate": "2026-12-07", "endDate": "2027-03-07", "visitsLeft": 10 }
```
Для `pack` поле `visitsLeft` обязательно, для `monthly` недопустимо.
**Response 201:** созданный абонемент. **Ошибки:** 400, 401, 403, 404 (пользователь не найден).

#### PATCH /api/memberships/:id
**Доступ:** admin. **Request Body:** `endDate`, `visitsLeft`, `status` (минимум одно), например `{ "status": "frozen" }`.
**Response 200:** абонемент. **Ошибки:** 400, 401, 403, 404.

#### DELETE /api/memberships/:id
**Доступ:** admin. **Response 200:** `{ "message": "Абонемент удалён" }`. **Ошибки:** 401, 403, 404.

### Visits (записи на занятия)

#### GET /api/visits
**Назначение:** список записей. user видит только свои, admin все. **Доступ:** user, admin.
**Query:** `classId`, `userId` (только admin), `page`, `limit`.
**Response 200:**
```json
{ "data": [ { "id": 1, "userId": 2, "classId": 1, "membershipId": 1, "bookedAt": "...",
              "user": { "id": 2, "name": "Анна Серикова", "email": "anna@sportclub.kz" },
              "gymClass": { "id": 1, "title": "Утренняя йога", "startsAt": "...", "durationMin": 60,
                            "trainer": { "id": 1, "fullName": "Айгерим Касымова" } } } ],
  "meta": { "page": 1, "limit": 10, "total": 1 } }
```
**Ошибки:** 400, 401.

#### GET /api/visits/:id
**Доступ:** владелец или admin. **Ошибки:** 401, 403, 404.

#### POST /api/visits
**Назначение:** записаться на занятие. Владелец записи = пользователь из токена. **Доступ:** user, admin.
**Request Body:**
```json
{ "classId": 2 }
```
**Response 201:** созданная запись (формат как в списке).
**Ошибки:** 400, 401, 403 (нет действующего абонемента), 404 (занятие не найдено), 409 (уже записан / нет мест / занятие началось).

#### DELETE /api/visits/:id
**Назначение:** отменить запись; для пакета посещение возвращается. **Доступ:** владелец (до начала занятия) или admin.
**Response 200:** `{ "message": "Запись отменена" }`. **Ошибки:** 401, 403 (чужая запись), 404, 409 (занятие уже началось).

### Users (администрирование)

#### GET /api/users
**Доступ:** admin. **Query:** `page`, `limit`. **Response 200:** список пользователей без `passwordHash`. **Ошибки:** 401, 403.

#### GET /api/users/:id
**Доступ:** admin. **Response 200:** пользователь с абонементами и числом записей. **Ошибки:** 401, 403, 404.

#### PATCH /api/users/:id/role
**Назначение:** назначить роль. **Доступ:** admin. **Request Body:** `{ "role": "admin" }`.
**Response 200:** пользователь. **Ошибки:** 400, 401, 403, 404, 409 (нельзя менять свою роль).

## Бизнес-правила

Запись на занятие (`POST /api/visits`) выполняется в одной транзакции (изоляция Serializable) и проверяет по порядку:
1. занятие существует (404);
2. занятие ещё не началось (409);
3. есть свободные места (409);
4. пользователь ещё не записан (409);
5. есть активный абонемент, покрывающий дату занятия, а для `pack` ещё остались посещения (403).

Для `pack` при записи `visitsLeft` уменьшается на 1 (при 0 абонемент получает статус `expired`), при отмене записи возвращается.

## Сценарий проверки CRUD и прав

Готовые запросы лежат в `api.http` (расширение «REST Client» для VS Code) — их можно скопировать и в Postman. Порядок для демонстрации:

1. `GET /api/classes` без токена → 200, список с тренером (связанный запрос).
2. `GET /api/trainers/1/classes` → 200 (связанное чтение).
3. `POST /api/auth/register` → 201; повтор того же email → 409; короткий пароль → 400.
4. `POST /api/auth/login` (anna) → 200, токен.
5. `GET /api/visits` без токена → **401**.
6. `POST /api/classes` с токеном anna → **403**.
7. Логин admin → `POST /api/classes` → 201 → `PATCH` → 200 → `DELETE` → 200 → `GET` удалённого → 404.
8. anna: `POST /api/visits {"classId": 2}` → 201; повтор → 409; dana → 403 (абонемент истёк).
9. anna: `GET /api/visits` — только свои; admin — все.
10. anna: `GET /api/users` → 403; admin → 200.
