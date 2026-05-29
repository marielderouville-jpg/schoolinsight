const express = require('express');
const cors    = require('cors');
const path    = require('path'); 
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, '../frontend')));

const authRoutes        = require('./routes/auth');
const usuariosRoutes    = require('./routes/usuarios');
const estudiantesRoutes = require('./routes/estudiantes');
const incidenciasRoutes = require('./routes/incidencias');
const estadisticasRoutes = require('./routes/estadisticas');

app.use('/login',       authRoutes);
app.use('/usuarios',    usuariosRoutes);
app.use('/estudiantes', estudiantesRoutes);
app.use('/incidencias', incidenciasRoutes);
app.use('/estadisticas', estadisticasRoutes);

app.get('/', (req, res) => {
  res.json({ mensaje: '✅ Servidor School Insight funcionando' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});

