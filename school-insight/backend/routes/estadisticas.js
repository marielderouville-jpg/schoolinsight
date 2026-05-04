const express = require('express');
const router  = express.Router();
const db      = require('../config/db');

// GET /estadisticas
router.get('/', (req, res) => {
  const estadisticas = {};

  // Incidencias por tipo
  db.query(`
    SELECT t.nombre_tipo as tipo, COUNT(*) as total
    FROM incidencias i
    JOIN tipos_incidencias t ON i.id_tipo = t.id_tipo
    GROUP BY t.nombre_tipo
    ORDER BY total DESC
  `, (err, porTipo) => {
    if (err) return res.status(500).json({ error: err.message });
    estadisticas.porTipo = porTipo;

    // Incidencias por gravedad
    db.query(`
      SELECT gravedad, COUNT(*) as total
      FROM incidencias
      GROUP BY gravedad
    `, (err2, porGravedad) => {
      if (err2) return res.status(500).json({ error: err2.message });
      estadisticas.porGravedad = porGravedad;

      // Incidencias por mes
      db.query(`
        SELECT 
          MONTH(fecha) as mes,
          MONTHNAME(fecha) as nombre_mes,
          COUNT(*) as total
        FROM incidencias
        GROUP BY MONTH(fecha), MONTHNAME(fecha)
        ORDER BY mes
      `, (err3, porMes) => {
        if (err3) return res.status(500).json({ error: err3.message });
        estadisticas.porMes = porMes;

        // Estudiantes con más incidencias
        db.query(`
          SELECT 
            CONCAT(e.nombre, ' ', e.apellido) as estudiante,
            COUNT(*) as total
          FROM incidencias i
          JOIN estudiantes e ON i.id_estudiante = e.id_estudiante
          GROUP BY e.id_estudiante
          ORDER BY total DESC
          LIMIT 5
        `, (err4, topEstudiantes) => {
          if (err4) return res.status(500).json({ error: err4.message });
          estadisticas.topEstudiantes = topEstudiantes;

          // Totales generales
          db.query(`
            SELECT 
              COUNT(*) as total_incidencias,
              SUM(CASE WHEN gravedad = 'grave' THEN 1 ELSE 0 END) as graves,
              SUM(CASE WHEN gravedad = 'moderada' THEN 1 ELSE 0 END) as moderadas,
              SUM(CASE WHEN gravedad = 'leve' THEN 1 ELSE 0 END) as leves
            FROM incidencias
          `, (err5, totales) => {
            if (err5) return res.status(500).json({ error: err5.message });
            estadisticas.totales = totales[0];

            res.json(estadisticas);
          });
        });
      });
    });
  });
});

module.exports = router;