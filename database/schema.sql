CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  senha_hash VARCHAR(255) NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Matérias: nível acima dos temas. Ao excluir uma matéria, os temas dela são mantidos (materia_id fica nulo).
CREATE TABLE materias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  nome VARCHAR(100) NOT NULL,
  cor VARCHAR(7) NOT NULL DEFAULT '#4f46e5',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

-- materia_id só é usado nos temas principais; subtemas seguem a matéria do tema principal.
CREATE TABLE temas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  tema_pai_id INT NULL,
  materia_id INT NULL,
  nome VARCHAR(100) NOT NULL,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  FOREIGN KEY (tema_pai_id) REFERENCES temas(id) ON DELETE CASCADE,
  FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE SET NULL
);

CREATE TABLE anotacoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tema_id INT NOT NULL,
  titulo VARCHAR(150) NOT NULL,
  conteudo TEXT,
  atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tema_id) REFERENCES temas(id) ON DELETE CASCADE
);

CREATE TABLE nos_mapa (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tema_id INT NOT NULL,
  no_pai_id INT NULL,
  texto VARCHAR(150) NOT NULL,
  pos_x INT DEFAULT 0,
  pos_y INT DEFAULT 0,
  cor VARCHAR(7) NOT NULL DEFAULT '#ffffff',
  FOREIGN KEY (tema_id) REFERENCES temas(id) ON DELETE CASCADE,
  FOREIGN KEY (no_pai_id) REFERENCES nos_mapa(id) ON DELETE CASCADE
);

-- Vínculos: o tema "tema_id" mostra o tema "vinculado_id" como anexo, sem tirá-lo do lugar
CREATE TABLE temas_vinculos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tema_id INT NOT NULL,
  vinculado_id INT NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY vinculo_unico (tema_id, vinculado_id),
  FOREIGN KEY (tema_id) REFERENCES temas(id) ON DELETE CASCADE,
  FOREIGN KEY (vinculado_id) REFERENCES temas(id) ON DELETE CASCADE
);

-- A tabela de sessões ("sessions") é criada sozinha pelo servidor.
