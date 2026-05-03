const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');

router.post('/login', (req, res) => {
  const { correo, contrasena } = req.body;

  console.log("LOGIN BODY:", req.body);

  if (!correo || !contrasena) {
    return res.status(400).json({ error: 'Campos requeridos' });
  }

  // 🔍 SOLO buscar por correo
  db.query('SELECT * FROM usuarios WHERE correo = ?', [correo], async (err, results) => {
    if (err) return res.status(500).json({ error: err.message });

    if (results.length === 0) {
      return res.status(401).json({ error: 'Usuario no existe ❌' });
    }

    const usuario = results[0];

    console.log("HASH BD:", usuario.contrasena);

    // 🔐 comparar contraseña
    const match = await bcrypt.compare(contrasena, usuario.contrasena);

    if (match) {
      res.json({
        msg: 'Login exitoso ✅',
        usuario: {
          id: usuario.id_usuario,
          nombre: usuario.nombre,
          rol: usuario.rol
        }
      });
    } else {
      res.status(401).json({ error: 'Contraseña incorrecta ❌' });
    }
  });
});

module.exports = router;