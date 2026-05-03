const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Importar rutas
const authRoutes      = require('./routes/auth');
const usuariosRoutes  = require('./routes/usuarios');
const estudiantesRoutes = require('./routes/estudiantes');

// Usar rutas
app.use('/login',       authRoutes);
app.use('/usuarios',    usuariosRoutes);
app.use('/estudiantes', estudiantesRoutes);

// Ruta de prueba
app.get('/', (req, res) => {
  res.json({ mensaje: '✅ Servidor School Insight funcionando correctamente' });
});

// Iniciar servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});