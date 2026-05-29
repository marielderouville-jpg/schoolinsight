const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');

// POST /usuarios — Crear usuario
router.post('/', async (req, res) => {
  const { nombre, apellido, rol, correo, contrasena } = req.body;

  if (!nombre || !correo || !contrasena) {
    return res.status(400).json({ error: 'Campos requeridos' });
  }

  try {
    const hash = await bcrypt.hash(contrasena, 10); // ← hashea la contraseña

    db.query(
      'INSERT INTO usuarios (nombre, apellido, rol, correo, contrasena) VALUES (?, ?, ?, ?, ?)',
      [nombre, apellido, rol, correo, hash],
      (err, result) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ mensaje: '✅ Usuario creado', id: result.insertId });
      }
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /usuarios — Listar usuarios
router.get('/', (req, res) => {
  db.query('SELECT id_usuario, nombre, apellido, rol, correo FROM usuarios', (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

module.exports = router;