const mysql  = require('mysql2');
const bcrypt = require('bcryptjs');

const conn = mysql.createConnection({
  host:     'shinkansen.proxy.rlwy.net',
  user:     'root',
  password: 'jkvpkMdvPgdEEsITlBtvJrQLmHjcsPQZ',
  database: 'railway',
  port:     21493
});

const hash = bcrypt.hashSync('admin123', 10);
console.log('Hash generado:', hash);

conn.connect((err) => {
  if (err) { console.log('Error conexion:', err.message); return; }
  
  conn.query(
    'UPDATE usuarios SET contrasena = ? WHERE correo = ?',
    [hash, 'admin@escuela.edu'],
    (err2, result) => {
      if (err2) console.log('Error query:', err2.message);
      else console.log('✅ Contraseña actualizada. Filas afectadas:', result.affectedRows);
      conn.end();
    }
  );
});