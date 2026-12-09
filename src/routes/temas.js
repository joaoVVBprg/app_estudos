const express = require('express');
const db = require('../db');

const router = express.Router();
const limpar = (texto) => String(texto || '').trim().slice(0, 100);
const naoEncontrado = (res) =>
  res.status(404).render('erro', { codigo: 404, mensagem: 'Tema não encontrado.' });

// Transforma a lista plana do banco em árvore e guarda os ids de todos os descendentes
function montarArvore(temas, paiId = null) {
  return temas
    .filter((t) => t.tema_pai_id === paiId)
    .map((t) => {
      const filhos = montarArvore(temas, t.id);
      return { ...t, filhos, descendentes: filhos.flatMap((f) => [f.id, ...f.descendentes]) };
    });
}

// Lista plana em ordem de árvore, usada no seletor de "mover para"
function achatar(arvore, nivel = 0) {
  return arvore.flatMap((t) => [{ id: t.id, nome: t.nome, nivel }, ...achatar(t.filhos, nivel + 1)]);
}

router.get('/', async (req, res) => {
  const [temas] = await db.execute(
    'SELECT * FROM temas WHERE usuario_id = ? ORDER BY nome',
    [req.session.usuario.id]
  );
  const arvore = montarArvore(temas);
  res.render('temas', { arvore, lista: achatar(arvore) });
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

// Excluir (apaga subtemas, anotações e nós do mapa junto)
router.post('/:id/excluir', async (req, res) => {
  await db.execute(
    'DELETE FROM temas WHERE id = ? AND usuario_id = ?',
    [req.params.id, req.session.usuario.id]
  );
  res.redirect('/temas');
});

module.exports = router;
