const db = require('./db');

// Ajusta bancos criados em versões anteriores do projeto.
// Roda toda vez que o servidor inicia e só altera o que ainda falta.
module.exports = async function migrar() {
  const [colunas] = await db.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'nos_mapa' AND COLUMN_NAME = 'cor'`
  );

  if (!colunas.length) {
    await db.query("ALTER TABLE nos_mapa ADD COLUMN cor VARCHAR(7) NOT NULL DEFAULT '#ffffff'");
    console.log('Migração: coluna "cor" adicionada em nos_mapa');
  }
};
