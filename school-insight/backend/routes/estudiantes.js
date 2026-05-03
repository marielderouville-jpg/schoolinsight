const express = require('express');
const router  = express.Router();
const db      = require('../config/db');

// GET /estudiantes - obtener todos
router.get('/', (req, res) => {
  db.query('SELECT * FROM estudiantes', (err, results) => {
    if (err) return res.status(500).json({ error: 'Error al obtener estudiantes' });
    res.json(results);
  });
});

// POST /estudiantes - crear estudiante
router.post('/', (req, res) => {
  const { nombre, apellido, matricula, id_curso, id_seccion } = req.body;
  db.query(
    'INSERT INTO estudiantes (nombre, apellido, matricula, id_curso, id_seccion) VALUES (?,?,?,?,?)',
    [nombre, apellido, matricula, id_curso, id_seccion],
    (err, result) => {
      if (err) return res.status(500).json({ error: 'Error al crear estudiante' });
      res.json({ mensaje: 'Estudiante registrado', id: result.insertId });
    }
  );
});

module.exports = router;