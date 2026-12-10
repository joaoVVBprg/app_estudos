const db = require('./db');

// Ajusta bancos criados em versões anteriores do projeto.
// Roda toda vez que o servidor inicia e só altera o que ainda falta.
module.exports = async function migrar() {
  // v2: cor dos nós do mapa mental
  const [colunas] = await db.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'nos_mapa' AND COLUMN_NAME = 'cor'`
  );

  if (!colunas.length) {
    await db.query("ALTER TABLE nos_mapa ADD COLUMN cor VARCHAR(7) NOT NULL DEFAULT '#ffffff'");
    console.log('Migração: coluna "cor" adicionada em nos_mapa');
  }

  // v3: vínculos entre temas (um tema anexado dentro de outro)
  await db.query(`
    CREATE TABLE IF NOT EXISTS temas_vinculos (
      id INT AUTO_INCREMENT PRIMARY KEY,
      tema_id INT NOT NULL,
      vinculado_id INT NOT NULL,
      criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY vinculo_unico (tema_id, vinculado_id),
      FOREIGN KEY (tema_id) REFERENCES temas(id) ON DELETE CASCADE,
      FOREIGN KEY (vinculado_id) REFERENCES temas(id) ON DELETE CASCADE
    )
  `);

  // v4: matérias (nível acima dos temas)
  await db.query(`
    CREATE TABLE IF NOT EXISTS materias (
      id INT AUTO_INCREMENT PRIMARY KEY,
      usuario_id INT NOT NULL,
      nome VARCHAR(100) NOT NULL,
      cor VARCHAR(7) NOT NULL DEFAULT '#4f46e5',
      criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
    )
  `);

  const [colunaMateria] = await db.execute(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'temas' AND COLUMN_NAME = 'materia_id'`
  );

  if (!colunaMateria.length) {
    await db.query(`
      ALTER TABLE temas
        ADD COLUMN materia_id INT NULL,
        ADD CONSTRAINT fk_temas_materia FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE SET NULL
    `);
    console.log('Migração: coluna "materia_id" adicionada em temas');
  }
};
