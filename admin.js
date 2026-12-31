(function () {
  const loginView = document.getElementById('login-view');
  const dashboardView = document.getElementById('dashboard-view');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const btnLogout = document.getElementById('btn-logout');

  let bookings = [];
  let statusFilter = 'all';
  let dateFilter = null; // 'YYYY-MM-DD'
  let calDate = new Date();

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
    });
    if (res.status === 401) {
      showLogin();
      throw new Error('unauthorized');
    }
    return res;
  }

  function showLogin() {
    loginView.hidden = false;
    dashboardView.hidden = true;
    btnLogout.hidden = true;
  }

  function showDashboard() {
    loginView.hidden = true;
    dashboardView.hidden = false;
    btnLogout.hidden = false;
    loadBookings();
    loadReviews();
  }

  async function checkAuth() {
    const res = await fetch('/api/admin/me');
    const data = await res.json();
    if (data.authenticated) showDashboard();
    else showLogin();
  }

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;
    const password = document.getElementById('login-password').value;
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      loginForm.reset();
      showDashboard();
    } else {
      loginError.hidden = false;
    }
  });

  btnLogout.addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    showLogin();
  });

  async function loadBookings() {
    try {
      const res = await api('/api/admin/bookings');
      bookings = await res.json();
      renderCalendar();
      renderList();
    } catch (err) {
      /* handled by api() redirect to login */
    }
  }

  // ---- Status tabs ----
  document.querySelectorAll('#status-tabs .filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#status-tabs .filter-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      statusFilter = tab.dataset.status;
      renderList();
    });
  });

  // ---- View switch (Prenotazioni / Recensioni) ----
  document.querySelectorAll('.view-tabs .filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.view-tabs .filter-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.view;
      document.getElementById('bookings-panel-view').hidden = target !== 'bookings-panel-view';
      document.getElementById('reviews-panel-view').hidden = target !== 'reviews-panel-view';
    });
  });

  // ---- Calendar ----
  const calLabel = document.getElementById('cal-label');
  const calGrid = document.getElementById('calendar-grid');
  const calReset = document.getElementById('cal-reset');

  const MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

  function bookingsByDate() {
    const map = {};
    bookings.forEach(b => {
      const d = b.data_inizio;
      if (!d) return;
      if (!map[d]) map[d] = [];
      map[d].push(b);
    });
    return map;
  }

  function renderCalendar() {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    calLabel.textContent = `${MONTHS[month]} ${year}`;

    const map = bookingsByDate();
    const firstDay = new Date(year, month, 1);
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    calGrid.innerHTML = '';
    for (let i = 0; i < startOffset; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-cell cal-empty';
      calGrid.appendChild(empty);
    }

    const todayStr = new Date().toISOString().slice(0, 10);

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-cell';
      if (dateStr === todayStr) cell.classList.add('cal-today');
      if (dateStr === dateFilter) cell.classList.add('cal-selected');

      const num = document.createElement('span');
      num.textContent = day;
      cell.appendChild(num);

      const dayBookings = map[dateStr] || [];
      if (dayBookings.length) {
        const dots = document.createElement('div');
        dots.className = 'cal-dots';
        const statuses = new Set(dayBookings.map(b => b.status));
        ['pending', 'confirmed', 'rejected'].forEach(s => {
          if (statuses.has(s)) {
            const dot = document.createElement('i');
            dot.className = `dot dot-${s}`;
            dots.appendChild(dot);
          }
        });
        cell.appendChild(dots);
      }

      cell.addEventListener('click', () => {
        dateFilter = dateFilter === dateStr ? null : dateStr;
        calReset.hidden = !dateFilter;
        renderCalendar();
        renderList();
      });

      calGrid.appendChild(cell);
    }
  }

  document.getElementById('cal-prev').addEventListener('click', () => {
    calDate.setMonth(calDate.getMonth() - 1);
    renderCalendar();
  });
  document.getElementById('cal-next').addEventListener('click', () => {
    calDate.setMonth(calDate.getMonth() + 1);
    renderCalendar();
  });
  calReset.addEventListener('click', () => {
    dateFilter = null;
    calReset.hidden = true;
    renderCalendar();
    renderList();
  });

  // ---- Bookings list ----
  const listEl = document.getElementById('bookings-list');

  const STATUS_LABEL = { pending: 'In attesa', confirmed: 'Confermata', rejected: 'Rifiutata' };

  function renderList() {
    let items = bookings;
    if (statusFilter !== 'all') items = items.filter(b => b.status === statusFilter);
    if (dateFilter) items = items.filter(b => b.data_inizio === dateFilter);

    if (!items.length) {
      listEl.innerHTML = '<p class="bookings-empty">Nessuna richiesta da mostrare.</p>';
      return;
    }

    listEl.innerHTML = '';
    items.forEach(b => listEl.appendChild(renderCard(b)));
  }

  function renderCard(b) {
    const card = document.createElement('div');
    card.className = 'booking-card';

    const dateRange = escapeHtml(b.data_fine ? `${b.data_inizio} → ${b.data_fine}` : b.data_inizio);

    card.innerHTML = `
      <div class="booking-card-head">
        <div>
          <span class="booking-name">${escapeHtml(b.nome)}</span>
          <span class="status-badge status-${b.status}">${STATUS_LABEL[b.status] || b.status}</span>
        </div>
        <span class="booking-date">${dateRange}${b.orario ? ' · ' + escapeHtml(b.orario) : ''}</span>
      </div>
      <dl class="booking-summary">
        <dt>Email</dt><dd>${escapeHtml(b.email || '—')}</dd>
        <dt>Telefono</dt><dd>${escapeHtml(b.telefono || '—')}</dd>
        <dt>Ospiti</dt><dd>${escapeHtml(b.ospiti || '—')}</dd>
        <dt>Luogo</dt><dd>${escapeHtml(b.luogo || '—')}</dd>
        <dt>Esperienza</dt><dd>${escapeHtml(b.esperienza || '—')}</dd>
        <dt>Vini</dt><dd>${escapeHtml(b.vini || '—')}</dd>
        <dt>Dieta</dt><dd>${escapeHtml(b.dieta || '—')}</dd>
        <dt>Note</dt><dd>${escapeHtml(b.note || '—')}</dd>
      </dl>
      <div class="booking-actions"></div>
    `;

    const actions = card.querySelector('.booking-actions');

    if (b.status !== 'confirmed') {
      const accept = document.createElement('button');
      accept.className = 'btn btn-solid btn-sm';
      accept.textContent = 'Conferma';
      accept.addEventListener('click', () => updateStatus(b.id, 'confirmed'));
      actions.appendChild(accept);
    }
    if (b.status !== 'rejected') {
      const reject = document.createElement('button');
      reject.className = 'btn btn-outline btn-sm';
      reject.textContent = 'Rifiuta';
      reject.addEventListener('click', () => updateStatus(b.id, 'rejected'));
      actions.appendChild(reject);
    }
    const edit = document.createElement('button');
    edit.className = 'btn btn-outline btn-sm';
    edit.textContent = 'Modifica';
    edit.addEventListener('click', () => openEdit(b));
    actions.appendChild(edit);

    const del = document.createElement('button');
    del.className = 'btn btn-outline btn-sm btn-danger';
    del.textContent = 'Elimina';
    del.addEventListener('click', () => deleteBooking(b.id));
    actions.appendChild(del);

    return card;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  async function updateStatus(id, status) {
    const verb = status === 'confirmed' ? 'confermare' : 'rifiutare';
    if (!confirm(`Vuoi ${verb} questa richiesta? Al cliente verrà inviata una email automatica.`)) return;
    await api(`/api/admin/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await loadBookings();
  }

  async function deleteBooking(id) {
    if (!confirm('Eliminare definitivamente questa richiesta?')) return;
    await api(`/api/admin/bookings/${id}`, { method: 'DELETE' });
    await loadBookings();
  }

  // ---- Edit modal ----
  const modal = document.getElementById('edit-modal');
  const editForm = document.getElementById('edit-form');
  let editingId = null;

  function openEdit(b) {
    editingId = b.id;
    ['nome', 'email', 'telefono', 'data_inizio', 'data_fine', 'orario', 'ospiti', 'luogo', 'esperienza', 'vini', 'dieta', 'note'].forEach(key => {
      const field = editForm.elements[key];
      if (field) field.value = b[key] ?? '';
    });
    modal.hidden = false;
  }

  function closeEdit() {
    modal.hidden = true;
    editingId = null;
  }

  document.getElementById('modal-close').addEventListener('click', closeEdit);
  document.getElementById('modal-cancel').addEventListener('click', closeEdit);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeEdit(); });

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {};
    ['nome', 'email', 'telefono', 'data_inizio', 'data_fine', 'orario', 'ospiti', 'luogo', 'esperienza', 'vini', 'dieta', 'note'].forEach(key => {
      payload[key] = editForm.elements[key].value;
    });
    await api(`/api/admin/bookings/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
    closeEdit();
    await loadBookings();
  });

  // ---- Reviews ----
  let reviews = [];
  let reviewStatusFilter = 'all';
  const reviewsListEl = document.getElementById('reviews-admin-list');
  const REVIEW_STATUS_LABEL = { pending: 'In attesa', approved: 'Approvata', rejected: 'Rifiutata' };

  async function loadReviews() {
    try {
      const res = await api('/api/admin/reviews');
      reviews = await res.json();
      renderReviewsList();
    } catch (err) {
      /* handled by api() redirect to login */
    }
  }

  document.querySelectorAll('#review-status-tabs .filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#review-status-tabs .filter-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      reviewStatusFilter = tab.dataset.status;
      renderReviewsList();
    });
  });

  function renderReviewsList() {
    let items = reviews;
    if (reviewStatusFilter !== 'all') items = items.filter(r => r.status === reviewStatusFilter);

    if (!items.length) {
      reviewsListEl.innerHTML = '<p class="bookings-empty">Nessuna recensione da mostrare.</p>';
      return;
    }

    reviewsListEl.innerHTML = '';
    items.forEach(r => reviewsListEl.appendChild(renderReviewCard(r)));
  }

  function renderReviewCard(r) {
    const card = document.createElement('div');
    card.className = 'booking-card';
    const stars = '★'.repeat(r.rating) + '☆'.repeat(5 - r.rating);

    card.innerHTML = `
      <div class="booking-card-head">
        <div>
          <span class="booking-name">${escapeHtml(r.nome)}</span>
          <span class="status-badge status-${r.status === 'approved' ? 'confirmed' : r.status}">${REVIEW_STATUS_LABEL[r.status] || r.status}</span>
        </div>
        <span class="booking-date">${escapeHtml(r.review_date || '')}</span>
      </div>
      <div class="review-stars-admin">${stars}</div>
      <p class="review-text-admin">"${escapeHtml(r.testo)}"</p>
      <div class="booking-actions"></div>
    `;

    const actions = card.querySelector('.booking-actions');

    if (r.status !== 'approved') {
      const approve = document.createElement('button');
      approve.className = 'btn btn-solid btn-sm';
      approve.textContent = 'Approva';
      approve.addEventListener('click', () => updateReviewStatus(r.id, 'approved'));
      actions.appendChild(approve);
    }
    if (r.status !== 'rejected') {
      const reject = document.createElement('button');
      reject.className = 'btn btn-outline btn-sm';
      reject.textContent = 'Rifiuta';
      reject.addEventListener('click', () => updateReviewStatus(r.id, 'rejected'));
      actions.appendChild(reject);
    }
    const del = document.createElement('button');
    del.className = 'btn btn-outline btn-sm btn-danger';
    del.textContent = 'Elimina';
    del.addEventListener('click', () => deleteReview(r.id));
    actions.appendChild(del);

    return card;
  }

  async function updateReviewStatus(id, status) {
    await api(`/api/admin/reviews/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await loadReviews();
  }

  async function deleteReview(id) {
    if (!confirm('Eliminare definitivamente questa recensione?')) return;
    await api(`/api/admin/reviews/${id}`, { method: 'DELETE' });
    await loadReviews();
  }

  checkAuth();
})();
