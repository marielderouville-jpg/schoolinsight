/* ══════════════════════════════════════════
   SCHOOL INSIGHT – APP.JS  (dashboard.html)
══════════════════════════════════════════ */

let currentUser  = null;
let chartsInstances = {};

// ════════════════════
// INIT
// ════════════════════
document.addEventListener('DOMContentLoaded', () => {
  DB.init();
  const session = DB.getSession();
  if (!session) { window.location.href = 'login.html'; return; }
  currentUser = session;
  bootApp();
});

function bootApp() {
  // Sidebar user info
  const initials = currentUser.avatar || currentUser.name.slice(0,2).toUpperCase();
  document.getElementById('sb-user-info').innerHTML = `
    <div style="display:flex;align-items:center;gap:10px">
      <div style="width:36px;height:36px;border-radius:50%;background:rgba(255,214,0,0.85);color:#0D47A1;font-weight:800;font-size:0.8rem;display:flex;align-items:center;justify-content:center;flex-shrink:0">${initials}</div>
      <div>
        <div style="color:#fff;font-weight:700;font-size:0.85rem;line-height:1.2">${currentUser.name}</div>
        <div style="color:rgba(255,255,255,0.5);font-size:0.72rem;text-transform:capitalize">${roleName(currentUser.role)}</div>
      </div>
    </div>`;
  document.getElementById('header-avatar').textContent = initials;

  // Role-based UI
  if (!['admin','administrador'].includes(currentUser.role)) {
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = '');
  } else {
    document.querySelectorAll('.admin-only').forEach(el => el.style.display = 'none');
  }

  updateBadges();
  renderDashboardBackend();
}

function doLogout() {
  DB.clearSession();
  window.location.href = 'login.html';
}

// ════════════════════
// SECTION ROUTING
// ════════════════════
function showSection(name, el) {
  document.querySelectorAll('.section-content').forEach(s => s.classList.add('hidden'));
  document.getElementById('section-' + name).classList.remove('hidden');
  document.querySelectorAll('.sb-link').forEach(l => l.classList.remove('active'));
  if (el) el.classList.add('active');
  document.getElementById('app-header-title').textContent = sectionTitle(name);
  // Close sidebar on mobile
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('active');
  destroyAllCharts();
  hideSearchResults();
  const map = { dashboard:'renderDashboardBackend', students:'renderStudents', incidents:'renderIncidents', reports:'renderReports', recurrence:'renderRecurrence', notifications:'renderNotifications', users:'renderUsers' };
  if (map[name]) window[map[name]]();
}

function sectionTitle(n) {
  return {dashboard:'Dashboard',students:'Estudiantes',incidents:'Incidencias',reports:'Reportes',recurrence:'Análisis de Reincidencias',notifications:'Notificaciones',users:'Gestión de Usuarios'}[n]||n;
}

function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebar-overlay');
  sb.classList.toggle('open');
  ov.classList.toggle('active');
}

// ════════════════════
// GLOBAL SEARCH
// ════════════════════
function globalSearch(val) {
  const resultsEl = document.getElementById('search-results');
  if (!val || val.length < 2) { hideSearchResults(); return; }
  const students  = DB.get(DB.KEYS.STUDENTS);
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const found = students.filter(s =>
    `${s.name} ${s.lastname} ${s.enrollment}`.toLowerCase().includes(val.toLowerCase())
  ).slice(0, 6);
  if (!found.length) { hideSearchResults(); return; }
  resultsEl.innerHTML = `
    <div class="sr-header">Resultados para "${val}"</div>
    ${found.map(s => {
      const count = incidents.filter(i => i.studentId === s.id).length;
      return `<div class="sr-item" onclick="openStudentProfile(${s.id});hideSearchResults()">
        <div class="av-circle" style="background:${avatarColor(s.id)};width:32px;height:32px;font-size:0.75rem;flex-shrink:0">${s.name[0]}${s.lastname[0]}</div>
        <div style="flex:1"><div style="font-weight:700;font-size:0.85rem">${s.name} ${s.lastname}</div><div style="font-size:0.75rem;color:var(--gray-500)">${s.course}${s.section} · Mat: ${s.enrollment} · ${count} incidencias</div></div>
        <svg viewBox="0 0 24 24" fill="none" width="16" height="16"><path d="M9 18l6-6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </div>`;
    }).join('')}
  `;
  resultsEl.classList.remove('hidden');
}
function hideSearchResults() {
  document.getElementById('search-results').classList.add('hidden');
  const inp = document.getElementById('global-search');
  if (inp) inp.value = '';
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('#global-search') && !e.target.closest('#search-results')) hideSearchResults();
});

// ════════════════════
// BADGES
// ════════════════════
function updateBadges() {
  const count = DB.get(DB.KEYS.INCIDENTS).length;
  const el = document.getElementById('incidents-badge');
  if (el) el.textContent = count;

  const notifs = getNotifications();
  const unread = notifs.filter(n => !n.read).length;
  const nb = document.getElementById('notif-badge');
  const nd = document.getElementById('notif-dot');
  if (nb) nb.textContent = unread;
  if (nd) nd.classList.toggle('hidden', unread === 0);
}

// ════════════════════
// NOTIFICATIONS ENGINE
// ════════════════════
function getNotifications() {
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const students  = DB.get(DB.KEYS.STUDENTS);
  const read      = JSON.parse(localStorage.getItem('si_notif_read') || '[]');
  const notifs    = [];

  // 1. Grave incidents (last 7 days)
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 7);
  incidents.filter(i => i.severity === 'grave' && new Date(i.date) >= cutoff).forEach(i => {
    const s = DB.getById(DB.KEYS.STUDENTS, i.studentId);
    const tp= DB.getById(DB.KEYS.INC_TYPES, i.typeId);
    const id= `grave-${i.id}`;
    notifs.push({ id, type:'critical', icon:'🔴', title:`Incidencia Grave – ${s?.name||''} ${s?.lastname||''}`, body:`${tp?.name||'Incidencia'} · ${s?.course||''}${s?.section||''} · ${formatDate(i.date)}`, date:i.date, read:read.includes(id), studentId:i.studentId });
  });

  // 2. Reincidence alerts
  students.forEach(s => {
    const inc = incidents.filter(i => i.studentId === s.id);
    if (inc.length >= 5) {
      const id = `recinc-crit-${s.id}`;
      notifs.push({ id, type:'critical', icon:'🚨', title:`Situación Crítica – ${s.name} ${s.lastname}`, body:`${inc.length} incidencias registradas · Intervención urgente recomendada · ${s.course}${s.section}`, date: inc[inc.length-1]?.date || '', read:read.includes(id), studentId:s.id });
    } else if (inc.length >= 3) {
      const id = `recinc-warn-${s.id}`;
      notifs.push({ id, type:'warning', icon:'⚠️', title:`Reincidencia – ${s.name} ${s.lastname}`, body:`${inc.length} incidencias · Seguimiento recomendado · ${s.course}${s.section}`, date: inc[inc.length-1]?.date || '', read:read.includes(id), studentId:s.id });
    }
  });

  // Sort by date desc
  notifs.sort((a,b) => new Date(b.date) - new Date(a.date));
  return notifs;
}

function markNotifRead(id) {
  const read = JSON.parse(localStorage.getItem('si_notif_read') || '[]');
  if (!read.includes(id)) read.push(id);
  localStorage.setItem('si_notif_read', JSON.stringify(read));
  updateBadges();
}
function markAllNotifRead() {
  const notifs = getNotifications();
  const ids = notifs.map(n => n.id);
  localStorage.setItem('si_notif_read', JSON.stringify(ids));
  updateBadges();
  renderNotifications();
}

function renderNotifications() {
  const notifs = getNotifications();
  const unread = notifs.filter(n => !n.read);
  const container = document.getElementById('section-notifications');

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:22px;flex-wrap:wrap;gap:12px">
      <div>
        <h2 style="font-family:'Sora',sans-serif;font-weight:800;font-size:1.3rem;color:var(--gray-900)">🔔 Centro de Notificaciones</h2>
        <p style="color:var(--gray-500);font-size:0.88rem;margin-top:4px">${notifs.length} alertas · ${unread.length} sin leer</p>
      </div>
      ${unread.length > 0 ? `<button class="btn-action secondary" onclick="markAllNotifRead()">✓ Marcar todas como leídas</button>` : ''}
    </div>

    ${notifs.length === 0 ? `<div class="empty-state"><div class="es-icon">✅</div><h4>Sin notificaciones</h4><p>Todo está bajo control. No hay alertas activas.</p></div>` : `
    <div style="display:flex;flex-direction:column;gap:10px">
      ${notifs.map(n => `
        <div class="notif-card ${n.type} ${n.read ? 'read' : ''}" onclick="markNotifRead('${n.id}')">
          <div class="nc-icon">${n.icon}</div>
          <div class="nc-body">
            <div class="nc-title">${n.title} ${!n.read ? '<span class="nc-new">Nuevo</span>' : ''}</div>
            <div class="nc-text">${n.body}</div>
            ${n.date ? `<div class="nc-date">${formatDate(n.date)}</div>` : ''}
          </div>
          <div class="nc-actions">
            ${n.studentId ? `<button class="tbl-btn view" onclick="event.stopPropagation();openStudentProfile(${n.studentId})">Ver estudiante</button>` : ''}
          </div>
        </div>
      `).join('')}
    </div>`}
  `;
}

// Auto-show notification toast on new grave incidents
function checkNewIncidentNotifications(inc) {
  if (inc.severity === 'grave') {
    const s = DB.getById(DB.KEYS.STUDENTS, inc.studentId);
    showToast(`🔴 Incidencia grave registrada – ${s?.name||''} ${s?.lastname||''}`, 'error');
  }
  const allInc = DB.get(DB.KEYS.INCIDENTS).filter(i => i.studentId === inc.studentId);
  if (allInc.length === 3) {
    const s = DB.getById(DB.KEYS.STUDENTS, inc.studentId);
    showToast(`⚠️ Alerta: ${s?.name||''} acumula ${allInc.length} incidencias`, 'warning');
  } else if (allInc.length >= 5 && allInc.length % 1 === 0) {
    const s = DB.getById(DB.KEYS.STUDENTS, inc.studentId);
    showToast(`🚨 CRÍTICO: ${s?.name||''} ${s?.lastname||''} – ${allInc.length} incidencias. Intervención urgente.`, 'error');
  }
  updateBadges();
}

