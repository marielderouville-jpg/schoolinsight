/* ══════════════════════════════════════════
   SCHOOL INSIGHT – API.JS
   Conexión del frontend con el backend real
══════════════════════════════════════════ */

const API_URL = 'http://localhost:3000';

function getToken() {
  return localStorage.getItem('token');
}

// ── INCIDENCIAS ──

async function apiGetIncidencias() {
  const res = await fetch(`${API_URL}/incidencias`, {
    headers: { 'Authorization': `Bearer ${getToken()}` }
  });
  return res.json();
}

async function apiCreateIncidencia(data) {
  const res = await fetch(`${API_URL}/incidencias`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`
    },
    body: JSON.stringify(data)
  });
  return res.json();
}

async function apiUpdateIncidencia(id, data) {
  const res = await fetch(`${API_URL}/incidencias/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`
    },
    body: JSON.stringify(data)
  });
  return res.json();
}

async function apiDeleteIncidencia(id) {
  const res = await fetch(`${API_URL}/incidencias/${id}`, {
    method: 'DELETE',
    headers: { 'Authorization': `Bearer ${getToken()}` }
  });
  return res.json();
}

// ── ESTUDIANTES ──

async function apiGetEstudiantes() {
  const res = await fetch(`${API_URL}/estudiantes`, {
    headers: { 'Authorization': `Bearer ${getToken()}` }
  });
  return res.json();
}

// ── USUARIOS ──

async function apiGetUsuarios() {
  const res = await fetch(`${API_URL}/usuarios`, {
    headers: { 'Authorization': `Bearer ${getToken()}` }
  });
  return res.json();
}

async function apiCreateUsuario(data) {
  const res = await fetch(`${API_URL}/usuarios`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`
    },
    body: JSON.stringify(data)
  });
  return res.json();
}

// ── ESTADISTICAS ──
async function apiGetEstadisticas() {
  const res = await fetch(`${API_URL}/estadisticas`, {
    headers: { 'Authorization': `Bearer ${getToken()}` }
  });
  return res.json();
}