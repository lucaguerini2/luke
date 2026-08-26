(function () {
  const grid = document.getElementById('reviews-grid');
  const form = document.getElementById('review-form');
  if (!grid) return;

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  function renderReviews(reviews) {
    if (!reviews.length) {
      grid.innerHTML = '<p class="bookings-empty">Ancora nessuna recensione pubblicata — sii il primo a lasciarne una!</p>';
      return;
    }
    grid.innerHTML = reviews.map(r => `
      <div class="review-card">
        <span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        <p>"${escapeHtml(r.testo)}"</p>
        <span class="review-name">${escapeHtml(r.nome)}</span>
        <span class="review-date">${escapeHtml(r.review_date || '')}</span>
      </div>
    `).join('');
  }

  fetch('/api/reviews')
    .then(res => res.json())
    .then(renderReviews)
    .catch(() => {
      grid.innerHTML = '<p class="bookings-empty">Impossibile caricare le recensioni al momento.</p>';
    });

  if (!form) return;

  let selectedRating = 0;
  const starButtons = document.querySelectorAll('#star-picker .star-btn');

  function paintStars(value) {
    starButtons.forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.value) <= value);
    });
  }

  starButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      selectedRating = Number(btn.dataset.value);
      paintStars(selectedRating);
    });
    btn.addEventListener('mouseenter', () => paintStars(Number(btn.dataset.value)));
  });
  document.getElementById('star-picker').addEventListener('mouseleave', () => paintStars(selectedRating));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const successEl = document.getElementById('review-success');
    const errorEl = document.getElementById('review-error');
    successEl.hidden = true;
    errorEl.hidden = true;

    const nome = form.nome.value.trim();
    const testo = form.testo.value.trim();

    if (!nome || !testo || selectedRating < 1) {
      errorEl.hidden = false;
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, testo, rating: selectedRating }),
      });
      if (!res.ok) throw new Error('request failed');
      form.reset();
      selectedRating = 0;
      paintStars(0);
      successEl.hidden = false;
    } catch (err) {
      errorEl.textContent = 'Qualcosa è andato storto, riprova tra poco.';
      errorEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });
})();
