const express = require('express');
const db = require('../db');
const { renderizar } = require('../utils/markdown');
const { montarArvore, achatar, carregarTemas, carregarVinculos } = require('../utils/temas');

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

// Títulos das anotações mais recentes de cada tema vinculado (até 8 por tema)
async function anotacoesDosVinculados(ids) {
  if (!ids.length) return new Map();
  const [linhas] = await db.execute(
    `SELECT id, tema_id, titulo FROM anotacoes
     WHERE tema_id IN (${ids.map(() => '?').join(', ')})
     ORDER BY atualizado_em DESC, id DESC`,
    ids
  );
  const porTema = new Map();
  linhas.forEach((a) => {
    if (!porTema.has(a.tema_id)) porTema.set(a.tema_id, []);
    if (porTema.get(a.tema_id).length < 8) porTema.get(a.tema_id).push(a);
  });
  return porTema;
}

// Listar anotações de um tema (e os temas vinculados a ele)
router.get('/tema/:temaId', async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const tema = await buscarTema(req.params.temaId, usuarioId);
  if (!tema) return naoEncontrada(res, 'Tema não encontrado.');

  const [anotacoes] = await db.execute(
    'SELECT id, titulo, atualizado_em FROM anotacoes WHERE tema_id = ? ORDER BY atualizado_em DESC',
    [tema.id]
  );

  const { temas, porId } = await carregarTemas(usuarioId);
  const { anexos, anexadoEm } = await carregarVinculos(usuarioId, porId);
  const anexados = anexos.get(tema.id) || [];
  const jaVinculados = new Set(anexados.map((t) => t.id));

  // Opções do seletor: todos os temas, menos ele mesmo e os que já estão vinculados
  const opcoes = achatar(montarArvore(temas)).filter((t) => t.id !== tema.id && !jaVinculados.has(t.id));

  res.render('anotacoes', {
    tema: {
      ...tema,
      caminho: porId.get(tema.id).caminho,
      materia_nome: porId.get(tema.id).materia_nome,
      materia_cor: porId.get(tema.id).materia_cor,
    },
    anotacoes,
    anexados,
    anexadoEm: anexadoEm.get(tema.id) || [],
    notasDosAnexados: await anotacoesDosVinculados(anexados.map((t) => t.id)),
    opcoes,
  });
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
