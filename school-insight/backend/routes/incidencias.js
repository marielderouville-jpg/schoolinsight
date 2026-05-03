const express = require('express');
const router  = express.Router();
const db      = require('../config/db');

// ── CREATE – POST /incidencias ──
router.post('/', (req, res) => {
  const { id_estudiante, id_usuario, id_tipo, descripcion, gravedad, fecha } = req.body;

  if (!id_estudiante || !id_tipo || !descripcion || !gravedad || !fecha) {
    return res.status(400).json({ error: 'Todos los campos son requeridos' });
  }

  db.query(
    'INSERT INTO incidencias (id_estudiante, id_usuario, id_tipo, descripcion, gravedad, fecha) VALUES (?,?,?,?,?,?)',
    [id_estudiante, id_usuario, id_tipo, descripcion, gravedad, fecha],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ mensaje: 'Incidencia registrada', id: result.insertId });
    }
  );
});

// ── READ – GET /incidencias ──
router.get('/', (req, res) => {
  const query = `
    SELECT 
      i.id_incidencia,
      CONCAT(e.nombre, ' ', e.apellido) AS estudiante,
      t.nombre_tipo AS tipo,
      t.categoria,
      i.descripcion,
      i.gravedad,
      i.fecha,
      CONCAT(u.nombre, ' ', u.apellido) AS registrado_por
    FROM incidencias i
    JOIN estudiantes e ON i.id_estudiante = e.id_estudiante
    JOIN tipos_incidencias t ON i.id_tipo = t.id_tipo
    LEFT JOIN usuarios u ON i.id_usuario = u.id_usuario
    ORDER BY i.fecha DESC
  `;
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// ── READ ONE – GET /incidencias/:id ──
router.get('/:id', (req, res) => {
  db.query(
    'SELECT * FROM incidencias WHERE id_incidencia = ?',
    [req.params.id],
    (err, results) => {
      if (err) return res.status(500).json({ error: err.message });
      if (results.length === 0) return res.status(404).json({ error: 'Incidencia no encontrada' });
      res.json(results[0]);
    }
  );
});

// ── UPDATE – PUT /incidencias/:id ──
router.put('/:id', (req, res) => {
  const { id_tipo, descripcion, gravedad, fecha } = req.body;

  db.query(
    'UPDATE incidencias SET id_tipo = ?, descripcion = ?, gravedad = ?, fecha = ? WHERE id_incidencia = ?',
    [id_tipo, descripcion, gravedad, fecha, req.params.id],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) return res.status(404).json({ error: 'Incidencia no encontrada' });
      res.json({ mensaje: 'Incidencia actualizada correctamente' });
    }
  );
});

// ── DELETE – DELETE /incidencias/:id ──
router.delete('/:id', (req, res) => {
  db.query(
    'DELETE FROM incidencias WHERE id_incidencia = ?',
    [req.params.id],
    (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      if (result.affectedRows === 0) return res.status(404).json({ error: 'Incidencia no encontrada' });
      res.json({ mensaje: 'Incidencia eliminada correctamente' });
    }
  );
});

module.exports = router;