/* ══════════════════════════════════════════
   SCHOOL INSIGHT – DATA LAYER
   Simulated database using LocalStorage
   Ready to swap for MySQL/Firebase/Supabase
══════════════════════════════════════════ */

const DB = {
  // ── Schema Keys ──
  KEYS: {
    USERS:     'si_users',
    STUDENTS:  'si_students',
    INCIDENTS: 'si_incidents',
    INC_TYPES: 'si_incident_types',
    SETTINGS:  'si_settings',
    SESSION:   'si_session',
  },

  // ── Initialize with seed data if empty ──
  init() {
    if (!localStorage.getItem(this.KEYS.USERS)) {
      localStorage.setItem(this.KEYS.USERS, JSON.stringify(SEED_USERS));
    }
    if (!localStorage.getItem(this.KEYS.STUDENTS)) {
      localStorage.setItem(this.KEYS.STUDENTS, JSON.stringify(SEED_STUDENTS));
    }
    if (!localStorage.getItem(this.KEYS.INCIDENTS)) {
      localStorage.setItem(this.KEYS.INCIDENTS, JSON.stringify(SEED_INCIDENTS));
    }
    if (!localStorage.getItem(this.KEYS.INC_TYPES)) {
      localStorage.setItem(this.KEYS.INC_TYPES, JSON.stringify(SEED_INC_TYPES));
    }
  },

  // ── Generic CRUD ──
  get(key)       { return JSON.parse(localStorage.getItem(key) || '[]'); },
  set(key, data) { localStorage.setItem(key, JSON.stringify(data)); },
  getById(key, id) { return this.get(key).find(i => i.id === id) || null; },
  save(key, item) {
    const arr = this.get(key);
    const idx = arr.findIndex(i => i.id === item.id);
    if (idx >= 0) arr[idx] = item;
    else arr.push(item);
    this.set(key, arr);
    return item;
  },
  delete(key, id) {
    const arr = this.get(key).filter(i => i.id !== id);
    this.set(key, arr);
  },

  // ── Helpers ──
  nextId(key) {
    const arr = this.get(key);
    return arr.length ? Math.max(...arr.map(i => i.id)) + 1 : 1;
  },

  // ── Auth ──
  getSession()  { return JSON.parse(localStorage.getItem(this.KEYS.SESSION) || 'null'); },
  setSession(u) { localStorage.setItem(this.KEYS.SESSION, JSON.stringify(u)); },
  clearSession(){ localStorage.removeItem(this.KEYS.SESSION); },
  login(username, password) {
    const users = this.get(this.KEYS.USERS);
    return users.find(u => u.username === username && u.password === password && u.active) || null;
  },
};

// ════════════════════
// SEED DATA
// ════════════════════

const SEED_USERS = [
  { id: 1, username: 'admin',      password: 'admin123',  name: 'Administrador',   role: 'admin',      email: 'admin@escuela.edu',       active: true,  avatar: 'AD' },
  { id: 2, username: 'docente',    password: 'doc123',    name: 'Prof. Ana Torres', role: 'docente',    email: 'ana.torres@escuela.edu',  active: true,  avatar: 'AT' },
  { id: 3, username: 'orientador', password: 'ori123',    name: 'Lic. Carlos Méndez', role: 'orientador', email: 'c.mendez@escuela.edu', active: true,  avatar: 'CM' },
  { id: 4, username: 'docente2',   password: 'doc456',    name: 'Prof. Rosa Lara',  role: 'docente',    email: 'r.lara@escuela.edu',      active: false, avatar: 'RL' },
];

const SEED_STUDENTS = [
  { id: 1,  name: 'Luis',     lastname: 'Sánchez',    enrollment: '2024-031', course: '9°',  section: 'A', createdAt: '2024-01-15' },
  { id: 2,  name: 'María',    lastname: 'Pérez',       enrollment: '2024-045', course: '8°',  section: 'B', createdAt: '2024-01-15' },
  { id: 3,  name: 'José',     lastname: 'Rodríguez',   enrollment: '2024-012', course: '10°', section: 'A', createdAt: '2024-01-15' },
  { id: 4,  name: 'Sofía',    lastname: 'Martínez',    enrollment: '2024-067', course: '9°',  section: 'B', createdAt: '2024-01-16' },
  { id: 5,  name: 'Diego',    lastname: 'García',      enrollment: '2024-089', course: '7°',  section: 'A', createdAt: '2024-01-16' },
  { id: 6,  name: 'Valentina',lastname: 'López',       enrollment: '2024-102', course: '10°', section: 'B', createdAt: '2024-01-17' },
  { id: 7,  name: 'Andrés',   lastname: 'Hernández',   enrollment: '2024-055', course: '8°',  section: 'A', createdAt: '2024-01-17' },
  { id: 8,  name: 'Camila',   lastname: 'González',    enrollment: '2024-078', course: '7°',  section: 'B', createdAt: '2024-01-18' },
  { id: 9,  name: 'Miguel',   lastname: 'Torres',      enrollment: '2024-033', course: '9°',  section: 'A', createdAt: '2024-01-18' },
  { id: 10, name: 'Isabella', lastname: 'Ramírez',     enrollment: '2024-091', course: '10°', section: 'A', createdAt: '2024-01-19' },
  { id: 11, name: 'Carlos',   lastname: 'Ruiz',        enrollment: '2024-044', course: '8°',  section: 'B', createdAt: '2024-01-19' },
  { id: 12, name: 'Ana',      lastname: 'García',      enrollment: '2024-066', course: '9°',  section: 'B', createdAt: '2024-01-20' },
];

