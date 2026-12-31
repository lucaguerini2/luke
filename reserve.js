(function () {
  const form = document.getElementById('reserve-form');
  if (!form) return;

  const steps = [...document.querySelectorAll('.form-step')];
  const dots = [...document.querySelectorAll('.step-dot')];
  const btnBack = document.getElementById('btn-back');
  const btnNext = document.getElementById('btn-next');
  const btnSubmit = document.getElementById('btn-submit');
  let current = 1;
  let guests = 2;

  const state = { orario: null, vini: null, esperienza: null };

  // Niente date passate (fuso di Roma, formato AAAA-MM-GG)
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
  form.dataInizio.min = today;
  form.dataFine.min = today;
  form.dataInizio.addEventListener('change', () => { form.dataFine.min = form.dataInizio.value || today; });

  function showStep(n) {
    current = n;
    steps.forEach(s => s.classList.toggle('active', Number(s.dataset.step) === n));
    dots.forEach(d => {
      const step = Number(d.dataset.step);
      d.classList.toggle('active', step === n);
      d.classList.toggle('done', step < n);
    });
    btnBack.style.display = n === 1 ? 'none' : 'inline-block';
    btnNext.style.display = n === 4 ? 'none' : 'inline-block';
    btnSubmit.style.display = n === 4 ? 'inline-block' : 'none';
    if (n === 4) buildSummary();
    window.scrollTo({ top: form.offsetTop - 120, behavior: 'smooth' });
  }

  function validateStep(n) {
    if (n === 1) {
      const nome = form.nome.value.trim();
      const email = form.email.value.trim();
      if (!nome || !email) { alert('Inserisci nome ed email per continuare.'); return false; }
      if (!form.email.checkValidity()) { alert('Controlla l\'indirizzo email.'); return false; }
    }
    if (n === 2) {
      if (!form.dataInizio.value) { alert('Seleziona una data di inizio.'); return false; }
      if (form.dataInizio.value < today) { alert('La data di inizio è già passata.'); return false; }
      if (form.dataFine.value && form.dataFine.value < form.dataInizio.value) { alert('La data di fine è precedente a quella di inizio.'); return false; }
      if (!state.orario) { alert('Seleziona un orario preferito.'); return false; }
      if (!form.luogo.value.trim()) { alert('Inserisci il luogo dell\'evento.'); return false; }
    }
    if (n === 3) {
      if (!state.esperienza) { alert('Seleziona il tipo di esperienza.'); return false; }
    }
    return true;
  }

  btnNext.addEventListener('click', () => {
    if (!validateStep(current)) return;
    if (current < 4) showStep(current + 1);
  });
  btnBack.addEventListener('click', () => {
    if (current > 1) showStep(current - 1);
  });
  dots.forEach(d => {
    d.addEventListener('click', () => {
      const target = Number(d.dataset.step);
      if (target < current) showStep(target);
    });
  });

  // Chip groups (single-select)
  document.querySelectorAll('.chip-group').forEach(group => {
    const name = group.dataset.name;
    group.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('click', () => {
        group.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        state[name] = chip.textContent.trim();
      });
    });
  });

  // Experience option cards (single-select)
  document.querySelectorAll('.option-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.option-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      state.esperienza = card.querySelector('strong').textContent.trim();
    });
  });

  // Guest stepper
  const guestCount = document.getElementById('guest-count');
  document.querySelector('.step-minus').addEventListener('click', () => {
    guests = Math.max(1, guests - 1);
    guestCount.textContent = guests;
  });
  document.querySelector('.step-plus').addEventListener('click', () => {
    guests = Math.min(30, guests + 1);
    guestCount.textContent = guests;
  });

  function buildSummary() {
    const rows = [
      ['Nome', form.nome.value],
      ['Email', form.email.value],
      ['Telefono', form.telefono.value || '—'],
      ['Data', form.dataInizio.value + (form.dataFine.value ? ' → ' + form.dataFine.value : '')],
      ['Orario', state.orario || '—'],
      ['Ospiti', guests + ' persone'],
      ['Luogo', form.luogo.value],
      ['Esperienza', state.esperienza || '—'],
      ['Abbinamento vini', state.vini || '—'],
      ['Dieta', form.dieta.value || '—'],
      ['Note', form.note.value || '—'],
    ];
    const list = document.getElementById('summary-list');
    list.textContent = '';
    rows.forEach(([k, v]) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      list.append(dt, dd);
    });
  }

  function buildPayload() {
    return {
      nome: form.nome.value.trim(),
      email: form.email.value.trim(),
      telefono: form.telefono.value.trim(),
      dataInizio: form.dataInizio.value,
      dataFine: form.dataFine.value,
      orario: state.orario,
      ospiti: guests,
      luogo: form.luogo.value.trim(),
      esperienza: state.esperienza,
      vini: state.vini,
      dieta: form.dieta.value.trim(),
      note: form.note.value.trim(),
    };
  }

  function waMailFallback(payload) {
    const message =
`Ciao Luca! Vorrei prenotare un'esperienza:
- Nome: ${payload.nome}
- Email: ${payload.email}
- Telefono: ${payload.telefono || '—'}
- Data: ${payload.dataInizio}${payload.dataFine ? ' → ' + payload.dataFine : ''}
- Orario: ${payload.orario || '—'}
- Ospiti: ${payload.ospiti}
- Luogo: ${payload.luogo}
- Esperienza: ${payload.esperienza || '—'}
- Abbinamento vini: ${payload.vini || '—'}
- Dieta: ${payload.dieta || '—'}
- Note: ${payload.note || '—'}`;

    const waUrl = 'https://wa.me/393451630070?text=' + encodeURIComponent(message);
    const mailUrl = 'mailto:?subject=' + encodeURIComponent('Richiesta prenotazione — ' + payload.nome) +
      '&body=' + encodeURIComponent(message);

    document.getElementById('whatsapp-link').href = waUrl;
    document.getElementById('email-link').href = mailUrl;
  }

  function showSuccess(sentByServer) {
    const note = document.getElementById('success-note');
    if (note) {
      note.textContent = sentByServer
        ? 'La tua richiesta è stata inviata a Luca. Riceverai una email di riepilogo e, a breve, la conferma.'
        : 'Non sono riuscito a inviare la richiesta automaticamente: usa uno dei canali qui sotto per essere sicuro che arrivi.';
    }
    form.hidden = true;
    document.querySelector('.stepper').hidden = true;
    document.getElementById('form-success').hidden = false;
    window.scrollTo({ top: form.offsetTop - 120, behavior: 'smooth' });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = buildPayload();
    waMailFallback(payload);

    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Invio in corso...';

    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('request failed');
      showSuccess(true);
    } catch (err) {
      showSuccess(false);
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Invia Richiesta';
    }
  });

  showStep(1);
})();
