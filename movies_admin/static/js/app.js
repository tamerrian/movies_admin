/* ── API helper ──────────────────────────────────────────────── */
const api = {
  async req(method, url, body = null, isFormData = false) {
    const opts = {
      method,
      credentials: 'include',
      headers: {},
    };
    if (body) {
      if (isFormData) {
        opts.body = body;
      } else {
        opts.headers['Content-Type'] = 'application/json';
        opts.body = JSON.stringify(body);
      }
    }
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw { status: res.status, message: data.error || 'Ошибка сервера' };
    return data;
  },
  get:    (url)          => api.req('GET', url),
  post:   (url, body)    => api.req('POST', url, body),
  put:    (url, body)    => api.req('PUT', url, body),
  delete: (url)          => api.req('DELETE', url),
  postForm: (url, fd)    => api.req('POST', url, fd, true),
  putForm:  (url, fd)    => api.req('PUT', url, fd, true),
};

/* ── Toast ──────────────────────────────────────────────────── */
let toastTimer;
function showToast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast toast-${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

/* ── Modal ──────────────────────────────────────────────────── */
function openModal(title, html, onOpen) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  if (onOpen) onOpen();
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});

/* ── Trailer modal ──────────────────────────────────────────── */
function openTrailer(path, title) {
  document.getElementById('trailer-title').textContent = title || 'Трейлер';
  const vid = document.getElementById('trailer-video');
  vid.src = path;
  vid.load();
  document.getElementById('trailer-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeTrailer() {
  const vid = document.getElementById('trailer-video');
  vid.pause();
  vid.src = '';
  document.getElementById('trailer-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

document.getElementById('trailer-close').addEventListener('click', closeTrailer);
document.getElementById('trailer-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeTrailer();
});

/* ── Navigation ─────────────────────────────────────────────── */
let currentSection = 'movies';

function showSection(name) {
  currentSection = name;
  document.querySelectorAll('.section').forEach(s => s.classList.add('hidden'));
  document.getElementById(`section-${name}`).classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach(a => {
    a.classList.toggle('active', a.dataset.section === name);
  });
  if (name === 'movies') loadMovies();
  if (name === 'genres') loadGenres();
}

document.querySelectorAll('.nav-item').forEach(a => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    showSection(a.dataset.section);
  });
});

/* ── Auth ───────────────────────────────────────────────────── */
async function checkAuth() {
  try {
    const data = await api.get('/api/auth/me/');
    if (data.authenticated) {
      showApp(data.username);
    } else {
      showLogin();
    }
  } catch {
    showLogin();
  }
}

function showLogin() {
  document.getElementById('login-page').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
}

function showApp(username) {
  document.getElementById('login-page').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('nav-username').textContent = username;
  loadGenreOptions();
  showSection('movies');
}

document.getElementById('login-btn').addEventListener('click', async () => {
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');

  if (!username || !password) {
    errEl.textContent = 'Введите логин и пароль';
    errEl.classList.remove('hidden');
    return;
  }

  try {
    const data = await api.post('/api/auth/login/', { username, password });
    showApp(data.username);
  } catch (e) {
    errEl.textContent = e.message;
    errEl.classList.remove('hidden');
  }
});

// Login on Enter
['login-username', 'login-password'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('login-btn').click();
  });
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await api.post('/api/auth/logout/');
  showLogin();
});

/* ── Genre options cache ─────────────────────────────────────── */
let genresCache = [];

async function loadGenreOptions() {
  try {
    genresCache = await api.get('/api/genres/');
    const sel = document.getElementById('movie-filter-genre');
    sel.innerHTML = '<option value="">Все жанры</option>';
    genresCache.forEach(g => {
      sel.innerHTML += `<option value="${g.id}">${g.name}</option>`;
    });
  } catch {}
}

