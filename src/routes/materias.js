const express = require('express');
const db = require('../db');
const { corMateria } = require('../utils/temas');

const router = express.Router();
const limpar = (texto) => String(texto || '').trim().slice(0, 100);

// Criar matéria
router.post('/', async (req, res) => {
  const nome = limpar(req.body.nome);
  if (nome) {
    await db.execute(
      'INSERT INTO materias (usuario_id, nome, cor) VALUES (?, ?, ?)',
      [req.session.usuario.id, nome, corMateria(req.body.cor)]
    );
  }
  res.redirect('/temas');
});

// Renomear e trocar a cor
router.post('/:id/editar', async (req, res) => {
  const nome = limpar(req.body.nome);
  if (nome) {
    await db.execute(
      'UPDATE materias SET nome = ?, cor = ? WHERE id = ? AND usuario_id = ?',
      [nome, corMateria(req.body.cor), req.params.id, req.session.usuario.id]
    );
  }
  res.redirect('/temas');
});

// Excluir a matéria: os temas dela NÃO são apagados, voltam para "Sem matéria"
router.post('/:id/excluir', async (req, res) => {
  await db.execute(
    'DELETE FROM materias WHERE id = ? AND usuario_id = ?',
    [req.params.id, req.session.usuario.id]
  );
  res.redirect('/temas');
});

module.exports = router;
