const express = require('express');
const db = require('../db');
const { montarArvore, achatar, carregarTemas, carregarVinculos } = require('../utils/temas');

const router = express.Router();
const limpar = (texto) => String(texto || '').trim().slice(0, 100);
const naoEncontrado = (res) =>
  res.status(404).render('erro', { codigo: 404, mensagem: 'Tema não encontrado.' });

// Depois de vincular/desvincular, volta para a tela de onde o pedido saiu
function voltarPara(req, res) {
  const origem = Number(req.body.voltar);
  res.redirect(origem ? `/anotacoes/tema/${origem}` : '/temas');
}

router.get('/', async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const { temas, porId } = await carregarTemas(usuarioId);
  const { anexos } = await carregarVinculos(usuarioId, porId);
  const arvore = montarArvore(temas);
  res.render('temas', { arvore, lista: achatar(arvore), anexos });
});

// Criar tema ou subtema
router.post('/', async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const nome = limpar(req.body.nome);
  const paiId = Number(req.body.tema_pai_id) || null;

  if (!nome) return res.redirect('/temas');

  if (paiId) {
    const [pai] = await db.execute(
      'SELECT id FROM temas WHERE id = ? AND usuario_id = ?',
      [paiId, usuarioId]
    );
    if (!pai.length) return naoEncontrado(res);
  }

  await db.execute(
    'INSERT INTO temas (usuario_id, tema_pai_id, nome) VALUES (?, ?, ?)',
    [usuarioId, paiId, nome]
  );
  res.redirect('/temas');
});

// Renomear
router.post('/:id/editar', async (req, res) => {
  const nome = limpar(req.body.nome);
  if (nome) {
    await db.execute(
      'UPDATE temas SET nome = ? WHERE id = ? AND usuario_id = ?',
      [nome, req.params.id, req.session.usuario.id]
    );
  }
  res.redirect('/temas');
});

// Mover para dentro de outro tema (ou para a raiz, se tema_pai_id vier vazio)
router.post('/:id/mover', async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const id = Number(req.params.id);
  const novoPai = Number(req.body.tema_pai_id) || null;

  const [temas] = await db.execute(
    'SELECT id, tema_pai_id FROM temas WHERE usuario_id = ?',
    [usuarioId]
  );
  const porId = new Map(temas.map((t) => [t.id, t]));

  if (!porId.has(id)) return naoEncontrado(res);

  if (novoPai) {
    if (!porId.has(novoPai)) return naoEncontrado(res);

    // Sobe a partir do novo pai: se passar pelo próprio tema, formaria um ciclo
    const visitados = new Set();
    let atual = novoPai;
    while (atual && !visitados.has(atual)) {
      if (atual === id) {
        return res.status(400).render('erro', {
          codigo: 400,
          mensagem: 'Não é possível mover um tema para dentro dele mesmo ou de um subtema seu.',
        });
      }
      visitados.add(atual);
      atual = porId.get(atual)?.tema_pai_id ?? null;
    }
  }

  await db.execute(
    'UPDATE temas SET tema_pai_id = ? WHERE id = ? AND usuario_id = ?',
    [novoPai, id, usuarioId]
  );
  res.redirect('/temas');
});

// Vincular: anexa o tema "vinculado_id" dentro do tema :id, sem tirá-lo do lugar original
router.post('/:id/vincular', async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const origem = Number(req.params.id);
  const destino = Number(req.body.vinculado_id);

  const [donos] = await db.execute(
    'SELECT id FROM temas WHERE usuario_id = ? AND id IN (?, ?)',
    [usuarioId, origem, destino || 0]
  );
  const meus = new Set(donos.map((t) => t.id));
  if (!meus.has(origem) || !meus.has(destino)) return naoEncontrado(res);

  if (origem === destino) {
    return res.status(400).render('erro', {
      codigo: 400,
      mensagem: 'Um tema não pode ser vinculado a ele mesmo.',
    });
  }

  try {
    await db.execute(
      'INSERT INTO temas_vinculos (tema_id, vinculado_id) VALUES (?, ?)',
      [origem, destino]
    );
  } catch (erro) {
    // Vínculo repetido: nada a fazer
    if (erro.code !== 'ER_DUP_ENTRY') throw erro;
  }
  voltarPara(req, res);
});

// Desvincular (não apaga nenhum dos dois temas)
router.post('/:id/desvincular', async (req, res) => {
  await db.execute(
    `DELETE FROM temas_vinculos
     WHERE tema_id = ? AND vinculado_id = ?
       AND tema_id IN (SELECT id FROM temas WHERE usuario_id = ?)`,
    [req.params.id, Number(req.body.vinculado_id) || 0, req.session.usuario.id]
  );
  voltarPara(req, res);
});

// Excluir (apaga subtemas, anotações, nós do mapa e vínculos junto)
router.post('/:id/excluir', async (req, res) => {
  await db.execute(
    'DELETE FROM temas WHERE id = ? AND usuario_id = ?',
    [req.params.id, req.session.usuario.id]
  );
  res.redirect('/temas');
});

module.exports = router;
