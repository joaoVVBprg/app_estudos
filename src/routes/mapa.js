const express = require('express');
const db = require('../db');

const router = express.Router();

const limpar = (t) => String(t || '').trim().slice(0, 150);
const coord = (n) => (Number.isFinite(n) ? Math.min(Math.max(Math.round(n), -10000), 10000) : null);
const cor = (c) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c).toLowerCase() : null);

// Confere se o tema pertence ao usuário logado antes de qualquer rota do mapa
router.use('/:temaId', async (req, res, next) => {
  const [temas] = await db.execute(
    'SELECT * FROM temas WHERE id = ? AND usuario_id = ?',
    [req.params.temaId, req.session.usuario.id]
  );
  if (!temas.length) {
    return res.status(404).render('erro', { codigo: 404, mensagem: 'Tema não encontrado.' });
  }
  res.locals.tema = temas[0];
  next();
});

router.get('/:temaId', (req, res) => res.render('mapa'));

router.get('/:temaId/nos', async (req, res) => {
  const [nos] = await db.execute(
    'SELECT * FROM nos_mapa WHERE tema_id = ? ORDER BY id',
    [res.locals.tema.id]
  );
  res.json(nos);
});

router.post('/:temaId/nos', async (req, res) => {
  const temaId = res.locals.tema.id;
  const texto = limpar(req.body.texto);
  const paiId = Number(req.body.no_pai_id) || null;
  if (!texto) return res.sendStatus(400);

  if (paiId) {
    const [pai] = await db.execute(
      'SELECT id FROM nos_mapa WHERE id = ? AND tema_id = ?',
      [paiId, temaId]
    );
    if (!pai.length) return res.sendStatus(404);
  }

  await db.execute(
    'INSERT INTO nos_mapa (tema_id, no_pai_id, texto, pos_x, pos_y, cor) VALUES (?, ?, ?, ?, ?, ?)',
    [temaId, paiId, texto, coord(req.body.pos_x) ?? 0, coord(req.body.pos_y) ?? 0, cor(req.body.cor) ?? '#ffffff']
  );
  res.sendStatus(201);
});

// Atualiza só o que vier no corpo: texto, posição e/ou cor
router.patch('/:temaId/nos/:id', async (req, res) => {
  await db.execute(
    `UPDATE nos_mapa SET
       texto = COALESCE(?, texto),
       pos_x = COALESCE(?, pos_x),
       pos_y = COALESCE(?, pos_y),
       cor   = COALESCE(?, cor)
     WHERE id = ? AND tema_id = ?`,
    [
      limpar(req.body.texto) || null,
      coord(req.body.pos_x),
      coord(req.body.pos_y),
      cor(req.body.cor),
      req.params.id,
      res.locals.tema.id,
    ]
  );
  res.sendStatus(204);
});

router.delete('/:temaId/nos/:id', async (req, res) => {
  await db.execute(
    'DELETE FROM nos_mapa WHERE id = ? AND tema_id = ?',
    [req.params.id, res.locals.tema.id]
  );
  res.sendStatus(204);
});

module.exports = router;