/* ── Movies ─────────────────────────────────────────────────── */
async function loadMovies() {
  const search   = document.getElementById('movie-search').value.trim();
  const genreId  = document.getElementById('movie-filter-genre').value;
  const yearFrom = document.getElementById('movie-filter-year-from').value;
  const yearTo   = document.getElementById('movie-filter-year-to').value;

  const params = new URLSearchParams();
  if (search)   params.set('search', search);
  if (genreId)  params.set('genre_id', genreId);
  if (yearFrom) params.set('year_from', yearFrom);
  if (yearTo)   params.set('year_to', yearTo);

  try {
    const movies = await api.get(`/api/movies/?${params}`);
    renderMovies(movies);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function renderMovies(movies) {
  const tbody = document.getElementById('movies-tbody');
  const empty = document.getElementById('movies-empty');
  tbody.innerHTML = '';

  if (!movies.length) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  movies.forEach(m => {
    const poster = m.poster_path
      ? `<img src="${m.poster_path}" alt="${esc(m.title)}" class="poster-thumb" />`
      : `<div class="no-poster">🎬</div>`;

    const trailer = m.trailer_path
      ? `<button class="btn btn-ghost" style="font-size:12px;" onclick="openTrailer('${m.trailer_path}', '${esc(m.title)}')">▶ Смотреть</button>`
      : `<span style="color:var(--text3);">—</span>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${poster}</td>
      <td>
        <strong>${esc(m.title)}</strong>
        ${m.description ? `<div style="color:var(--text2);font-size:12px;margin-top:2px;">${esc(m.description.substring(0, 60))}${m.description.length > 60 ? '…' : ''}</div>` : ''}
      </td>
      <td><span class="badge">${m.release_year}</span></td>
      <td>${m.genre_name ? `<span class="badge">${esc(m.genre_name)}</span>` : '<span style="color:var(--text3)">—</span>'}</td>
      <td>${trailer}</td>
      <td class="actions-cell">
        <button class="btn-icon" title="Редактировать" onclick="editMovie(${m.id})">✏️</button>
        <button class="btn-icon" title="Удалить" onclick="deleteMovie(${m.id}, '${esc(m.title)}')">🗑️</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// Filters: live search
['movie-search', 'movie-filter-genre', 'movie-filter-year-from', 'movie-filter-year-to'].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener('input', debounce(loadMovies, 350));
  el.addEventListener('change', loadMovies);
});

document.getElementById('filter-clear-btn').addEventListener('click', () => {
  document.getElementById('movie-search').value = '';
  document.getElementById('movie-filter-genre').value = '';
  document.getElementById('movie-filter-year-from').value = '';
  document.getElementById('movie-filter-year-to').value = '';
  loadMovies();
});

// Add movie
document.getElementById('add-movie-btn').addEventListener('click', () => {
  openMovieModal(null);
});

function openMovieModal(movie) {
  const isEdit = !!movie;
  const title  = isEdit ? 'Редактировать фильм' : 'Добавить фильм';

  const genreOptions = genresCache.map(g =>
    `<option value="${g.id}" ${isEdit && movie.genre_id == g.id ? 'selected' : ''}>${esc(g.name)}</option>`
  ).join('');

  const html = `
    <div class="form-group">
      <label>Название *</label>
      <input type="text" id="m-title" value="${isEdit ? esc(movie.title) : ''}" placeholder="Название фильма" />
    </div>
    <div class="form-group">
      <label>Описание</label>
      <textarea id="m-desc" placeholder="Краткое описание">${isEdit && movie.description ? esc(movie.description) : ''}</textarea>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>Год выпуска *</label>
        <input type="number" id="m-year" value="${isEdit ? movie.release_year : ''}" placeholder="2024" min="1888" max="2100" />
      </div>
      <div class="form-group">
        <label>Жанр</label>
        <select id="m-genre">
          <option value="">— Без жанра —</option>
          ${genreOptions}
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Постер (изображение)</label>
      ${isEdit && movie.poster_path ? `<div class="current-file">Текущий: <a href="${movie.poster_path}" target="_blank">посмотреть</a></div>` : ''}
      <input type="file" id="m-poster" accept="image/*" />
    </div>
    <div class="form-group">
      <label>Трейлер (видео)</label>
      ${isEdit && movie.trailer_path ? `<div class="current-file">Текущий: <a href="${movie.trailer_path}" target="_blank">посмотреть</a></div>` : ''}
      <input type="file" id="m-trailer" accept="video/*" />
    </div>
    <div id="m-error" class="error-msg hidden"></div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Отмена</button>
      <button class="btn btn-primary" id="m-save-btn">${isEdit ? 'Сохранить' : 'Добавить'}</button>
    </div>
  `;

  openModal(title, html, () => {
    document.getElementById('m-save-btn').addEventListener('click', () => saveMovie(isEdit ? movie.id : null));
  });
}

async function saveMovie(id) {
  const title = document.getElementById('m-title').value.trim();
  const desc  = document.getElementById('m-desc').value.trim();
  const year  = document.getElementById('m-year').value.trim();
  const genre = document.getElementById('m-genre').value;
  const errEl = document.getElementById('m-error');
  errEl.classList.add('hidden');

  if (!title) { showErr(errEl, 'Введите название фильма'); return; }
  if (!year || isNaN(year) || +year < 1888 || +year > 2100) {
    showErr(errEl, 'Введите корректный год (1888–2100)'); return;
  }

  const fd = new FormData();
  fd.append('title', title);
  fd.append('description', desc);
  fd.append('release_year', year);
  if (genre) fd.append('genre_id', genre);

  const posterFile = document.getElementById('m-poster').files[0];
  const trailerFile = document.getElementById('m-trailer').files[0];
  if (posterFile)  fd.append('poster', posterFile);
  if (trailerFile) fd.append('trailer', trailerFile);

  const btn = document.getElementById('m-save-btn');
  btn.disabled = true; btn.textContent = 'Сохраняем…';

  try {
    if (id) {
      await api.putForm(`/api/movies/${id}/`, fd);
      showToast('Фильм обновлён ✓');
    } else {
      await api.postForm('/api/movies/', fd);
      showToast('Фильм добавлен ✓');
    }
    closeModal();
    loadMovies();
  } catch (e) {
    showErr(errEl, e.message);
    btn.disabled = false; btn.textContent = id ? 'Сохранить' : 'Добавить';
  }
}

async function editMovie(id) {
  try {
    const movie = await api.get(`/api/movies/${id}/`);
    openMovieModal(movie);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

async function deleteMovie(id, name) {
  const html = `
    <p>Вы уверены, что хотите удалить фильм <strong>${esc(name)}</strong>?</p>
    <p style="color:var(--text2);font-size:13px;margin-top:8px;">Медиафайлы также будут удалены с сервера.</p>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Отмена</button>
      <button class="btn btn-danger" id="confirm-del-btn">Удалить</button>
    </div>
  `;
  openModal('Удаление фильма', html, () => {
    document.getElementById('confirm-del-btn').addEventListener('click', async () => {
      try {
        await api.delete(`/api/movies/${id}/`);
        showToast('Фильм удалён');
        closeModal();
        loadMovies();
      } catch (e) {
        showToast(e.message, 'error');
      }
    });
  });
}

/* ── Genres ─────────────────────────────────────────────────── */
async function loadGenres() {
  try {
    const genres = await api.get('/api/genres/');
    renderGenres(genres);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function renderGenres(genres) {
  const tbody = document.getElementById('genres-tbody');
  const empty = document.getElementById('genres-empty');
  tbody.innerHTML = '';

  if (!genres.length) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  genres.forEach((g, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="color:var(--text3)">${i + 1}</td>
      <td><strong>${esc(g.name)}</strong></td>
      <td style="color:var(--text2)">${esc(g.description || '—')}</td>
      <td class="actions-cell">
        <button class="btn-icon" title="Редактировать" onclick="editGenre(${g.id})">✏️</button>
        <button class="btn-icon" title="Удалить" onclick="deleteGenre(${g.id}, '${esc(g.name)}')">🗑️</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

document.getElementById('add-genre-btn').addEventListener('click', () => {
  openGenreModal(null);
});

function openGenreModal(genre) {
  const isEdit = !!genre;
  const html = `
    <div class="form-group">
      <label>Название *</label>
      <input type="text" id="g-name" value="${isEdit ? esc(genre.name) : ''}" placeholder="Название жанра" />
    </div>
    <div class="form-group">
      <label>Описание</label>
      <textarea id="g-desc" placeholder="Описание жанра">${isEdit && genre.description ? esc(genre.description) : ''}</textarea>
    </div>
    <div id="g-error" class="error-msg hidden"></div>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Отмена</button>
      <button class="btn btn-primary" id="g-save-btn">${isEdit ? 'Сохранить' : 'Добавить'}</button>
    </div>
  `;
  openModal(isEdit ? 'Редактировать жанр' : 'Добавить жанр', html, () => {
    document.getElementById('g-name').focus();
    document.getElementById('g-save-btn').addEventListener('click', () => saveGenre(isEdit ? genre.id : null));
    ['g-name', 'g-desc'].forEach(id => {
      document.getElementById(id).addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && id === 'g-name') document.getElementById('g-save-btn').click();
      });
    });
  });
}

async function saveGenre(id) {
  const name = document.getElementById('g-name').value.trim();
  const desc = document.getElementById('g-desc').value.trim();
  const errEl = document.getElementById('g-error');
  errEl.classList.add('hidden');

  if (!name) { showErr(errEl, 'Введите название жанра'); return; }

  const btn = document.getElementById('g-save-btn');
  btn.disabled = true; btn.textContent = 'Сохраняем…';

  try {
    if (id) {
      await api.put(`/api/genres/${id}/`, { name, description: desc });
      showToast('Жанр обновлён ✓');
    } else {
      await api.post('/api/genres/', { name, description: desc });
      showToast('Жанр добавлен ✓');
    }
    closeModal();
    loadGenres();
    loadGenreOptions();
  } catch (e) {
    showErr(errEl, e.message);
    btn.disabled = false; btn.textContent = id ? 'Сохранить' : 'Добавить';
  }
}

async function editGenre(id) {
  try {
    const genre = await api.get(`/api/genres/${id}/`);
    openGenreModal(genre);
  } catch (e) {
    showToast(e.message, 'error');
  }
}

async function deleteGenre(id, name) {
  const html = `
    <p>Вы уверены, что хотите удалить жанр <strong>${esc(name)}</strong>?</p>
    <p style="color:var(--text2);font-size:13px;margin-top:8px;">Удаление жанра невозможно, если к нему привязаны фильмы.</p>
    <div class="modal-footer">
      <button class="btn btn-secondary" onclick="closeModal()">Отмена</button>
      <button class="btn btn-danger" id="confirm-genre-del">Удалить</button>
    </div>
  `;
  openModal('Удаление жанра', html, () => {
    document.getElementById('confirm-genre-del').addEventListener('click', async () => {
      try {
        await api.delete(`/api/genres/${id}/`);
        showToast('Жанр удалён');
        closeModal();
        loadGenres();
        loadGenreOptions();
      } catch (e) {
        showToast(e.message, 'error');
        closeModal();
      }
    });
  });
}

/* ── Helpers ─────────────────────────────────────────────────── */
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function showErr(el, msg) {
  el.textContent = msg;
  el.classList.remove('hidden');
}

function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

/* ── Init ────────────────────────────────────────────────────── */
checkAuth();
