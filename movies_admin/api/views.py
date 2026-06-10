import json
import os
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.shortcuts import render
from django.conf import settings
from .models import User, Genre, Movie


# ─── Helpers ────────────────────────────────────────────────────────────────

def json_response(data, status=200):
    return JsonResponse(data, status=status, safe=isinstance(data, dict))


def require_auth(func):
    def wrapper(request, *args, **kwargs):
        if not request.session.get('user_id'):
            return json_response({'error': 'Unauthorized'}, 401)
        return func(request, *args, **kwargs)
    wrapper.__name__ = func.__name__
    return wrapper


def delete_file(path_str):
    """Delete a media file from disk."""
    if path_str:
        full = os.path.join(settings.MEDIA_ROOT, path_str.lstrip('/media/').lstrip('media/'))
        if os.path.exists(full):
            os.remove(full)


def save_upload(file, subfolder):
    """Save an uploaded file and return relative path."""
    import uuid
    ext = os.path.splitext(file.name)[1]
    filename = f"{uuid.uuid4().hex}{ext}"
    rel_path = f"media/{subfolder}/{filename}"
    full_path = os.path.join(settings.BASE_DIR, 'movies_admin', rel_path)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, 'wb') as f:
        for chunk in file.chunks():
            f.write(chunk)
    return f"/{rel_path}"


# ─── Frontend ────────────────────────────────────────────────────────────────

def index(request):
    return render(request, 'index.html')


# ─── Auth ────────────────────────────────────────────────────────────────────

@csrf_exempt
@require_http_methods(['POST'])
def login_view(request):
    try:
        data = json.loads(request.body)
    except Exception:
        return json_response({'error': 'Invalid JSON'}, 400)

    username = data.get('username', '').strip()
    password = data.get('password', '')

    if not username or not password:
        return json_response({'error': 'Введите логин и пароль'}, 400)

    try:
        user = User.objects.get(username=username)
    except User.DoesNotExist:
        return json_response({'error': 'Неверный логин или пароль'}, 401)

    if not user.check_password(password):
        return json_response({'error': 'Неверный логин или пароль'}, 401)

    request.session['user_id'] = user.id
    request.session['username'] = user.username
    return json_response({'message': 'OK', 'username': user.username})


@csrf_exempt
@require_http_methods(['POST'])
def logout_view(request):
    request.session.flush()
    return json_response({'message': 'Logged out'})


@require_http_methods(['GET'])
def me_view(request):
    user_id = request.session.get('user_id')
    if not user_id:
        return json_response({'authenticated': False}, 401)
    return json_response({'authenticated': True, 'username': request.session.get('username')})


# ─── Genres ──────────────────────────────────────────────────────────────────

@csrf_exempt
@require_auth
def genres_list(request):
    if request.method == 'GET':
        genres = list(Genre.objects.values('id', 'name', 'description'))
        return json_response(genres, 200)

    if request.method == 'POST':
        try:
            data = json.loads(request.body)
        except Exception:
            return json_response({'error': 'Invalid JSON'}, 400)

        name = data.get('name', '').strip()
        description = data.get('description', '').strip()

        if not name:
            return json_response({'error': 'Название обязательно'}, 400)
        if Genre.objects.filter(name=name).exists():
            return json_response({'error': 'Жанр с таким названием уже существует'}, 400)

        genre = Genre.objects.create(name=name, description=description)
        return json_response({'id': genre.id, 'name': genre.name, 'description': genre.description}, 201)

    return json_response({'error': 'Method not allowed'}, 405)


@csrf_exempt
@require_auth
def genre_detail(request, pk):
    try:
        genre = Genre.objects.get(pk=pk)
    except Genre.DoesNotExist:
        return json_response({'error': 'Жанр не найден'}, 404)

    if request.method == 'GET':
        return json_response({'id': genre.id, 'name': genre.name, 'description': genre.description})

    if request.method == 'PUT':
        try:
            data = json.loads(request.body)
        except Exception:
            return json_response({'error': 'Invalid JSON'}, 400)

        name = data.get('name', '').strip()
        description = data.get('description', '').strip()

        if not name:
            return json_response({'error': 'Название обязательно'}, 400)
        if Genre.objects.filter(name=name).exclude(pk=pk).exists():
            return json_response({'error': 'Жанр с таким названием уже существует'}, 400)

        genre.name = name
        genre.description = description
        genre.save()
        return json_response({'id': genre.id, 'name': genre.name, 'description': genre.description})

    if request.method == 'DELETE':
        if Movie.objects.filter(genre=genre).exists():
            return json_response({'error': 'Нельзя удалить жанр: к нему привязаны фильмы'}, 400)
        genre.delete()
        return json_response({'message': 'Жанр удалён'})

    return json_response({'error': 'Method not allowed'}, 405)


