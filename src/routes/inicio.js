const express = require('express');
const db = require('../db');
const exigirLogin = require('../middlewares/auth');

const router = express.Router();

router.get('/', exigirLogin, async (req, res) => {
  const id = req.session.usuario.id;

  const [[totais]] = await db.execute(
    `SELECT
       (SELECT COUNT(*) FROM materias WHERE usuario_id = ?) AS materias,
       (SELECT COUNT(*) FROM temas WHERE usuario_id = ?) AS temas,
       (SELECT COUNT(*) FROM anotacoes a JOIN temas t ON t.id = a.tema_id WHERE t.usuario_id = ?) AS anotacoes,
       (SELECT COUNT(*) FROM nos_mapa n JOIN temas t ON t.id = n.tema_id WHERE t.usuario_id = ?) AS nos`,
    [id, id, id, id]
  );

  const [recentes] = await db.execute(
    `SELECT a.id, a.titulo, a.atualizado_em, t.nome AS tema_nome
     FROM anotacoes a
     JOIN temas t ON t.id = a.tema_id
     WHERE t.usuario_id = ?
     ORDER BY a.atualizado_em DESC
     LIMIT 5`,
    [id]
  );

  res.render('inicio', { totais, recentes });
});

module.exports = router;