// ════════════════════
// DASHBOARD
// ════════════════════
function renderDashboard() {
  const students  = DB.get(DB.KEYS.STUDENTS);
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const conduct   = incidents.filter(i => i.category === 'conductual');
  const academic  = incidents.filter(i => i.category === 'academica');
  const graves    = incidents.filter(i => i.severity === 'grave');
  const alerts    = getRecurrenceAlerts();
  const notifs    = getNotifications().filter(n => !n.read);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 18 ? 'Buenas tardes' : 'Buenas noches';

  document.getElementById('section-dashboard').innerHTML = `
    <div class="dash-welcome">
      <h2>${greeting}, ${currentUser.name.split(' ')[0]} 👋</h2>
      <p>Aquí tienes el resumen de actividad escolar del sistema.</p>
    </div>

    ${notifs.length > 0 ? `
    <div class="dash-notif-banner" onclick="showSection('notifications',document.querySelector('[onclick*=notifications]'))">
      <span class="dnb-icon">🔔</span>
      <span>Tienes <strong>${notifs.length} notificación${notifs.length>1?'es':''}</strong> sin leer – ${notifs[0]?.title||''}</span>
      <span class="dnb-action">Ver →</span>
    </div>` : ''}

    <div class="stats-grid">
      <div class="stat-card blue"><div class="sc-icon">👥</div><div class="sc-value">${students.length}</div><div class="sc-label">Estudiantes Registrados</div><div class="sc-trend">↑ Activos este período</div></div>
      <div class="stat-card yellow"><div class="sc-icon">📋</div><div class="sc-value">${incidents.length}</div><div class="sc-label">Total Incidencias</div><div class="sc-trend" style="color:var(--yellow-mid)">📊 Este ciclo escolar</div></div>
      <div class="stat-card red"><div class="sc-icon">⚠️</div><div class="sc-value">${graves.length}</div><div class="sc-label">Incidencias Graves</div><div class="sc-trend">Requieren atención</div></div>
      <div class="stat-card green"><div class="sc-icon">📈</div><div class="sc-value">${alerts.length}</div><div class="sc-label">Estudiantes en Alerta</div><div class="sc-trend" style="color:var(--green)">Reincidencias detectadas</div></div>
    </div>

    <div class="charts-grid">
      <div class="chart-card"><h3>📊 Incidencias por Mes</h3><div style="height:220px"><canvas id="chartMonthly"></canvas></div></div>
      <div class="chart-card"><h3>🍩 Conductual vs Académico</h3><div style="height:220px"><canvas id="chartDonut"></canvas></div></div>
    </div>

    <div class="charts-grid">
      <div class="chart-card"><h3>📚 Incidencias por Tipo</h3><div style="height:220px"><canvas id="chartTypes"></canvas></div></div>
      <div class="chart-card"><h3>🏫 Incidencias por Curso</h3><div style="height:220px"><canvas id="chartCourse"></canvas></div></div>
    </div>

    ${alerts.length > 0 ? `
    <div class="alerts-section">
      <h3>🚨 Alertas de Reincidencia</h3>
      ${alerts.slice(0,5).map(a => `
        <div class="alert-item ${a.count >= 5 ? 'critical' : 'warning'}">
          <div class="alert-icon">${a.count >= 5 ? '🔴' : '🟡'}</div>
          <div class="alert-text">
            <strong>${a.student.name} ${a.student.lastname} – ${a.student.course}° ${a.student.section}</strong>
            <span>${a.count} incidencias registradas. ${a.count >= 5 ? 'Situación crítica – requiere intervención.' : 'Seguimiento recomendado.'}</span>
          </div>
          <button class="tbl-btn view" onclick="openStudentProfile(${a.student.id})">Ver</button>
        </div>`).join('')}
    </div>` : ''}

    <div class="table-card">
      <div class="table-header">
        <h3>📝 Incidencias Recientes</h3>
        <button class="btn-action primary" onclick="showSection('incidents',document.querySelector('[onclick*=incidents]'))">Ver todas</button>
      </div>
      <div style="overflow-x:auto">
      <table class="data-table">
        <thead><tr><th>Estudiante</th><th>Tipo</th><th>Categoría</th><th>Gravedad</th><th>Fecha</th></tr></thead>
        <tbody>
          ${incidents.slice(-8).reverse().map(inc => {
            const st = DB.getById(DB.KEYS.STUDENTS, inc.studentId);
            const tp = DB.getById(DB.KEYS.INC_TYPES, inc.typeId);
            return `<tr>
              <td><div class="avatar-cell"><div class="av-circle" style="background:${avatarColor(inc.studentId)}">${st?st.name[0]+st.lastname[0]:'?'}</div><div><div class="av-name">${st?st.name+' '+st.lastname:'N/A'}</div><div class="av-sub">${inc.course}${inc.section}</div></div></div></td>
              <td>${tp?tp.name:'N/A'}</td>
              <td><span class="badge ${inc.category==='conductual'?'badge-blue':'badge-yellow'}">${inc.category}</span></td>
              <td>${severityBadge(inc.severity)}</td>
              <td>${formatDate(inc.date)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      </div>
    </div>
  `;
  setTimeout(() => {
    buildChartMonthly(incidents, 'chartMonthly');
    buildChartDonut(conduct.length, academic.length, 'chartDonut');
    buildChartTypes(incidents, 'chartTypes');
    buildChartCourse(incidents, 'chartCourse');
  }, 60);
}

// ════════════════════
// STUDENTS
// ════════════════════
function renderStudents(fc='', fs='', fq='') {
  const students  = DB.get(DB.KEYS.STUDENTS);
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const canEdit = ['admin','administrador'].includes(currentUser.role);
  const courses   = [...new Set(students.map(s=>s.course))].sort();
  const sections  = [...new Set(students.map(s=>s.section))].sort();

  let list = students.filter(s => {
    const match = `${s.name} ${s.lastname} ${s.enrollment}`.toLowerCase().includes(fq.toLowerCase());
    return match && (!fc || s.course===fc) && (!fs || s.section===fs);
  });

  document.getElementById('section-students').innerHTML = `
    <div class="table-card">
      <div class="table-header">
        <h3>👥 Estudiantes (${list.length})</h3>
        <div class="table-header-actions">
          ${canEdit ? `<button class="btn-action primary" onclick="openStudentForm()">+ Nuevo estudiante</button>` : ''}
        </div>
      </div>
      <div class="filter-bar">
        <input type="text" placeholder="🔍 Buscar nombre o matrícula..." value="${fq}" oninput="renderStudents('${fc}','${fs}',this.value)" style="flex:1;min-width:180px"/>
        <select onchange="renderStudents(this.value,'${fs}','${fq}')">
          <option value="">Todos los cursos</option>
          ${courses.map(c=>`<option ${c===fc?'selected':''}>${c}</option>`).join('')}
        </select>
        <select onchange="renderStudents('${fc}',this.value,'${fq}')">
          <option value="">Todas las secciones</option>
          ${sections.map(s=>`<option ${s===fs?'selected':''}>${s}</option>`).join('')}
        </select>
      </div>
      ${list.length===0 ? `<div class="empty-state"><div class="es-icon">👤</div><h4>No se encontraron estudiantes</h4><p>Intenta cambiar los filtros o registra un nuevo estudiante.</p></div>` : `
      <div style="overflow-x:auto">
      <table class="data-table">
        <thead><tr><th>Estudiante</th><th>Matrícula</th><th>Curso</th><th>Sección</th><th>Incidencias</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>
          ${list.map(s => {
            const inc   = incidents.filter(i=>i.studentId===s.id);
            const grav  = inc.filter(i=>i.severity==='grave').length;
            const status= inc.length===0?'Normal':grav>0?'Crítico':inc.length>=3?'Alerta':'Seguimiento';
            const stBadge= {Normal:'badge-green',Alerta:'badge-orange',Seguimiento:'badge-orange',Crítico:'badge-red'}[status];
            return `<tr>
              <td><div class="avatar-cell"><div class="av-circle" style="background:${avatarColor(s.id)}">${s.name[0]}${s.lastname[0]}</div><div><div class="av-name">${s.name} ${s.lastname}</div></div></div></td>
              <td>${s.enrollment}</td><td>${s.course}</td><td>${s.section}</td>
              <td><span class="badge ${inc.length===0?'badge-green':grav>0?'badge-red':'badge-orange'}">${inc.length} total${grav>0?` · ${grav} graves`:''}</span></td>
              <td><span class="badge ${stBadge}">${status}</span></td>
              <td><div class="table-actions">
                <button class="tbl-btn view" onclick="openStudentProfile(${s.id})">Ver</button>
                ${canEdit?`<button class="tbl-btn edit" onclick="openStudentForm(${s.id})">Editar</button><button class="tbl-btn delete" onclick="deleteStudent(${s.id})">Eliminar</button>`:''}
              </div></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      </div>`}
    </div>`;
}

function openStudentForm(id=null) {
  const s = id ? DB.getById(DB.KEYS.STUDENTS,id) : null;
  openModal(id?'Editar Estudiante':'Nuevo Estudiante', `
    <div class="form-row">
      <div class="form-group"><label>Nombre *</label><input id="sf-name" value="${s?.name||''}" placeholder="Nombre"/></div>
      <div class="form-group"><label>Apellido *</label><input id="sf-lastname" value="${s?.lastname||''}" placeholder="Apellido"/></div>
    </div>
    <div class="form-group"><label>Matrícula *</label><input id="sf-enrollment" value="${s?.enrollment||''}" placeholder="Ej: 2024-001"/></div>
    <div class="form-row">
      <div class="form-group"><label>Curso *</label><select id="sf-course">${['7°','8°','9°','10°','11°','12°'].map(c=>`<option ${s?.course===c?'selected':''}>${c}</option>`).join('')}</select></div>
      <div class="form-group"><label>Sección *</label><select id="sf-section">${['A','B','C','D'].map(sec=>`<option ${s?.section===sec?'selected':''}>${sec}</option>`).join('')}</select></div>
    </div>
    <div class="form-actions">
      <button class="btn-cancel" onclick="closeModal()">Cancelar</button>
      <button class="btn-submit" onclick="saveStudent(${id||'null'})">Guardar</button>
    </div>`);
}

function saveStudent(id) {
  const name=document.getElementById('sf-name').value.trim();
  const lastname=document.getElementById('sf-lastname').value.trim();
  const enrollment=document.getElementById('sf-enrollment').value.trim();
  const course=document.getElementById('sf-course').value;
  const section=document.getElementById('sf-section').value;
  if(!name||!lastname||!enrollment){showToast('Completa todos los campos','error');return;}
  DB.save(DB.KEYS.STUDENTS,{id:id||DB.nextId(DB.KEYS.STUDENTS),name,lastname,enrollment,course,section,createdAt:id?(DB.getById(DB.KEYS.STUDENTS,id)?.createdAt||todayStr()):todayStr()});
  closeModal(); showToast(id?'Estudiante actualizado ✓':'Estudiante registrado ✓','success'); renderStudents();
}

function deleteStudent(id) {
  if(!confirm('¿Eliminar este estudiante y todas sus incidencias?'))return;
  DB.delete(DB.KEYS.STUDENTS,id);
  const rest=DB.get(DB.KEYS.INCIDENTS).filter(i=>i.studentId!==id);
  DB.set(DB.KEYS.INCIDENTS,rest);
  showToast('Estudiante eliminado','success'); updateBadges(); renderStudents();
}

function openStudentProfile(id) {
  const s  = DB.getById(DB.KEYS.STUDENTS,id);
  if(!s) return;
  const inc  = DB.get(DB.KEYS.INCIDENTS).filter(i=>i.studentId===id);
  const types= DB.get(DB.KEYS.INC_TYPES);
  openModal('Perfil del Estudiante', `
    <div class="student-profile">
      <div class="sp-header">
        <div class="sp-av">${s.name[0]}${s.lastname[0]}</div>
        <div class="sp-name"><h3>${s.name} ${s.lastname}</h3><p>Mat: ${s.enrollment} · ${s.course} Sección ${s.section}</p></div>
      </div>
      <div class="sp-body">
        <div class="sp-info-grid">
          <div class="sp-info-item"><small>Total incidencias</small><span>${inc.length}</span></div>
          <div class="sp-info-item"><small>Incidencias graves</small><span style="color:var(--red-mid)">${inc.filter(i=>i.severity==='grave').length}</span></div>
          <div class="sp-info-item"><small>Conductuales</small><span>${inc.filter(i=>i.category==='conductual').length}</span></div>
          <div class="sp-info-item"><small>Académicas</small><span>${inc.filter(i=>i.category==='academica').length}</span></div>
        </div>
        ${inc.length>=3?`<div class="alert-item ${inc.length>=5?'critical':'warning'}" style="margin-bottom:16px">
          <div class="alert-icon">${inc.length>=5?'🔴':'⚠️'}</div>
          <div class="alert-text"><strong>Alerta de reincidencia</strong><span>Este estudiante tiene ${inc.length} incidencias. ${inc.length>=5?'Intervención inmediata recomendada.':'Seguimiento recomendado.'}</span></div>
        </div>`:''}
        ${inc.length>0?`<div class="sp-incidents"><h4>Historial de Incidencias</h4>
          ${inc.slice().reverse().map(i=>{const tp=types.find(t=>t.id===i.typeId);return`<div class="sp-inc-item">
            <div class="sp-inc-icon">${i.category==='conductual'?'🔵':'📚'}</div>
            <div class="sp-inc-info"><strong>${tp?.name||i.category} – ${severityText(i.severity)}</strong><span>${i.description}</span><span style="display:block;margin-top:2px;color:var(--gray-400);font-size:0.7rem">${formatDate(i.date)}</span></div>
            ${severityBadge(i.severity)}
          </div>`;}).join('')}
        </div>` : `<div class="empty-state"><div class="es-icon">✅</div><h4>Sin incidencias</h4><p>Este estudiante no tiene incidencias.</p></div>`}
        <div class="form-actions" style="border-top:1px solid var(--gray-200);padding-top:16px;margin-top:16px">
          <button class="btn-action secondary" onclick="printStudentReport(${id})">📄 Generar Reporte</button>
          ${['admin','docente'].includes(currentUser.role)?`<button class="btn-submit" onclick="closeModal();setTimeout(()=>openIncidentFormFor(${id}),200)">+ Registrar Incidencia</button>`:''}
        </div>
      </div>
    </div>`);
}

// ════════════════════
// INCIDENTS
// ════════════════════
function renderIncidents(fcat='', fsev='', fq='') {
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const canCreate = ['admin','administrador','docente'].includes(currentUser.role);

  let list = incidents.filter(i => {
    const st = DB.getById(DB.KEYS.STUDENTS,i.studentId);
    const tp = DB.getById(DB.KEYS.INC_TYPES,i.typeId);
    return (`${st?.name||''} ${st?.lastname||''} ${tp?.name||''}`.toLowerCase().includes(fq.toLowerCase()))
      && (!fcat || i.category===fcat) && (!fsev || i.severity===fsev);
  }).slice().reverse();

  document.getElementById('section-incidents').innerHTML = `
    <div class="table-card">
      <div class="table-header">
        <h3>📋 Incidencias (${list.length})</h3>
        <div class="table-header-actions">
          ${canCreate?`<button class="btn-action primary" onclick="openIncidentForm()">+ Registrar incidencia</button>`:''}
        </div>
      </div>
      <div class="filter-bar">
        <input type="text" placeholder="🔍 Buscar estudiante o tipo..." value="${fq}" oninput="renderIncidents('${fcat}','${fsev}',this.value)" style="flex:1;min-width:180px"/>
        <select onchange="renderIncidents(this.value,'${fsev}','${fq}')">
          <option value="">Todas las categorías</option>
          <option value="conductual" ${fcat==='conductual'?'selected':''}>Conductual</option>
          <option value="academica"  ${fcat==='academica'?'selected':''}>Académica</option>
        </select>
        <select onchange="renderIncidents('${fcat}',this.value,'${fq}')">
          <option value="">Todas las gravedades</option>
          <option value="leve"     ${fsev==='leve'?'selected':''}>Leve</option>
          <option value="moderada" ${fsev==='moderada'?'selected':''}>Moderada</option>
          <option value="grave"    ${fsev==='grave'?'selected':''}>Grave</option>
        </select>
      </div>
      ${list.length===0?`<div class="empty-state"><div class="es-icon">📋</div><h4>No hay incidencias</h4><p>Usa los filtros o registra una nueva.</p></div>`:`
      <div style="overflow-x:auto">
      <table class="data-table">
        <thead><tr><th>Estudiante</th><th>Tipo</th><th>Categoría</th><th>Gravedad</th><th>Descripción</th><th>Fecha</th><th>Acciones</th></tr></thead>
        <tbody>
          ${list.map(inc=>{
            const st=DB.getById(DB.KEYS.STUDENTS,inc.studentId);
            const tp=DB.getById(DB.KEYS.INC_TYPES,inc.typeId);
            return`<tr>
              <td><div class="avatar-cell"><div class="av-circle" style="background:${avatarColor(inc.studentId)}">${st?st.name[0]+st.lastname[0]:'?'}</div><div><div class="av-name">${st?st.name+' '+st.lastname:'N/A'}</div><div class="av-sub">${inc.course}${inc.section}</div></div></div></td>
              <td>${tp?.name||'N/A'}</td>
              <td><span class="badge ${inc.category==='conductual'?'badge-blue':'badge-yellow'}">${inc.category}</span></td>
              <td>${severityBadge(inc.severity)}</td>
              <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${inc.description}">${inc.description}</td>
              <td>${formatDate(inc.date)}</td>
              <td><div class="table-actions">
                <button class="tbl-btn view" onclick="openIncidentDetail(${inc.id})">Ver</button>
                ${['admin','administrador'].includes(currentUser.role)?`<button class="tbl-btn edit" onclick="openEditIncident(${inc.id})">Editar</button><button class="tbl-btn delete" onclick="deleteIncident(${inc.id})">Eliminar</button>`:''}
              </div></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
      </div>`}
    </div>`;
}

function openIncidentFormFor(studentId) {
  openIncidentForm(studentId);
}

function openIncidentForm(preStudentId=null) {
  const students= DB.get(DB.KEYS.STUDENTS);
  const types   = DB.get(DB.KEYS.INC_TYPES);
  openModal('Registrar Incidencia', `
    <div class="form-group"><label>Estudiante *</label>
      <select id="if-student" onchange="autofillCourse()">
        <option value="">-- Seleccionar estudiante --</option>
        ${students.map(s=>`<option value="${s.id}" ${preStudentId===s.id?'selected':''}>${s.name} ${s.lastname} – ${s.course}${s.section}</option>`).join('')}
      </select>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Curso</label><input id="if-course" placeholder="Auto" readonly/></div>
      <div class="form-group"><label>Sección</label><input id="if-section" placeholder="Auto" readonly/></div>
    </div>
    <div class="form-row">
      <div class="form-group"><label>Categoría *</label><select id="if-cat" onchange="updateIncidentTypes()"><option value="conductual">Conductual</option><option value="academica">Académica</option></select></div>
      <div class="form-group"><label>Tipo *</label><select id="if-type"></select></div>
    </div>
    <div class="form-group"><label>Gravedad *</label>
      <select id="if-severity"><option value="leve">🟢 Leve</option><option value="moderada">🟡 Moderada</option><option value="grave">🔴 Grave</option></select>
    </div>
    <div class="form-group"><label>Descripción *</label><textarea id="if-desc" rows="3" placeholder="Describe la incidencia..."></textarea></div>
    <div class="form-group"><label>Fecha *</label><input type="date" id="if-date" value="${todayStr()}"/></div>
    <div class="form-actions">
      <button class="btn-cancel" onclick="closeModal()">Cancelar</button>
      <button class="btn-submit" onclick="saveIncident()">Guardar incidencia</button>
    </div>`);
  updateIncidentTypes();
  if (preStudentId) {
    const s = DB.getById(DB.KEYS.STUDENTS, preStudentId);
    if(s){document.getElementById('if-course').value=s.course;document.getElementById('if-section').value=s.section;}
  }
}

function autofillCourse() {
  const s = DB.getById(DB.KEYS.STUDENTS, parseInt(document.getElementById('if-student').value));
  if(s){document.getElementById('if-course').value=s.course;document.getElementById('if-section').value=s.section;}
}
function updateIncidentTypes() {
  const cat=document.getElementById('if-cat')?.value;
  const types=DB.get(DB.KEYS.INC_TYPES).filter(t=>t.category===cat);
  const sel=document.getElementById('if-type');
  if(sel) sel.innerHTML=types.map(t=>`<option value="${t.id}">${t.name}</option>`).join('');
}
async function saveIncident() {
  const id_estudiante = parseInt(document.getElementById('if-student').value);
  const id_tipo       = parseInt(document.getElementById('if-type').value);
  const gravedad      = document.getElementById('if-severity').value;
  const descripcion   = document.getElementById('if-desc').value.trim();
  const fecha         = document.getElementById('if-date').value;

  if (!id_estudiante || !id_tipo || !descripcion || !fecha) {
    showToast('Completa todos los campos', 'error');
    return;
  }

  const usuario = JSON.parse(localStorage.getItem('usuario'));
  const id_usuario = usuario?.id || null;

  const res = await apiCreateIncidencia({ id_estudiante, id_usuario, id_tipo, descripcion, gravedad, fecha });

  if (res.mensaje) {
    closeModal();
    showToast('Incidencia registrada ✓', 'success');
    renderIncidenciasBackend();
  } else {
    showToast('Error: ' + (res.error || 'No se pudo guardar'), 'error');
  }
}
function openIncidentDetail(id) {
  const inc=DB.getById(DB.KEYS.INCIDENTS,id);
  if(!inc)return;
  const st=DB.getById(DB.KEYS.STUDENTS,inc.studentId);
  const tp=DB.getById(DB.KEYS.INC_TYPES,inc.typeId);
  const rep=DB.get(DB.KEYS.USERS).find(u=>u.id===inc.reportedBy);
  openModal('Detalle de Incidencia',`
    <div class="sp-info-grid">
      <div class="sp-info-item"><small>Estudiante</small><span>${st?st.name+' '+st.lastname:'N/A'}</span></div>
      <div class="sp-info-item"><small>Matrícula</small><span>${st?.enrollment||'N/A'}</span></div>
      <div class="sp-info-item"><small>Curso / Sección</small><span>${inc.course} ${inc.section}</span></div>
      <div class="sp-info-item"><small>Tipo</small><span>${tp?.name||'N/A'}</span></div>
      <div class="sp-info-item"><small>Categoría</small><span style="text-transform:capitalize">${inc.category}</span></div>
      <div class="sp-info-item"><small>Gravedad</small><span>${severityText(inc.severity)}</span></div>
      <div class="sp-info-item"><small>Fecha</small><span>${formatDate(inc.date)}</span></div>
      <div class="sp-info-item"><small>Reportado por</small><span>${rep?.name||'N/A'}</span></div>
    </div>
    <div class="form-group" style="margin-top:16px"><label>Descripción completa</label>
      <div style="background:var(--gray-50);padding:14px;border-radius:var(--radius-sm);font-size:0.88rem;color:var(--gray-700);line-height:1.6">${inc.description}</div>
    </div>`);
}
function deleteIncident(id) {
  if(!confirm('¿Eliminar esta incidencia?'))return;
  DB.delete(DB.KEYS.INCIDENTS,id); showToast('Incidencia eliminada','success'); updateBadges(); renderIncidents();
}
function openEditIncident(id) {
  const inc = DB.getById(DB.KEYS.INCIDENTS, id);
  if (!inc) return;
  openModal('Editar Incidencia', `
    <div class="form-group">
      <label>Gravedad *</label>
      <select id="edit-severity">
        <option value="leve" ${inc.severity==='leve'?'selected':''}>🟢 Leve</option>
        <option value="moderada" ${inc.severity==='moderada'?'selected':''}>🟡 Moderada</option>
        <option value="grave" ${inc.severity==='grave'?'selected':''}>🔴 Grave</option>
      </select>
    </div>
    <div class="form-group">
      <label>Descripción *</label>
      <textarea id="edit-desc" rows="3">${inc.description}</textarea>
    </div>
    <div class="form-group">
      <label>Fecha *</label>
      <input type="date" id="edit-date" value="${inc.date}"/>
    </div>
    <div class="form-actions">
      <button class="btn-cancel" onclick="closeModal()">Cancelar</button>
      <button class="btn-submit" onclick="saveEditIncident(${id})">Guardar cambios</button>
    </div>
  `);
}

function saveEditIncident(id) {
  const inc = DB.getById(DB.KEYS.INCIDENTS, id);
  if (!inc) return;
  inc.severity    = document.getElementById('edit-severity').value;
  inc.description = document.getElementById('edit-desc').value.trim();
  inc.date        = document.getElementById('edit-date').value;
  if (!inc.description || !inc.date) { showToast('Completa todos los campos', 'error'); return; }
  DB.save(DB.KEYS.INCIDENTS, inc);
  closeModal();
  showToast('Incidencia actualizada ✓', 'success');
  renderIncidents();
}

// ════════════════════
// REPORTS – Two full reports
// ════════════════════
function renderReports() {
  document.getElementById('section-reports').innerHTML = `
    <div style="margin-bottom:24px">
      <h2 style="font-family:'Sora',sans-serif;font-weight:800;font-size:1.3rem;color:var(--gray-900)">📄 Reportes Automáticos</h2>
      <p style="color:var(--gray-500);font-size:0.88rem;margin-top:4px">Selecciona el tipo de reporte que deseas generar.</p>
    </div>
    <div class="report-type-cards">
      <div class="rtc active" id="rtc-student" onclick="switchReportTab('student')">
        <div class="rtc-icon">👤</div>
        <div><h3>Reporte por Estudiante</h3><p>Historial completo, frecuencia y observaciones personalizadas</p></div>
      </div>
      <div class="rtc" id="rtc-course" onclick="switchReportTab('course')">
        <div class="rtc-icon">🏫</div>
        <div><h3>Reporte por Curso/Sección</h3><p>Incidencias del curso, tipos de faltas y estudiantes más reportados</p></div>
      </div>
    </div>
    <div id="report-student-section"></div>
    <div id="report-course-section" class="hidden"></div>
  `;
  renderStudentReport();
}

function switchReportTab(tab) {
  document.getElementById('rtc-student').classList.toggle('active', tab==='student');
  document.getElementById('rtc-course').classList.toggle('active', tab==='course');
  document.getElementById('report-student-section').classList.toggle('hidden', tab!=='student');
  document.getElementById('report-course-section').classList.toggle('hidden', tab!=='course');
  if (tab==='student') renderStudentReport();
  else renderCourseReport();
}

function renderStudentReport() {
  const students  = DB.get(DB.KEYS.STUDENTS);
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const types     = DB.get(DB.KEYS.INC_TYPES);

  const topStudents = students.map(s=>({
    student:s, inc:incidents.filter(i=>i.studentId===s.id)
  })).sort((a,b)=>b.inc.length-a.inc.length);

  document.getElementById('report-student-section').innerHTML = `
    <div class="table-card" style="margin-top:20px">
      <div class="table-header">
        <h3>📊 Reporte por Estudiante</h3>
        <div class="table-header-actions">
          <div class="filter-bar" style="padding:0;background:none;border:none">
            <input type="text" id="rep-student-search" placeholder="🔍 Buscar estudiante..." oninput="filterStudentReport(this.value)" style="min-width:200px"/>
          </div>
          <button class="btn-action secondary" onclick="exportarReporteEstudiantePDF()">📄 Exportar PDF</button>
        </div>
      </div>
      <div id="rep-student-list">
        ${topStudents.map(({student:s,inc}) => {
          const cond=inc.filter(i=>i.category==='conductual').length;
          const acad=inc.filter(i=>i.category==='academica').length;
          const grav=inc.filter(i=>i.severity==='grave').length;
          const freq=inc.length===0?'Sin incidencias':inc.length>=5?'Frecuente':inc.length>=3?'Moderada':'Baja';
          const freqColor={  'Sin incidencias':'badge-green','Baja':'badge-green','Moderada':'badge-orange','Frecuente':'badge-red' }[freq];
          return`<div class="rep-student-row" id="rep-row-${s.id}">
            <div class="rsr-header" onclick="toggleRepRow(${s.id})">
              <div class="avatar-cell">
                <div class="av-circle" style="background:${avatarColor(s.id)}">${s.name[0]}${s.lastname[0]}</div>
                <div><div class="av-name">${s.name} ${s.lastname}</div><div class="av-sub">${s.course}${s.section} · Mat: ${s.enrollment}</div></div>
              </div>
              <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
                <span class="badge ${freqColor}">${freq}</span>
                <span class="badge badge-blue">${inc.length} incidencias</span>
                ${grav>0?`<span class="badge badge-red">${grav} graves</span>`:''}
              </div>
              <svg class="rsr-arrow" viewBox="0 0 24 24" fill="none" width="18" height="18"><path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
            <div class="rsr-body hidden" id="rsr-body-${s.id}">
              <div class="rsr-stats">
                <div class="rsr-stat blue"><strong>${cond}</strong><small>Conductuales</small></div>
                <div class="rsr-stat yellow"><strong>${acad}</strong><small>Académicas</small></div>
                <div class="rsr-stat red"><strong>${grav}</strong><small>Graves</small></div>
                <div class="rsr-stat green"><strong>${inc.filter(i=>i.severity==='leve').length}</strong><small>Leves</small></div>
              </div>
              ${inc.length>0?`
              <div class="rsr-table-wrap">
                <table class="data-table" style="margin-top:0">
                  <thead><tr><th>Fecha</th><th>Tipo</th><th>Categoría</th><th>Gravedad</th><th>Descripción</th></tr></thead>
                  <tbody>
                    ${inc.slice().reverse().map(i=>{const tp=types.find(t=>t.id===i.typeId);return`<tr>
                      <td>${formatDate(i.date)}</td>
                      <td>${tp?.name||'N/A'}</td>
                      <td><span class="badge ${i.category==='conductual'?'badge-blue':'badge-yellow'}">${i.category}</span></td>
                      <td>${severityBadge(i.severity)}</td>
                      <td>${i.description}</td>
                    </tr>`;}).join('')}
                  </tbody>
                </table>
              </div>
              <div class="rsr-obs">
                <label>📝 Observaciones del Orientador</label>
                <textarea id="obs-${s.id}" rows="2" placeholder="Escribe observaciones para este estudiante..." style="width:100%;margin-top:8px">${getObs(s.id)}</textarea>
                <button class="btn-action primary" style="margin-top:8px" onclick="saveObs(${s.id})">Guardar observación</button>
              </div>`:`<div class="empty-state" style="padding:30px"><div class="es-icon">✅</div><h4>Sin incidencias</h4><p>Este estudiante no tiene registros.</p></div>`}
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
}

function toggleRepRow(id) {
  const body = document.getElementById(`rsr-body-${id}`);
  const arrow = document.querySelector(`#rep-row-${id} .rsr-arrow`);
  body.classList.toggle('hidden');
  if(arrow) arrow.style.transform = body.classList.contains('hidden') ? '' : 'rotate(180deg)';
}

function filterStudentReport(val) {
  document.querySelectorAll('.rep-student-row').forEach(row => {
    const text = row.querySelector('.av-name')?.textContent || '';
    row.style.display = text.toLowerCase().includes(val.toLowerCase()) ? '' : 'none';
  });
}

function getObs(studentId) {
  const obs = JSON.parse(localStorage.getItem('si_obs')||'{}');
  return obs[studentId] || '';
}
function saveObs(studentId) {
  const val = document.getElementById(`obs-${studentId}`)?.value||'';
  const obs = JSON.parse(localStorage.getItem('si_obs')||'{}');
  obs[studentId] = val;
  localStorage.setItem('si_obs', JSON.stringify(obs));
  showToast('Observación guardada ✓','success');
}

function renderCourseReport() {
  const students  = DB.get(DB.KEYS.STUDENTS);
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const types     = DB.get(DB.KEYS.INC_TYPES);

  const courses = [...new Set(students.map(s=>`${s.course}${s.section}`))].sort();

  document.getElementById('report-course-section').innerHTML = `
    <div style="margin-top:20px">
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:20px;flex-wrap:wrap">
        <label style="font-weight:700;font-size:0.9rem">Filtrar por curso:</label>
        <select id="course-filter" onchange="renderCourseDetail(this.value)" style="padding:9px 14px;border-radius:var(--radius-sm);border:2px solid var(--gray-200);font-size:0.88rem">
          <option value="all">Todos los cursos</option>
          ${courses.map(c=>`<option>${c}</option>`).join('')}
        </select>
        <button class="btn-action secondary" onclick="exportarReporteCursoPDF()">📄 Exportar PDF</button>
      </div>
      <div id="course-report-content"></div>
    </div>`;
  renderCourseDetail('all');
}

function renderCourseDetail(filter) {
  const students  = DB.get(DB.KEYS.STUDENTS);
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const types     = DB.get(DB.KEYS.INC_TYPES);

  const courses = filter==='all'
    ? [...new Set(students.map(s=>`${s.course}${s.section}`))].sort()
    : [filter];

  document.getElementById('course-report-content').innerHTML = courses.map(cs => {
    const courseStudents = students.filter(s=>`${s.course}${s.section}`===cs);
    const courseInc      = incidents.filter(i=>i.course===cs.slice(0,-1)&&i.section===cs.slice(-1));
    const cond=courseInc.filter(i=>i.category==='conductual').length;
    const acad=courseInc.filter(i=>i.category==='academica').length;

    // Type breakdown
    const typeCount = types.map(t=>({name:t.name,count:courseInc.filter(i=>i.typeId===t.id).length})).filter(t=>t.count>0).sort((a,b)=>b.count-a.count);

    // Top students in course
    const topStudents = courseStudents.map(s=>({
      student:s, count:incidents.filter(i=>i.studentId===s.id).length
    })).sort((a,b)=>b.count-a.count).filter(s=>s.count>0).slice(0,5);

    return `<div class="course-report-card">
      <div class="crc-header">
        <h3>🏫 Curso ${cs}</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="badge badge-blue">${courseStudents.length} estudiantes</span>
          <span class="badge badge-yellow">${courseInc.length} incidencias</span>
        </div>
      </div>
      <div class="crc-body">
        <div class="crc-stats">
          <div class="crc-stat blue"><strong>${cond}</strong><small>Conductuales</small></div>
          <div class="crc-stat yellow"><strong>${acad}</strong><small>Académicas</small></div>
          <div class="crc-stat red"><strong>${courseInc.filter(i=>i.severity==='grave').length}</strong><small>Graves</small></div>
          <div class="crc-stat green"><strong>${courseStudents.length-topStudents.length}</strong><small>Sin incidencias</small></div>
        </div>
        <div class="crc-two-col">
          <div>
            <h4>📋 Tipos de incidencias</h4>
            ${typeCount.length===0?'<p style="color:var(--gray-500);font-size:0.85rem">Sin incidencias registradas</p>':typeCount.map(t=>`
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
                <span style="flex:1;font-size:0.85rem;font-weight:600">${t.name}</span>
                <div class="progress-bar" style="width:80px"><div class="progress-fill" style="width:${Math.round((t.count/courseInc.length)*100)}%;background:var(--blue-main)"></div></div>
                <span class="badge badge-blue">${t.count}</span>
              </div>`).join('')}
          </div>
          <div>
            <h4>🏆 Estudiantes más reportados</h4>
            ${topStudents.length===0?'<p style="color:var(--gray-500);font-size:0.85rem">Ninguno en este curso</p>':topStudents.map((ts,idx)=>`
              <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
                <span style="font-weight:800;color:${idx===0?'var(--red-mid)':'var(--gray-500)'};width:18px">#${idx+1}</span>
                <div class="av-circle" style="background:${avatarColor(ts.student.id)};width:28px;height:28px;font-size:0.7rem">${ts.student.name[0]}${ts.student.lastname[0]}</div>
                <span style="flex:1;font-size:0.85rem;font-weight:700">${ts.student.name} ${ts.student.lastname}</span>
                <span class="badge ${ts.count>=4?'badge-red':ts.count>=2?'badge-orange':'badge-green'}">${ts.count}</span>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ════════════════════
// RECURRENCE
// ════════════════════
function renderRecurrence() {
  const alerts = getRecurrenceAlerts();
  document.getElementById('section-recurrence').innerHTML = `
    <div style="margin-bottom:22px">
      <h2 style="font-family:'Sora',sans-serif;font-weight:800;font-size:1.3rem;color:var(--gray-900)">🔁 Análisis de Reincidencias</h2>
      <p style="color:var(--gray-500);font-size:0.88rem;margin-top:4px">Estudiantes con patrones que requieren atención especial.</p>
    </div>
    <div class="stats-grid" style="margin-bottom:24px">
      <div class="stat-card red"><div class="sc-icon">🔴</div><div class="sc-value">${alerts.filter(a=>a.count>=5).length}</div><div class="sc-label">Situación Crítica (≥5)</div></div>
      <div class="stat-card yellow"><div class="sc-icon">🟡</div><div class="sc-value">${alerts.filter(a=>a.count>=3&&a.count<5).length}</div><div class="sc-label">Seguimiento (3-4)</div></div>
      <div class="stat-card green"><div class="sc-icon">🟢</div><div class="sc-value">${DB.get(DB.KEYS.STUDENTS).length-alerts.length}</div><div class="sc-label">Sin Alertas</div></div>
    </div>
    ${alerts.length===0?`<div class="empty-state"><div class="es-icon">✅</div><h4>¡Sin reincidencias detectadas!</h4><p>Todos los estudiantes están dentro del umbral normal.</p></div>`:`
    <div class="recurrence-cards">
      ${alerts.map(a=>{
        const pct=Math.min((a.count/8)*100,100);
        const crit=a.count>=5;
        return`<div class="rec-card ${crit?'critical':'warning'}">
          <div class="rec-header">
            <div class="rec-av" style="background:${avatarColor(a.student.id)}">${a.student.name[0]}${a.student.lastname[0]}</div>
            <div class="rec-name"><h4>${a.student.name} ${a.student.lastname}</h4><p>${a.student.course}° Sección ${a.student.section} · ${a.student.enrollment}</p></div>
            <div class="rec-count"><strong>${a.count}</strong><small>incidencias</small></div>
          </div>
          <div class="rec-bar"><div class="rec-fill" style="width:${pct}%;background:${crit?'var(--red-mid)':'var(--yellow-mid)'}"></div></div>
          <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
            <span class="badge badge-blue">${a.conductuales} conduct.</span>
            <span class="badge badge-yellow">${a.academicas} acad.</span>
            ${a.graves>0?`<span class="badge badge-red">${a.graves} graves</span>`:''}
          </div>
          <div class="rec-alert ${crit?'crit':'warn'}">${crit?'🔴 Situación crítica – Intervención inmediata recomendada.':'⚠️ Requiere seguimiento – Notificar orientador y familia.'}</div>
          <div style="display:flex;gap:8px;margin-top:12px">
            <button class="btn-action secondary" style="flex:1;justify-content:center;padding:8px;font-size:0.8rem" onclick="openStudentProfile(${a.student.id})">Ver perfil</button>
          </div>
        </div>`;
      }).join('')}
    </div>`}`;
}

function getRecurrenceAlerts() {
  const students = DB.get(DB.KEYS.STUDENTS);
  const incidents= DB.get(DB.KEYS.INCIDENTS);
  return students.map(s=>{
    const inc=incidents.filter(i=>i.studentId===s.id);
    return{student:s,count:inc.length,conductuales:inc.filter(i=>i.category==='conductual').length,academicas:inc.filter(i=>i.category==='academica').length,graves:inc.filter(i=>i.severity==='grave').length};
  }).filter(a=>a.count>=3).sort((a,b)=>b.count-a.count);
}

// ════════════════════
// USERS
// ════════════════════
function renderUsers() {
  if(currentUser.role!=='admin'){document.getElementById('section-users').innerHTML='<div class="empty-state"><div class="es-icon">🔒</div><h4>Acceso restringido</h4><p>Solo administradores.</p></div>';return;}
  const users=DB.get(DB.KEYS.USERS);
  document.getElementById('section-users').innerHTML=`
    <div class="table-card">
      <div class="table-header"><h3>👤 Gestión de Usuarios (${users.length})</h3><button class="btn-action primary" onclick="openUserForm()">+ Nuevo usuario</button></div>
      <div style="overflow-x:auto">
      <table class="data-table">
        <thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Email</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>
          ${users.map(u=>`<tr>
            <td><div class="avatar-cell"><div class="av-circle" style="background:${avatarColor(u.id)}">${u.avatar}</div><div class="av-name">${u.username}</div></div></td>
            <td>${u.name}</td>
            <td><span class="badge ${u.role==='admin'?'badge-blue':u.role==='docente'?'badge-yellow':'badge-green'}">${roleName(u.role)}</span></td>
            <td>${u.email}</td>
            <td><span class="badge ${u.active?'badge-green':'badge-red'}">${u.active?'Activo':'Inactivo'}</span></td>
            <td><div class="table-actions">
              <button class="tbl-btn edit" onclick="openUserForm(${u.id})">Editar</button>
              ${u.id!==currentUser.id?`<button class="tbl-btn delete" onclick="deleteUser(${u.id})">Eliminar</button>`:''}
            </div></td>
          </tr>`).join('')}
        </tbody>
      </table>
      </div>
    </div>`;
}

function openUserForm(id=null) {
  const u=id?DB.getById(DB.KEYS.USERS,id):null;
  openModal(id?'Editar Usuario':'Nuevo Usuario',`
    <div class="form-row">
      <div class="form-group"><label>Nombre *</label><input id="uf-name" value="${u?.name||''}" placeholder="Nombre completo"/></div>
      <div class="form-group"><label>Usuario *</label><input id="uf-username" value="${u?.username||''}" placeholder="usuario"/></div>
    </div>
    <div class="form-group"><label>Email *</label><input id="uf-email" type="email" value="${u?.email||''}" placeholder="correo@escuela.edu"/></div>
    <div class="form-row">
      <div class="form-group"><label>Rol *</label><select id="uf-role">${['admin','docente','orientador'].map(r=>`<option value="${r}" ${u?.role===r?'selected':''}>${roleName(r)}</option>`).join('')}</select></div>
      <div class="form-group"><label>${id?'Nueva contraseña (vacío = sin cambio)':'Contraseña *'}</label><input id="uf-pass" type="password" placeholder="••••••••"/></div>
    </div>
    <div class="form-group"><label>Estado</label><select id="uf-active"><option value="true" ${u?.active!==false?'selected':''}>Activo</option><option value="false" ${u?.active===false?'selected':''}>Inactivo</option></select></div>
    <div class="form-actions"><button class="btn-cancel" onclick="closeModal()">Cancelar</button><button class="btn-submit" onclick="saveUser(${id||'null'})">Guardar</button></div>`);
}
function saveUser(id) {
  const name=document.getElementById('uf-name').value.trim();
  const username=document.getElementById('uf-username').value.trim();
  const email=document.getElementById('uf-email').value.trim();
  const role=document.getElementById('uf-role').value;
  const pass=document.getElementById('uf-pass').value;
  const active=document.getElementById('uf-active').value==='true';
  if(!name||!username||!email){showToast('Completa los campos obligatorios','error');return;}
  if(!id&&!pass){showToast('La contraseña es obligatoria','error');return;}
  const existing=id?DB.getById(DB.KEYS.USERS,id):null;
  DB.save(DB.KEYS.USERS,{id:id||DB.nextId(DB.KEYS.USERS),name,username,email,role,active,password:pass||existing?.password||'',avatar:name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()});
  closeModal(); showToast(id?'Usuario actualizado ✓':'Usuario creado ✓','success'); renderUsers();
}
function deleteUser(id) {
  if(!confirm('¿Eliminar este usuario?'))return;
  DB.delete(DB.KEYS.USERS,id); showToast('Usuario eliminado','success'); renderUsers();
}

// ════════════════════
// PRINT REPORT (Student)
// ════════════════════
function printStudentReport(studentId) {
  const s  = DB.getById(DB.KEYS.STUDENTS, studentId);
  const inc= DB.get(DB.KEYS.INCIDENTS).filter(i=>i.studentId===studentId);
  const types = DB.get(DB.KEYS.INC_TYPES);
  const obs = getObs(studentId);

  const win = window.open('','_blank','width=800,height=600');
  win.document.write(`<!DOCTYPE html><html><head><title>Reporte – ${s.name} ${s.lastname}</title>
  <style>body{font-family:Arial,sans-serif;padding:40px;color:#212121}h1{color:#1565C0;border-bottom:3px solid #1565C0;padding-bottom:10px}table{width:100%;border-collapse:collapse;margin-top:20px}th{background:#1565C0;color:#fff;padding:10px;text-align:left;font-size:13px}td{padding:9px 10px;border-bottom:1px solid #eee;font-size:13px}tr:hover td{background:#f5f5f5}.badge{padding:3px 10px;border-radius:20px;font-size:12px;font-weight:bold}.grave{background:#FFEBEE;color:#C62828}.moderada{background:#FFF3E0;color:#E65100}.leve{background:#E8F5E9;color:#2E7D32}.obs{background:#E3F2FD;padding:16px;border-radius:8px;margin-top:20px}.stat-row{display:flex;gap:20px;margin:20px 0}.stat-box{flex:1;background:#f5f5f5;padding:16px;border-radius:8px;text-align:center}.stat-box strong{display:block;font-size:2rem;color:#1565C0}.footer{margin-top:40px;color:#999;font-size:12px;border-top:1px solid #eee;padding-top:16px}@media print{body{padding:20px}}</style>
  </head><body>
  <h1>📊 Reporte de Estudiante – School Insight</h1>
  <p><strong>Generado el:</strong> ${new Date().toLocaleDateString('es-DO',{day:'2-digit',month:'long',year:'numeric'})}</p>
  <h2>${s.name} ${s.lastname}</h2>
  <p><strong>Matrícula:</strong> ${s.enrollment} &nbsp;|&nbsp; <strong>Curso:</strong> ${s.course} – Sección ${s.section}</p>
  <div class="stat-row">
    <div class="stat-box"><strong>${inc.length}</strong>Total</div>
    <div class="stat-box"><strong>${inc.filter(i=>i.category==='conductual').length}</strong>Conductuales</div>
    <div class="stat-box"><strong>${inc.filter(i=>i.category==='academica').length}</strong>Académicas</div>
    <div class="stat-box"><strong>${inc.filter(i=>i.severity==='grave').length}</strong>Graves</div>
  </div>
  ${inc.length>0?`
  <h3>Historial de Incidencias</h3>
  <table><thead><tr><th>Fecha</th><th>Tipo</th><th>Categoría</th><th>Gravedad</th><th>Descripción</th></tr></thead><tbody>
    ${inc.slice().reverse().map(i=>{const tp=types.find(t=>t.id===i.typeId);return`<tr><td>${new Date(i.date+'T12:00:00').toLocaleDateString('es-DO')}</td><td>${tp?.name||'N/A'}</td><td>${i.category}</td><td class="${i.severity}">${i.severity}</td><td>${i.description}</td></tr>`;}).join('')}
  </tbody></table>`:'<p>Sin incidencias registradas.</p>'}
  ${obs?`<div class="obs"><strong>📝 Observaciones:</strong><p>${obs}</p></div>`:''}
  <div class="footer">School Insight – Sistema de Gestión Escolar Inteligente · ${new Date().getFullYear()}</div>
  <script>window.onload=()=>window.print();</script>
  </body></html>`);
  win.document.close();
  closeModal();
}

// ════════════════════
// MODAL
// ════════════════════
function openModal(title,body) {
  document.getElementById('modal-title').textContent=title;
  document.getElementById('modal-body').innerHTML=body;
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.body.style.overflow='hidden';
}
function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.body.style.overflow='';
}

// ════════════════════
// CHARTS
// ════════════════════
function destroyAllCharts() {
  Object.values(chartsInstances).forEach(c=>{try{c.destroy();}catch(e){}});
  chartsInstances={};
}
function buildChartMonthly(incidents,id) {
  const ctx=document.getElementById(id); if(!ctx) return;
  const months=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  const cond=Array(12).fill(0), acad=Array(12).fill(0);
  incidents.forEach(i=>{const m=new Date(i.date+'T12:00:00').getMonth();i.category==='conductual'?cond[m]++:acad[m]++;});
  chartsInstances[id]=new Chart(ctx,{type:'bar',data:{labels:months,datasets:[{label:'Conductual',data:cond,backgroundColor:'rgba(21,101,192,0.75)',borderRadius:5,borderWidth:0},{label:'Académica',data:acad,backgroundColor:'rgba(249,168,37,0.75)',borderRadius:5,borderWidth:0}]},options:{plugins:{legend:{position:'bottom'}},scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true,ticks:{stepSize:1}}},responsive:true,maintainAspectRatio:false}});
}
function buildChartDonut(cond,acad,id) {
  const ctx=document.getElementById(id); if(!ctx) return;
  chartsInstances[id]=new Chart(ctx,{type:'doughnut',data:{labels:['Conductual','Académica'],datasets:[{data:[cond,acad],backgroundColor:['#1565C0','#F9A825'],borderWidth:0,hoverOffset:8}]},options:{plugins:{legend:{position:'bottom'}},responsive:true,maintainAspectRatio:false,cutout:'68%'}});
}
function buildChartTypes(incidents,id) {
  const ctx=document.getElementById(id); if(!ctx) return;
  const types=DB.get(DB.KEYS.INC_TYPES);
  const counts=types.map(t=>incidents.filter(i=>i.typeId===t.id).length);
  chartsInstances[id]=new Chart(ctx,{type:'bar',data:{labels:types.map(t=>t.name.length>18?t.name.slice(0,16)+'…':t.name),datasets:[{data:counts,backgroundColor:['#1565C0','#1976D2','#E53935','#F9A825','#43A047','#00ACC1','#8E24AA','#E53935'],borderRadius:5,borderWidth:0}]},options:{indexAxis:'y',plugins:{legend:{display:false}},scales:{x:{beginAtZero:true,ticks:{stepSize:1}}},responsive:true,maintainAspectRatio:false}});
}
function buildChartCourse(incidents,id) {
  const ctx=document.getElementById(id); if(!ctx) return;
  const courses=['7°A','7°B','8°A','8°B','9°A','9°B','10°A','10°B'];
  const counts=courses.map(c=>{const [course,section]=c.split(/(?=[A-Z])/);return incidents.filter(i=>i.course===course&&i.section===section).length;});
  chartsInstances[id]=new Chart(ctx,{type:'bar',data:{labels:courses,datasets:[{label:'Incidencias',data:counts,backgroundColor:['#1565C0','#1976D2','#F9A825','#E65100','#E53935','#C62828','#43A047','#2E7D32'],borderRadius:5,borderWidth:0}]},options:{plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,ticks:{stepSize:1}}},responsive:true,maintainAspectRatio:false}});
}

// ════════════════════
// UTILITIES
// ════════════════════
function todayStr() { return new Date().toISOString().split('T')[0]; }
function formatDate(d) {
  if(!d) return 'N/A';
  return new Date(d+'T12:00:00').toLocaleDateString('es-DO',{day:'2-digit',month:'short',year:'numeric'});
}
const COLORS=['#1565C0','#1976D2','#2E7D32','#43A047','#C62828','#F9A825','#6A1B9A','#00838F','#0277BD','#558B2F'];
function avatarColor(id){return COLORS[(id-1)%COLORS.length];}
function roleName(r){return{admin:'Administrador',docente:'Docente',orientador:'Orientador/Psicólogo'}[r]||r;}
function severityBadge(s){const m={leve:'badge-green',moderada:'badge-orange',grave:'badge-red'};return`<span class="badge ${m[s]||'badge-blue'}">${severityText(s)}</span>`;}
function severityText(s){return{leve:'🟢 Leve',moderada:'🟡 Moderada',grave:'🔴 Grave'}[s]||s;}

function showToast(msg,type='') {
  const container = document.getElementById('toast-container');
  const t=document.createElement('div');
  t.className=`toast ${type}`;
  t.innerHTML=`<span>${type==='success'?'✓':type==='error'?'✕':type==='warning'?'⚠':'ℹ'}</span> ${msg}`;
  container.appendChild(t);
 setTimeout(()=>{t.style.animation='slideOut 0.3s ease forwards';setTimeout(()=>t.remove(),300);},3500);
}

// ── INCIDENCIAS DESDE BACKEND REAL ──

  // ── INCIDENCIAS DESDE BACKEND REAL ──
async function renderIncidenciasBackend() {
  console.log('TOKEN:', localStorage.getItem('token'));
  container.innerHTML = `<div style="padding:40px;text-align:center;color:var(--gray-500)">⏳ Cargando incidencias...</div>`;

  try {
    const data = await apiGetIncidencias();

    if (!Array.isArray(data) || data.length === 0) {
      container.innerHTML = `
    <div class="empty-state">
      <div class="es-icon">📋</div>
      <h4>No hay incidencias registradas</h4>
      <p>Registra la primera incidencia usando el botón de abajo.</p>
      <button class="btn-action primary" onclick="openIncidentForm()" style="margin-top:20px">+ Registrar incidencia</button>
    </div>`;
      return;
    }

    container.innerHTML = `
      <div class="table-card">
        <div class="table-header">
          <h3>📋 Incidencias (${data.length})</h3>
          <button class="btn-action primary" onclick="openIncidentForm()">+ Registrar incidencia</button>
        </div>
        <div style="overflow-x:auto">
        <table class="data-table">
          <thead><tr>
            <th>Estudiante</th>
            <th>Tipo</th>
            <th>Categoría</th>
            <th>Gravedad</th>
            <th>Descripción</th>
            <th>Fecha</th>
            <th>Acciones</th>
          </tr></thead>
          <tbody>
            ${data.map(inc => `<tr>
              <td><div class="avatar-cell">
                <div class="av-circle" style="background:var(--blue-main)">${inc.estudiante ? inc.estudiante[0] : '?'}</div>
                <div class="av-name">${inc.estudiante || 'N/A'}</div>
              </div></td>
              <td>${inc.tipo || 'N/A'}</td>
              <td><span class="badge ${inc.categoria === 'conductual' ? 'badge-blue' : 'badge-yellow'}">${inc.categoria || ''}</span></td>
              <td>${severityBadge(inc.gravedad)}</td>
              <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${inc.descripcion}</td>
              <td>${formatDate(inc.fecha)}</td>
              <td><div class="table-actions">
                <button class="tbl-btn edit" onclick="editarIncidenciaBackend(${inc.id_incidencia})">Editar</button>
                <button class="tbl-btn delete" onclick="eliminarIncidenciaBackend(${inc.id_incidencia})">Eliminar</button>
              </div></td>
            </tr>`).join('')}
          </tbody>
        </table>
        </div>
      </div>`;
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">❌</div><h4>Error al cargar incidencias</h4><p>${err.message}</p></div>`;
  }
}

async function eliminarIncidenciaBackend(id) {
  if (!confirm('¿Eliminar esta incidencia?')) return;
  const res = await apiDeleteIncidencia(id);
  if (res.mensaje) {
    showToast('Incidencia eliminada ✓', 'success');
    renderIncidenciasBackend();
  } else {
    showToast('Error al eliminar', 'error');
  }
}
async function editarIncidenciaBackend(id) {
  openModal('Editar Incidencia', `
    <div class="form-group">
      <label>Gravedad *</label>
      <select id="edit-severity">
        <option value="leve">🟢 Leve</option>
        <option value="moderada">🟡 Moderada</option>
        <option value="grave">🔴 Grave</option>
      </select>
    </div>
    <div class="form-group">
      <label>Descripción *</label>
      <textarea id="edit-desc" rows="3" placeholder="Descripción de la incidencia..."></textarea>
    </div>
    <div class="form-group">
      <label>Fecha *</label>
      <input type="date" id="edit-date" value="${todayStr()}"/>
    </div>
    <div class="form-actions">
      <button class="btn-cancel" onclick="closeModal()">Cancelar</button>
      <button class="btn-submit" onclick="guardarEdicionBackend(${id})">Guardar cambios</button>
    </div>
  `);
}

async function guardarEdicionBackend(id) {
  const gravedad    = document.getElementById('edit-severity').value;
  const descripcion = document.getElementById('edit-desc').value.trim();
  const fecha       = document.getElementById('edit-date').value;

  if (!descripcion || !fecha) {
    showToast('Completa todos los campos', 'error');
    return;
  }

  const res = await apiUpdateIncidencia(id, { id_tipo: 1, descripcion, gravedad, fecha });

  if (res.mensaje) {
    closeModal();
    showToast('Incidencia actualizada ✓', 'success');
    renderIncidenciasBackend();
  } else {
    showToast('Error al actualizar: ' + (res.error || ''), 'error');
  }
}
async function renderDashboardBackend() {
  const container = document.getElementById('section-dashboard');
  container.innerHTML = `<div style="padding:40px;text-align:center;color:var(--gray-500)">⏳ Cargando estadísticas...</div>`;

  try {
    const stats = await apiGetEstadisticas();
    window._lastStats = stats;

    const students  = DB.get(DB.KEYS.STUDENTS);
    const incidents = DB.get(DB.KEYS.INCIDENTS);
    const alerts    = getRecurrenceAlerts();
    const notifs    = getNotifications().filter(n => !n.read);
    const hour      = new Date().getHours();
    const greeting  = hour < 12 ? 'Buenos días' : hour < 18 ? 'Buenas tardes' : 'Buenas noches';

    container.innerHTML = `
      <div class="dash-welcome" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px">
        <div>
          <h2>${greeting}, ${currentUser.nombre || currentUser.name} 👋</h2>
          <p>Aquí tienes el resumen de actividad escolar del sistema.</p>
        </div>
        <button class="btn-action primary" onclick="exportarReportePDF()">📄 Exportar Reporte PDF</button>
      </div>

      ${notifs.length > 0 ? `
      <div class="dash-notif-banner" onclick="showSection('notifications',document.querySelector('[onclick*=notifications]'))">
        <span class="dnb-icon">🔔</span>
        <span>Tienes <strong>${notifs.length} notificación${notifs.length>1?'es':''}</strong> sin leer – ${notifs[0]?.title||''}</span>
        <span class="dnb-action">Ver →</span>
      </div>` : ''}

      <div class="stats-grid">
        <div class="stat-card blue"><div class="sc-icon">👥</div><div class="sc-value">${students.length}</div><div class="sc-label">Estudiantes Registrados</div><div class="sc-trend">↑ Activos este período</div></div>
        <div class="stat-card yellow"><div class="sc-icon">📋</div><div class="sc-value">${stats.totales.total_incidencias}</div><div class="sc-label">Total Incidencias (BD Real)</div><div class="sc-trend" style="color:var(--yellow-mid)">📊 Base de datos real</div></div>
        <div class="stat-card red"><div class="sc-icon">⚠️</div><div class="sc-value">${stats.totales.graves}</div><div class="sc-label">Incidencias Graves</div><div class="sc-trend">Requieren atención</div></div>
        <div class="stat-card green"><div class="sc-icon">📈</div><div class="sc-value">${alerts.length}</div><div class="sc-label">Estudiantes en Alerta</div><div class="sc-trend" style="color:var(--green)">Reincidencias detectadas</div></div>
      </div>

      <div class="charts-grid">
        <div class="chart-card"><h3>📊 Incidencias por Tipo</h3><div style="height:220px"><canvas id="chartTipo"></canvas></div></div>
        <div class="chart-card"><h3>🍩 Incidencias por Gravedad</h3><div style="height:220px"><canvas id="chartGravedad"></canvas></div></div>
      </div>

      <div class="charts-grid">
        <div class="chart-card"><h3>📅 Incidencias por Mes</h3><div style="height:220px"><canvas id="chartMes"></canvas></div></div>
        <div class="chart-card"><h3>🏆 Top Estudiantes con más Incidencias</h3><div style="height:220px"><canvas id="chartTop"></canvas></div></div>
      </div>

      ${alerts.length > 0 ? `
      <div class="alerts-section">
        <h3>🚨 Alertas de Reincidencia</h3>
        ${alerts.slice(0,5).map(a => `
          <div class="alert-item ${a.count >= 5 ? 'critical' : 'warning'}">
            <div class="alert-icon">${a.count >= 5 ? '🔴' : '🟡'}</div>
            <div class="alert-text">
              <strong>${a.student.name} ${a.student.lastname} – ${a.student.course}° ${a.student.section}</strong>
              <span>${a.count} incidencias registradas. ${a.count >= 5 ? 'Situación crítica – requiere intervención.' : 'Seguimiento recomendado.'}</span>
            </div>
            <button class="tbl-btn view" onclick="openStudentProfile(${a.student.id})">Ver</button>
          </div>`).join('')}
      </div>` : ''}

      <div class="table-card">
        <div class="table-header">
          <h3>📝 Incidencias Recientes (BD Real)</h3>
          <button class="btn-action primary" onclick="showSection('incidents',document.querySelector('[onclick*=incidents]'))">Ver todas</button>
        </div>
        <div style="overflow-x:auto">
        <table class="data-table">
          <thead><tr><th>Estudiante</th><th>Tipo</th><th>Categoría</th><th>Gravedad</th><th>Fecha</th></tr></thead>
          <tbody>
            ${(stats.incidentesRecientes||[]).slice(0,8).map(inc => `<tr>
              <td><div class="avatar-cell">
                <div class="av-circle" style="background:var(--blue-main)">${inc.estudiante?inc.estudiante[0]:'?'}</div>
                <div><div class="av-name">${inc.estudiante||'N/A'}</div></div>
              </div></td>
              <td>${inc.tipo||'N/A'}</td>
              <td><span class="badge ${inc.categoria==='conductual'?'badge-blue':'badge-yellow'}">${inc.categoria||''}</span></td>
              <td>${severityBadge(inc.gravedad)}</td>
              <td>${formatDate(inc.fecha)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
        </div>
      </div>
    `;

    // Gráfica por tipo
   setTimeout(() => {
  new Chart(document.getElementById('chartTipo'), {
    type: 'bar',
    data: {
      labels: stats.porTipo.map(d => d.tipo),
      datasets: [{ data: stats.porTipo.map(d => d.total), backgroundColor: ['#1565C0','#1976D2','#E53935','#F9A825','#43A047','#00ACC1','#8E24AA','#E53935'], borderRadius: 6, borderWidth: 0 }]
    },
    options: { plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}}, responsive:true, maintainAspectRatio:false }
  });

  new Chart(document.getElementById('chartGravedad'), {
    type: 'doughnut',
    data: {
      labels: stats.porGravedad.map(d => d.gravedad),
      datasets: [{ data: stats.porGravedad.map(d => d.total), backgroundColor: ['#43A047','#F9A825','#E53935'], borderWidth: 0 }]
    },
    options: { plugins:{legend:{position:'bottom'}}, responsive:true, maintainAspectRatio:false, cutout:'65%' }
  });

  new Chart(document.getElementById('chartMes'), {
    type: 'line',
    data: {
      labels: stats.porMes.map(d => d.nombre_mes),
      datasets: [{ label:'Incidencias', data: stats.porMes.map(d => d.total), borderColor:'#1565C0', backgroundColor:'rgba(21,101,192,0.1)', borderWidth:2.5, fill:true, tension:0.4, pointRadius:4 }]
    },
    options: { plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}}, responsive:true, maintainAspectRatio:false }
  });

  new Chart(document.getElementById('chartTop'), {
    type: 'bar',
    data: {
      labels: stats.topEstudiantes.map(d => d.estudiante),
      datasets: [{ data: stats.topEstudiantes.map(d => d.total), backgroundColor: ['#E53935','#F9A825','#1565C0','#43A047','#8E24AA'], borderRadius:6, borderWidth:0 }]
    },
    options: { indexAxis:'y', plugins:{legend:{display:false}}, scales:{x:{beginAtZero:true}}, responsive:true, maintainAspectRatio:false }
  });
}, 100);
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">❌</div><h4>Error al cargar estadísticas</h4><p>${err.message}</p></div>`;
  }
}
// ── EXPORTAR REPORTE PDF ──
function exportarReportePDF() {
  const stats = window._lastStats;
  if (!stats) { showToast('Primero carga el dashboard', 'error'); return; }

  const win = window.open('', '_blank', 'width=900,height=700');
  win.document.write(`<!DOCTYPE html><html><head>
    <title>Reporte School Insight</title>
    <style>
      body { font-family: Arial, sans-serif; padding: 40px; color: #212121; }
      h1 { color: #1565C0; border-bottom: 3px solid #1565C0; padding-bottom: 10px; }
      h2 { color: #1565C0; margin-top: 30px; }
      .stats { display: flex; gap: 20px; margin: 20px 0; }
      .stat-box { flex: 1; padding: 20px; border-radius: 10px; text-align: center; }
      .stat-box strong { display: block; font-size: 2.5rem; font-weight: 800; }
      .blue { background: #E3F2FD; color: #1565C0; }
      .red { background: #FFEBEE; color: #C62828; }
      .yellow { background: #FFFDE7; color: #F9A825; }
      .green { background: #E8F5E9; color: #2E7D32; }
      table { width: 100%; border-collapse: collapse; margin-top: 16px; }
      th { background: #1565C0; color: #fff; padding: 10px; text-align: left; }
      td { padding: 9px 10px; border-bottom: 1px solid #eee; }
      tr:hover td { background: #f5f5f5; }
      .footer { margin-top: 40px; color: #999; font-size: 12px; border-top: 1px solid #eee; padding-top: 16px; text-align: center; }
    </style>
  </head><body>
    <h1>📊 Reporte General – School Insight</h1>
    <p><strong>Fecha de generación:</strong> ${new Date().toLocaleDateString('es-DO', {day:'2-digit', month:'long', year:'numeric'})}</p>
    <p><strong>Generado por:</strong> ${currentUser.nombre || currentUser.name}</p>

    <h2>Resumen General</h2>
    <div class="stats">
      <div class="stat-box blue"><strong>${stats.totales.total_incidencias}</strong>Total Incidencias</div>
      <div class="stat-box red"><strong>${stats.totales.graves}</strong>Graves</div>
      <div class="stat-box yellow"><strong>${stats.totales.moderadas}</strong>Moderadas</div>
      <div class="stat-box green"><strong>${stats.totales.leves}</strong>Leves</div>
    </div>

    <h2>Incidencias por Tipo</h2>
    <table>
      <thead><tr><th>Tipo de Incidencia</th><th>Total</th></tr></thead>
      <tbody>
        ${stats.porTipo.map(d => `<tr><td>${d.tipo}</td><td>${d.total}</td></tr>`).join('')}
      </tbody>
    </table>

    <h2>Incidencias por Gravedad</h2>
    <table>
      <thead><tr><th>Gravedad</th><th>Total</th></tr></thead>
      <tbody>
        ${stats.porGravedad.map(d => `<tr><td style="text-transform:capitalize">${d.gravedad}</td><td>${d.total}</td></tr>`).join('')}
      </tbody>
    </table>

    <h2>Top 5 Estudiantes con más Incidencias</h2>
    <table>
      <thead><tr><th>#</th><th>Estudiante</th><th>Total Incidencias</th></tr></thead>
      <tbody>
        ${stats.topEstudiantes.map((d,i) => `<tr><td>#${i+1}</td><td>${d.estudiante}</td><td>${d.total}</td></tr>`).join('')}
      </tbody>
    </table>

    <h2>Incidencias por Mes</h2>
    <table>
      <thead><tr><th>Mes</th><th>Total</th></tr></thead>
      <tbody>
        ${stats.porMes.map(d => `<tr><td>${d.nombre_mes}</td><td>${d.total}</td></tr>`).join('')}
      </tbody>
    </table>

    <div class="footer">School Insight – Sistema de Gestión Escolar Inteligente · ${new Date().getFullYear()}</div>
    <script>window.onload = () => window.print();</script>
  </body></html>`);
  win.document.close();
}

function exportarReporteEstudiantePDF() {
  const win = window.open('', '_blank', 'width=900,height=700');
  const rows = document.querySelectorAll('#rep-student-list .rep-student-row');
  let html = `<!DOCTYPE html><html><head><title>Reporte por Estudiante</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 40px; color: #212121; }
    h1 { color: #1565C0; border-bottom: 3px solid #1565C0; padding-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th { background: #1565C0; color: #fff; padding: 10px; text-align: left; }
    td { padding: 9px 10px; border-bottom: 1px solid #eee; }
    .footer { margin-top: 40px; color: #999; font-size: 12px; text-align: center; }
  </style></head><body>
  <h1>📊 Reporte por Estudiante – School Insight</h1>
  <p><strong>Fecha:</strong> ${new Date().toLocaleDateString('es-DO', {day:'2-digit',month:'long',year:'numeric'})}</p>
  <table>
    <thead><tr><th>Estudiante</th><th>Curso</th><th>Matrícula</th><th>Incidencias</th><th>Frecuencia</th></tr></thead>
    <tbody>`;

  document.querySelectorAll('#rep-student-list .rsr-header').forEach(row => {
    const name = row.querySelector('.av-name')?.textContent || '';
    const sub  = row.querySelector('.av-sub')?.textContent || '';
    const badges = row.querySelectorAll('.badge');
    const freq = badges[0]?.textContent || '';
    const count = badges[1]?.textContent || '';
    html += `<tr><td>${name}</td><td>${sub}</td><td></td><td>${count}</td><td>${freq}</td></tr>`;
  });

  html += `</tbody></table>
  <div class="footer">School Insight – Sistema de Gestión Escolar Inteligente · ${new Date().getFullYear()}</div>
  <script>window.onload = () => window.print();</script>
  </body></html>`;

  win.document.write(html);
  win.document.close();
}

function exportarReporteCursoPDF() {
  const win = window.open('', '_blank', 'width=900,height=700');
  const students  = DB.get(DB.KEYS.STUDENTS);
  const incidents = DB.get(DB.KEYS.INCIDENTS);
  const courses = [...new Set(students.map(s=>`${s.course}${s.section}`))].sort();

  let html = `<!DOCTYPE html><html><head><title>Reporte por Curso</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 40px; color: #212121; }
    h1 { color: #1565C0; border-bottom: 3px solid #1565C0; padding-bottom: 10px; }
    h2 { color: #1565C0; margin-top: 30px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th { background: #1565C0; color: #fff; padding: 10px; text-align: left; }
    td { padding: 9px 10px; border-bottom: 1px solid #eee; }
    .footer { margin-top: 40px; color: #999; font-size: 12px; text-align: center; }
  </style></head><body>
  <h1>📊 Reporte por Curso/Sección – School Insight</h1>
  <p><strong>Fecha:</strong> ${new Date().toLocaleDateString('es-DO', {day:'2-digit',month:'long',year:'numeric'})}</p>`;

  courses.forEach(cs => {
    const courseStudents = students.filter(s=>`${s.course}${s.section}`===cs);
    const courseInc = incidents.filter(i=>i.course===cs.slice(0,-1)&&i.section===cs.slice(-1));
    const topStudents = courseStudents.map(s=>({
      student:s, count:incidents.filter(i=>i.studentId===s.id).length
    })).sort((a,b)=>b.count-a.count).filter(s=>s.count>0).slice(0,5);

    html += `<h2>🏫 Curso ${cs}</h2>
    <p>Estudiantes: ${courseStudents.length} · Incidencias: ${courseInc.length} · Graves: ${courseInc.filter(i=>i.severity==='grave').length}</p>
    <table>
      <thead><tr><th>#</th><th>Estudiante</th><th>Incidencias</th></tr></thead>
      <tbody>
        ${topStudents.map((ts,i)=>`<tr><td>#${i+1}</td><td>${ts.student.name} ${ts.student.lastname}</td><td>${ts.count}</td></tr>`).join('')}
      </tbody>
    </table>`;
  });

  html += `<div class="footer">School Insight · ${new Date().getFullYear()}</div>
  <script>window.onload = () => window.print();</script>
  </body></html>`;

  win.document.write(html);
  win.document.close();
}

