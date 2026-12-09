const express = require('express');
const db = require('../db');
const { renderizar } = require('../utils/markdown');

const router = express.Router();

const ler = (body) => ({
  titulo: String(body.titulo || '').trim().slice(0, 150),
  conteudo: String(body.conteudo || '').slice(0, 10000),
});

const naoEncontrada = (res, texto = 'Anotação não encontrada.') =>
  res.status(404).render('erro', { codigo: 404, mensagem: texto });

async function buscarTema(temaId, usuarioId) {
  const [linhas] = await db.execute(
    'SELECT * FROM temas WHERE id = ? AND usuario_id = ?',
    [temaId, usuarioId]
  );
  return linhas[0];
}

async function buscarAnotacao(id, usuarioId) {
  const [linhas] = await db.execute(
    `SELECT a.*, t.nome AS tema_nome
     FROM anotacoes a
     JOIN temas t ON t.id = a.tema_id
     WHERE a.id = ? AND t.usuario_id = ?`,
    [id, usuarioId]
  );
  return linhas[0];
}

// Listar anotações de um tema
router.get('/tema/:temaId', async (req, res) => {
  const tema = await buscarTema(req.params.temaId, req.session.usuario.id);
  if (!tema) return naoEncontrada(res, 'Tema não encontrado.');

  const [anotacoes] = await db.execute(
    'SELECT id, titulo, atualizado_em FROM anotacoes WHERE tema_id = ? ORDER BY atualizado_em DESC',
    [tema.id]
  );
  res.render('anotacoes', { tema, anotacoes });
});

// Criar
router.post('/tema/:temaId', async (req, res) => {
  const tema = await buscarTema(req.params.temaId, req.session.usuario.id);
  if (!tema) return naoEncontrada(res, 'Tema não encontrado.');

  const { titulo, conteudo } = ler(req.body);
  if (titulo) {
    await db.execute(
      'INSERT INTO anotacoes (tema_id, titulo, conteudo) VALUES (?, ?, ?)',
      [tema.id, titulo, conteudo]
    );
  }
  res.redirect(`/anotacoes/tema/${tema.id}`);
});

// Ver (Markdown renderizado) ou editar (?editar=1)
router.get('/:id', async (req, res) => {
  const anotacao = await buscarAnotacao(req.params.id, req.session.usuario.id);
  if (!anotacao) return naoEncontrada(res);

  res.render('anotacao', {
    anotacao,
    html: renderizar(anotacao.conteudo),
    editando: req.query.editar === '1',
  });
});

// Salvar edição
router.post('/:id', async (req, res) => {
  const anotacao = await buscarAnotacao(req.params.id, req.session.usuario.id);
  if (!anotacao) return naoEncontrada(res);

  const { titulo, conteudo } = ler(req.body);
  if (titulo) {
    await db.execute(
      'UPDATE anotacoes SET titulo = ?, conteudo = ? WHERE id = ?',
      [titulo, conteudo, anotacao.id]
    );
  }
  res.redirect(`/anotacoes/${anotacao.id}`);
});

// Excluir
router.post('/:id/excluir', async (req, res) => {
  const anotacao = await buscarAnotacao(req.params.id, req.session.usuario.id);
  if (!anotacao) return naoEncontrada(res);

  await db.execute('DELETE FROM anotacoes WHERE id = ?', [anotacao.id]);
  res.redirect(`/anotacoes/tema/${anotacao.tema_id}`);
});

module.exports = router;