const SEED_INC_TYPES = [
  { id: 1,  name: 'Indisciplina',             category: 'conductual',  description: 'Comportamiento disruptivo en clase' },
  { id: 2,  name: 'Falta de respeto',         category: 'conductual',  description: 'Actitud irrespetuosa a docentes o pares' },
  { id: 3,  name: 'Pelea',                    category: 'conductual',  description: 'Conflicto físico entre estudiantes' },
  { id: 4,  name: 'Uso indebido del celular', category: 'conductual',  description: 'Uso del dispositivo en horario de clase' },
  { id: 5,  name: 'Tarea no entregada',       category: 'academica',   description: 'Incumplimiento de asignación' },
  { id: 6,  name: 'Bajo rendimiento',         category: 'academica',   description: 'Notas por debajo del mínimo esperado' },
  { id: 7,  name: 'Ausencia injustificada',   category: 'academica',   description: 'Falta sin justificación documentada' },
  { id: 8,  name: 'Plagio',                   category: 'academica',   description: 'Copia o fraude académico' },
];

const today = new Date();
const d = (offset) => {
  const dt = new Date(today);
  dt.setDate(dt.getDate() - offset);
  return dt.toISOString().split('T')[0];
};

const SEED_INCIDENTS = [
  { id: 1,  studentId: 1,  typeId: 1, category: 'conductual', description: 'Interrumpió la clase repetidamente.', severity: 'leve',     date: d(2),  reportedBy: 2, course: '9°',  section: 'A' },
  { id: 2,  studentId: 1,  typeId: 4, category: 'conductual', description: 'Estaba usando el celular durante el examen.', severity: 'moderada', date: d(5),  reportedBy: 2, course: '9°',  section: 'A' },
  { id: 3,  studentId: 1,  typeId: 5, category: 'academica',  description: 'No entregó la tarea de matemáticas por tercera vez.', severity: 'moderada', date: d(8),  reportedBy: 2, course: '9°',  section: 'A' },
  { id: 4,  studentId: 12, typeId: 2, category: 'conductual', description: 'Faltó el respeto a la profesora de inglés.', severity: 'grave',    date: d(1),  reportedBy: 2, course: '9°',  section: 'B' },
  { id: 5,  studentId: 12, typeId: 3, category: 'conductual', description: 'Participó en una pelea durante el recreo.', severity: 'grave',    date: d(3),  reportedBy: 2, course: '9°',  section: 'B' },
  { id: 6,  studentId: 12, typeId: 1, category: 'conductual', description: 'Comportamiento disruptivo en laboratorio.', severity: 'moderada', date: d(10), reportedBy: 2, course: '9°',  section: 'B' },
  { id: 7,  studentId: 12, typeId: 6, category: 'academica',  description: 'Obtuvo 30/100 en el examen bimestral.', severity: 'grave',    date: d(12), reportedBy: 2, course: '9°',  section: 'B' },
  { id: 8,  studentId: 3,  typeId: 7, category: 'academica',  description: 'Ausente sin justificación 3 días consecutivos.', severity: 'moderada', date: d(4),  reportedBy: 2, course: '10°', section: 'A' },
  { id: 9,  studentId: 5,  typeId: 1, category: 'conductual', description: 'Indisciplina durante práctica deportiva.', severity: 'leve',     date: d(6),  reportedBy: 2, course: '7°',  section: 'A' },
  { id: 10, studentId: 7,  typeId: 8, category: 'academica',  description: 'Presentó trabajo copiado de internet sin citar.', severity: 'grave',    date: d(7),  reportedBy: 2, course: '8°',  section: 'A' },
  { id: 11, studentId: 9,  typeId: 5, category: 'academica',  description: 'Tarea de ciencias pendiente desde hace 2 semanas.', severity: 'leve',     date: d(9),  reportedBy: 2, course: '9°',  section: 'A' },
  { id: 12, studentId: 4,  typeId: 4, category: 'conductual', description: 'Celular sonó durante examen.', severity: 'leve',     date: d(11), reportedBy: 2, course: '9°',  section: 'B' },
  { id: 13, studentId: 6,  typeId: 6, category: 'academica',  description: 'Rendimiento bajo en química.', severity: 'moderada', date: d(14), reportedBy: 2, course: '10°', section: 'B' },
  { id: 14, studentId: 2,  typeId: 1, category: 'conductual', description: 'Interrumpió varios ejercicios de clase.', severity: 'leve',     date: d(15), reportedBy: 2, course: '8°',  section: 'B' },
  { id: 15, studentId: 11, typeId: 7, category: 'academica',  description: 'Faltó sin justificación al laboratorio.', severity: 'leve',     date: d(18), reportedBy: 2, course: '8°',  section: 'B' },
];