from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from movies_admin.api import views

urlpatterns = [
    path('', views.index, name='index'),

    # Auth
    path('api/auth/login/', views.login_view, name='login'),
    path('api/auth/logout/', views.logout_view, name='logout'),
    path('api/auth/me/', views.me_view, name='me'),

    # Genres
    path('api/genres/', views.genres_list, name='genres_list'),
    path('api/genres/<int:pk>/', views.genre_detail, name='genre_detail'),

    # Movies
    path('api/movies/', views.movies_list, name='movies_list'),
    path('api/movies/<int:pk>/', views.movie_detail, name='movie_detail'),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
