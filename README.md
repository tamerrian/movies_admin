# Movies Admin — Django

Административная панель для управления библиотекой фильмов.

## Требования

- Python 3.10+
- PostgreSQL 14+
- PyCharm (Professional или Community)

---

## Быстрый старт

### 1. Создать базу данных PostgreSQL

Откройте pgAdmin или psql и выполните:

```sql
CREATE DATABASE movies_admin;
```

### 2. Настроить подключение к БД

Откройте файл `movies_admin/settings.py` и измените параметры под вашу БД:

```python
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'movies_admin',
        'USER': 'postgres',       # ← ваш пользователь
        'PASSWORD': 'postgres',   # ← ваш пароль
        'HOST': 'localhost',
        'PORT': '5432',
    }
}
```

### 3. Настроить виртуальное окружение в PyCharm

1. `File → Settings → Project → Python Interpreter`
2. Нажать шестерёнку → `Add Interpreter → Add Local Interpreter`
3. Выбрать `Virtualenv Environment` → `OK`
4. Открыть терминал в PyCharm и выполнить:

```bash
pip install -r requirements.txt
```

### 4. Применить миграции

```bash
python manage.py migrate
```

### 5. Создать администратора

```bash
python create_admin.py
```

Это создаст пользователя:
- **Логин:** `admin`
- **Пароль:** `admin123`

### 6. Запустить сервер

```bash
python manage.py runserver
```

Или в PyCharm создайте Run Configuration:
- `Run → Edit Configurations → + → Python`
- Script: `manage.py`
- Parameters: `runserver`
- Working directory: папка проекта

Откройте в браузере: **http://127.0.0.1:8000**

---

## Структура проекта

```
movies-admin/
├── manage.py
├── create_admin.py          # Создание admin-пользователя
├── requirements.txt
└── movies_admin/
    ├── settings.py
    ├── urls.py
    ├── wsgi.py
    ├── api/
    │   ├── models.py        # Модели: User, Genre, Movie
    │   ├── views.py         # API-эндпоинты
    │   └── migrations/
    ├── templates/
    │   └── index.html       # SPA-шаблон
    ├── static/
    │   ├── css/style.css
    │   └── js/app.js
    └── media/
        ├── posters/         # Загруженные постеры
        └── trailers/        # Загруженные трейлеры
```

---

## API

| Метод | URL | Описание |
|-------|-----|----------|
| POST | `/api/auth/login/` | Вход |
| POST | `/api/auth/logout/` | Выход |
| GET | `/api/auth/me/` | Проверка сессии |
| GET/POST | `/api/genres/` | Список / создание жанров |
| GET/PUT/DELETE | `/api/genres/<id>/` | Детали / редактирование / удаление |
| GET/POST | `/api/movies/` | Список / создание фильмов |
| GET/PUT/DELETE | `/api/movies/<id>/` | Детали / редактирование / удаление |

### Фильтры для GET /api/movies/

- `?search=название` — поиск по названию
- `?genre_id=1` — фильтр по жанру
- `?year_from=2000&year_to=2024` — фильтр по годам

---

## Функционал

- ✅ Авторизация по сессиям (логин/логаут)
- ✅ Защита всех эндпоинтов от неавторизованного доступа
- ✅ CRUD жанров с запретом удаления при наличии фильмов
- ✅ CRUD фильмов с загрузкой постера и трейлера
- ✅ Поиск и фильтрация фильмов
- ✅ Просмотр трейлера через `<video>` прямо в интерфейсе
- ✅ SPA (без перезагрузок страниц)
- ✅ Валидация форм
- ✅ Удаление медиафайлов с сервера при удалении фильма
- ✅ Без Bootstrap/Tailwind — весь CSS написан вручную
