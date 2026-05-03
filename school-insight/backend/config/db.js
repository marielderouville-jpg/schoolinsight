const mysql = require('mysql2');

const pool = mysql.createPool({
  host:               'shinkansen.proxy.rlwy.net',
  user:               'root',
  password:           'jkvpkMdvPgdEEsITlBtvJrQLmHjcsPQZ',
  database:           'railway',
  port:               21493,
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0
});

pool.getConnection((err, connection) => {
  if (err) { console.error('❌ Error:', err.message); return; }
  console.log('✅ Conexión exitosa a la base de datos MySQL');
  connection.release();
});

module.exports = pool;