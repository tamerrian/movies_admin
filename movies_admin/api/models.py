from django.db import models
import hashlib


class User(models.Model):
    username = models.CharField(max_length=100, unique=True)
    password_hash = models.CharField(max_length=255)

    class Meta:
        db_table = 'users'
        app_label = 'api'

    def check_password(self, raw_password):
        import hashlib
        hashed = hashlib.sha256(raw_password.encode()).hexdigest()
        return self.password_hash == hashed

    @staticmethod
    def hash_password(raw_password):
        return hashlib.sha256(raw_password.encode()).hexdigest()

    def __str__(self):
        return self.username


class Genre(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True, null=True)

    class Meta:
        db_table = 'genres'
        app_label = 'api'

    def __str__(self):
        return self.name


class Movie(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    release_year = models.IntegerField()
    genre = models.ForeignKey(Genre, on_delete=models.SET_NULL, null=True, blank=True, db_column='genre_id')
    poster_path = models.CharField(max_length=500, blank=True, null=True)
    trailer_path = models.CharField(max_length=500, blank=True, null=True)

    class Meta:
        db_table = 'movies'
        app_label = 'api'

    def __str__(self):
        return self.title
