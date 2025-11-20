/* --- SPA Router + UI wiring + data storage --- */
(function () {
  /* Utilities */
  const $ = (sel, ctx=document) => ctx.querySelector(sel);
  const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));
  const STORAGE_KEY = 'ems_spa_v1';

  /* App state */
  let state = {
    events: [],
    organizers: [],
    venues: [],
    bookings: []
  };

  /* Load/save */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) state = JSON.parse(raw);
      else seedState();
    } catch (e) { console.error('load', e); seedState(); }
    renderAll();
  }
  function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); renderAll(); }

  function seedState() {
    state.events = [
      { id: 'E101', name: 'Tech Conference 2025', date: '2025-11-20', time: '10:00', venue: 'Convention Center', organizer: 'Tech Events Inc', capacity:500, description:'Annual technology conference', status:'Pending', tickets:[] },
      { id: 'E102', name: 'Music Festival', date: '2025-11-21', time: '14:00', venue: 'Central Park', organizer:'Music Productions', capacity:2000, description:'Outdoor music festival', status:'Confirmed', tickets:[{id:'T1',holder:'Alice',price:20}] }
    ];
    state.organizers = [{id:'O1',name:'Tech Events Inc'},{id:'O2',name:'Music Productions'}];
    state.venues = [{id:'V1',name:'Convention Center'},{id:'V2',name:'Central Park'}];
    state.bookings = [];
    saveState();
  }

  /* SPA navigation */
  function switchPage(page) {
    $$('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById(page);
    if (target) target.classList.add('active');

    // update nav active state
    $$('.nav a').forEach(a => {
      a.classList.toggle('active', a.dataset.page === page);
    });

    // update page title / or other per-page actions
    if (page === 'dashboard') renderDashboard();
    if (page === 'events') renderEventsTable();
    if (page === 'organizers') renderOrganizers();
    if (page === 'venues') renderVenues();
    if (page === 'bookings') renderBookings();
    if (page === 'reports') renderReports();
    if (page === 'settings') renderSettings();
  }

  /* Init nav listeners */
  $$('.nav a').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const page = a.dataset.page;
      location.hash = page;
      switchPage(page);
    });
  });

  /* Hash routing */
  function handleHash() {
    const hash = (location.hash || '#dashboard').replace('#','');
    const page = ['dashboard','events','organizers','venues','bookings','reports','settings'].includes(hash) ? hash : 'dashboard';
    switchPage(page);
  }
  window.addEventListener('hashchange', handleHash);

  /* Renderers */
  function renderAll() {
    renderDashboard();
    renderEventsTable();
    renderOrganizers();
    renderVenues();
    renderBookings();
    renderReports();
    renderSettings();
    updateKPIs();
  }

  function renderDashboard() {
    const el = $('#dashboard-list');
    if (!el) return;
    if (!state.events.length) { el.innerHTML = '<div class="empty">No upcoming events</div>'; return; }
    const rows = state.events.slice(0,6).map(e => `
      <div style="padding:10px;border-bottom:1px solid #f0f0f0;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-weight:700">${e.name}</div>
          <div style="color:var(--muted);font-size:13px">${e.date} • ${e.time} • ${e.venue}</div>
        </div>
        <div>
          <button class="btn btn-ghost small-view" data-id="${e.id}">View</button>
        </div>
      </div>
    `);
    el.innerHTML = rows.join('');
    // small view handlers
    $$('.small-view').forEach(b => b.addEventListener('click', (ev) => {
      const id = ev.target.dataset.id; openEventModal(findEvent(id));
    }));
  }

  function renderEventsTable(filter='') {
    const tbody = $('#events-tbody');
    if (!tbody) return;
    const term = (filter || $('#events-search').value || '').trim().toLowerCase();
    const list = state.events.filter(e => {
      if (!term) return true;
      return (e.name+e.venue+e.organizer+e.status).toLowerCase().includes(term);
    });
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty">No events found</td></tr>`; return;
    }
    tbody.innerHTML = list.map(e => `
      <tr data-id="${e.id}">
        <td>${e.id}</td>
        <td>${e.name}</td>
        <td>${e.date}</td>
        <td>${e.time}</td>
        <td>${e.venue}</td>
        <td><span class="status status-${e.status}">${e.status}</span></td>
        <td>
          <div class="action-row">
            <button class="btn btn-ghost edit-event" data-id="${e.id}">Edit</button>
            <button class="btn btn-ghost" data-id="${e.id}" onclick="(function(id){ if(confirm('Delete event?')) { appDeleteEvent(id); }})('${e.id}')">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
    // attach local handlers
    $$('.edit-event').forEach(b => b.addEventListener('click', (ev) => {
      const id = ev.target.dataset.id; openEventModal(findEvent(id));
    }));
  }

  function renderOrganizers() {
    $('#organizers-list').innerHTML = (state.organizers.length === 0) ? '<div class="empty">No organizers</div>' : state.organizers.map(o => `
      <div style="padding:10px;border-bottom:1px solid #f2f2f2"><strong>${o.name}</strong></div>
    `).join('');
  }

  function renderVenues() {
    $('#venues-list').innerHTML = (state.venues.length === 0) ? '<div class="empty">No venues</div>' : state.venues.map(v => `
      <div style="padding:10px;border-bottom:1px solid #f2f2f2"><strong>${v.name}</strong></div>
    `).join('');
  }

  function renderBookings() {
    $('#bookings-list').textContent = state.bookings.length ? JSON.stringify(state.bookings, null, 2) : 'No bookings yet';
  }

  function renderReports() {
    $('#reports-area').textContent = 'Total events: ' + state.events.length + ', Total organizers: ' + state.organizers.length;
  }

  function renderSettings() {
    $('#system-title-input').value = $('#system-title') ? $('#system-title').textContent : 'Event Management System';
  }

  function updateKPIs() {
    $('#kpi-events').textContent = state.events.length;
    $('#kpi-capacity').textContent = state.events.reduce((s,e)=> s + (Number(e.capacity)||0), 0);
    $('#kpi-tickets').textContent = state.events.reduce((s,e)=> s + (e.tickets ? e.tickets.length : 0), 0);
  }

  /* Find by id */
  function findEvent(id) { return state.events.find(e => e.id === id); }

  /* Event modal operations */
  const modalBackdrop = $('#modal-backdrop');
  function openEventModal(eventData=null) {
    modalBackdrop.style.display = 'flex';
    if (eventData) {
      $('#modal-title').textContent = 'Edit Event';
      $('#event-id').value = eventData.id;
      $('#event-name').value = eventData.name;
      $('#event-venue').value = eventData.venue;
      $('#event-date').value = eventData.date;
      $('#event-time').value = to24Hour(eventData.time); // store as time input value
      $('#event-organizer').value = eventData.organizer || '';
      $('#event-capacity').value = eventData.capacity || '';
      $('#event-status').value = eventData.status || 'Pending';
      $('#event-description').value = eventData.description || '';
    } else {
      $('#modal-title').textContent = 'Add Event';
      $('#event-form').reset();
      $('#event-id').value = '';
    }
  }
  function closeEventModal() { modalBackdrop.style.display = 'none'; $('#event-form').reset(); $('#event-id').value = ''; }

  /* Helpers: time formatting */
  function to12Hour(time24) {
    if (!time24) return '';
    const [h,m] = time24.split(':'); const H = Number(h); const ampm = H >= 12 ? 'PM' : 'AM'; const hh = (H % 12) || 12;
    return `${hh}:${m} ${ampm}`;
  }
  function to24Hour(time12) {
    if (!time12) return '';
    // If already 24h (e.g "14:00") return as is
    if (/^\d{2}:\d{2}$/.test(time12)) return time12;
    const parts = time12.split(' '); if (parts.length < 2) return time12;
    let [hhmm, period] = parts; let [h,m] = hhmm.split(':'); h = Number(h);
    if (period.toUpperCase() === 'PM' && h !== 12) h += 12;
    if (period.toUpperCase() === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2,'0')}:${m}`;
  }

  /* Generate ID */
  function generateEventId() {
    const max = state.events.reduce((mx,ev) => {
      const n = parseInt(ev.id.replace(/^\D+/,''),10); return isNaN(n) ? mx : Math.max(mx,n);
    }, 100);
    return 'E' + (max + 1);
  }

  /* Save event from modal */
  $('#event-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const id = $('#event-id').value || '';
    const payload = {
      name: $('#event-name').value.trim(),
      venue: $('#event-venue').value.trim(),
      date: $('#event-date').value,
      time: $('#event-time').value ? to12Hour($('#event-time').value) : '',
      organizer: $('#event-organizer').value.trim(),
      capacity: Number($('#event-capacity').value) || 0,
      description: $('#event-description').value.trim(),
      status: $('#event-status').value
    };
    if (!payload.name || !payload.date || !payload.time) { alert('Please fill required fields'); return; }
    if (id) {
      const idx = state.events.findIndex(ev => ev.id === id);
      if (idx > -1) {
        state.events[idx] = { ...state.events[idx], ...payload };
        saveState();
        closeEventModal();
        notify('Event updated');
      }
    } else {
      const newEvent = { id: generateEventId(), tickets: [], ...payload };
      state.events.push(newEvent);
      saveState();
      closeEventModal();
      notify('Event created');
    }
  });

  /* Delete exposed for onclick inline used in table to avoid closures */
  window.appDeleteEvent = function(id) {
    state.events = state.events.filter(e => e.id !== id);
    saveState();
    notify('Event deleted');
  };

  /* Event listeners for UI controls */
  $('#modal-close').addEventListener('click', closeEventModal);
  $('#modal-cancel').addEventListener('click', closeEventModal);
  modalBackdrop.addEventListener('click', (ev) => { if (ev.target === modalBackdrop) closeEventModal(); });

  $('#btn-add-event').addEventListener('click', () => openEventModal(null));
  $('#btn-add-event-dashboard').addEventListener('click', () => { location.hash='events'; switchPage('events'); openEventModal(null); });
  $('#events-search').addEventListener('input', (e) => renderEventsTable(e.target.value));
  $('#global-search').addEventListener('input', (e) => {
    const q = e.target.value.trim();
    if (!q) { handleHash(); return; }
    // quick search: show events matching and switch to events page
    location.hash='events';
    switchPage('events');
    $('#events-search').value = q;
    renderEventsTable(q);
  });
  $('#export-events').addEventListener('click', () => {
    const rows = state.events.map(e => ({ID:e.id,Name:e.name,Date:e.date,Time:e.time,Venue:e.venue,Status:e.status}));
    exportCSV(rows, ['ID','Name','Date','Time','Venue','Status'], 'events.csv');
  });

  $('#btn-add-organizer').addEventListener('click', () => {
    const name = prompt('Organizer name');
    if (name) { state.organizers.push({id:'O'+(state.organizers.length+1),name}); saveState(); notify('Organizer added'); }
  });
  $('#btn-add-venue').addEventListener('click', () => {
    const name = prompt('Venue name');
    if (name) { state.venues.push({id:'V'+(state.venues.length+1),name}); saveState(); notify('Venue added'); }
  });

  $('#save-settings').addEventListener('click', () => {
    const title = $('#system-title-input').value || 'Event Management System';
    document.querySelector('.title').textContent = title;
    notify('Settings saved');
  });

  $('#open-settings').addEventListener && $('#open-settings').addEventListener('click', ()=> switchPage('settings'));

  /* CSV Export helper */
  function exportCSV(rows, headers, filename='export.csv') {
    // rows: array of objects {headerKey: value}
    const esc = rows.map(r => headers.map(h => `"${String(r[h] == null ? '' : r[h]).replace(/"/g,'""')}"`).join(','));
    const csv = [ headers.map(h => `"${h}"`).join(','), ...esc ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
  }

  /* Small notifications */
  function notify(msg) {
    const el = document.createElement('div'); el.textContent = msg;
    el.style.cssText = 'position:fixed;right:16px;bottom:16px;background:#222;color:#fff;padding:10px 12px;border-radius:8px;z-index:99';
    document.body.appendChild(el);
    setTimeout(()=> { el.style.opacity = '0'; setTimeout(()=>el.remove(),300); }, 2000);
  }

  /* Entrypoint */
  function init() {
    loadState();
    handleHash();
    // expose state for debugging
    window.__EMS_STATE = state;
  }
  init();

})();