# ─── Movies ──────────────────────────────────────────────────────────────────

def movie_to_dict(m):
    return {
        'id': m.id,
        'title': m.title,
        'description': m.description,
        'release_year': m.release_year,
        'genre_id': m.genre_id,
        'genre_name': m.genre.name if m.genre else None,
        'poster_path': m.poster_path,
        'trailer_path': m.trailer_path,
    }


@csrf_exempt
@require_auth
def movies_list(request):
    if request.method == 'GET':
        qs = Movie.objects.select_related('genre').all()

        search = request.GET.get('search', '').strip()
        genre_id = request.GET.get('genre_id', '').strip()
        year_from = request.GET.get('year_from', '').strip()
        year_to = request.GET.get('year_to', '').strip()

        if search:
            qs = qs.filter(title__icontains=search)
        if genre_id:
            qs = qs.filter(genre_id=genre_id)
        if year_from:
            qs = qs.filter(release_year__gte=int(year_from))
        if year_to:
            qs = qs.filter(release_year__lte=int(year_to))

        return json_response([movie_to_dict(m) for m in qs])

    if request.method == 'POST':
        title = request.POST.get('title', '').strip()
        description = request.POST.get('description', '').strip()
        release_year = request.POST.get('release_year', '').strip()
        genre_id = request.POST.get('genre_id', '').strip()

        if not title:
            return json_response({'error': 'Название обязательно'}, 400)
        if not release_year or not release_year.isdigit():
            return json_response({'error': 'Укажите корректный год выпуска'}, 400)

        year = int(release_year)
        if year < 1888 or year > 2100:
            return json_response({'error': 'Год выпуска должен быть от 1888 до 2100'}, 400)

        genre = None
        if genre_id:
            try:
                genre = Genre.objects.get(pk=genre_id)
            except Genre.DoesNotExist:
                return json_response({'error': 'Жанр не найден'}, 400)

        poster_path = None
        trailer_path = None

        if 'poster' in request.FILES:
            poster_path = save_upload(request.FILES['poster'], 'posters')
        if 'trailer' in request.FILES:
            trailer_path = save_upload(request.FILES['trailer'], 'trailers')

        movie = Movie.objects.create(
            title=title,
            description=description,
            release_year=year,
            genre=genre,
            poster_path=poster_path,
            trailer_path=trailer_path,
        )
        return json_response(movie_to_dict(movie), 201)

    return json_response({'error': 'Method not allowed'}, 405)


@csrf_exempt
@require_auth
def movie_detail(request, pk):
    try:
        movie = Movie.objects.select_related('genre').get(pk=pk)
    except Movie.DoesNotExist:
        return json_response({'error': 'Фильм не найден'}, 404)

    if request.method == 'GET':
        return json_response(movie_to_dict(movie))

    if request.method in ('PUT', 'PATCH'):
        # Support both JSON body (no files) and multipart (with files)
        if request.content_type and 'multipart' in request.content_type:
            data_src = request.POST
        else:
            try:
                data_src = json.loads(request.body)
            except Exception:
                data_src = {}

        title = data_src.get('title', movie.title).strip()
        description = data_src.get('description', movie.description or '').strip()
        release_year = str(data_src.get('release_year', movie.release_year)).strip()
        genre_id = data_src.get('genre_id', movie.genre_id)

        if not title:
            return json_response({'error': 'Название обязательно'}, 400)
        if not release_year or not str(release_year).isdigit():
            return json_response({'error': 'Укажите корректный год выпуска'}, 400)

        year = int(release_year)
        if year < 1888 or year > 2100:
            return json_response({'error': 'Год выпуска должен быть от 1888 до 2100'}, 400)

        genre = None
        if genre_id:
            try:
                genre = Genre.objects.get(pk=genre_id)
            except Genre.DoesNotExist:
                return json_response({'error': 'Жанр не найден'}, 400)

        if 'poster' in request.FILES:
            delete_file(movie.poster_path)
            movie.poster_path = save_upload(request.FILES['poster'], 'posters')
        if 'trailer' in request.FILES:
            delete_file(movie.trailer_path)
            movie.trailer_path = save_upload(request.FILES['trailer'], 'trailers')

        movie.title = title
        movie.description = description
        movie.release_year = year
        movie.genre = genre
        movie.save()
        return json_response(movie_to_dict(movie))

    if request.method == 'DELETE':
        delete_file(movie.poster_path)
        delete_file(movie.trailer_path)
        movie.delete()
        return json_response({'message': 'Фильм удалён'})

    return json_response({'error': 'Method not allowed'}, 405)
