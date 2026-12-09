const mysql = require("mysql2/promise");

module.exports = mysql.createPool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  // Só em desenvolvimento, com o MySQL local: permite pedir a chave pública na autenticação
  allowPublicKeyRetrieval: process.env.NODE_ENV !== "production",
});
