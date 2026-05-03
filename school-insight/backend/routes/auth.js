const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');

router.post('/', (req, res) => {
  const { correo, contrasena } = req.body;

  console.log('Intento de login:', correo, contrasena);

  if (!correo || !contrasena) {
    return res.status(400).json({ error: 'Correo y contraseña son requeridos' });
  }

  const query = 'SELECT * FROM usuarios WHERE correo = ?';
  
  db.query(query, [correo], (err, results) => {
    if (err) {
      console.log('ERROR EN QUERY:', err.message);
      return res.status(500).json({ error: err.message });
    }

    console.log('Resultados encontrados:', results.length);

    if (results.length === 0) {
      return res.status(401).json({ error: 'Usuario no encontrado' });
    }

    const usuario = results[0];
    console.log('Usuario encontrado:', usuario.correo);
    console.log('Hash guardado:', usuario.contrasena);

    const passwordValida = bcrypt.compareSync(contrasena, usuario.contrasena);
    console.log('Password valida:', passwordValida);

    if (!passwordValida) {
      return res.status(401).json({ error: 'Contraseña incorrecta' });
    }

    const token = jwt.sign(
      { id: usuario.id_usuario, rol: usuario.rol },
      process.env.JWT_SECRET || 'schoolinsight2025clave',
      { expiresIn: '8h' }
    );

    res.json({
      mensaje: 'Login exitoso',
      token,
      usuario: {
        id:     usuario.id_usuario,
        nombre: usuario.nombre,
        rol:    usuario.rol,
        correo: usuario.correo
      }
    });
  });
});

module.exports = router;