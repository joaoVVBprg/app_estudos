const express = require('express');
const db = require('../db');

const router = express.Router();

function trecho(texto, q) {
  const i = texto.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return texto.slice(0, 120);
  const inicio = Math.max(0, i - 40);
  return (inicio ? '…' : '') + texto.slice(inicio, i + q.length + 80) + '…';
}

router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  if (!q) return res.render('busca', { q, temas: [], anotacoes: [] });

  // Escapa \, % e _ para não funcionarem como curingas do LIKE
  const termo = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const usuarioId = req.session.usuario.id;

  const [temas] = await db.execute(
    'SELECT id, nome FROM temas WHERE usuario_id = ? AND nome LIKE ? ORDER BY nome LIMIT 50',
    [usuarioId, termo]
  );

  const [anotacoes] = await db.execute(
    `SELECT a.id, a.titulo, a.conteudo, t.nome AS tema_nome
     FROM anotacoes a
     JOIN temas t ON t.id = a.tema_id
     WHERE t.usuario_id = ? AND (a.titulo LIKE ? OR a.conteudo LIKE ?)
     ORDER BY a.atualizado_em DESC
     LIMIT 50`,
    [usuarioId, termo, termo]
  );

  res.render('busca', {
    q,
    temas,
    anotacoes: anotacoes.map((a) => ({
      id: a.id,
      titulo: a.titulo,
      tema_nome: a.tema_nome,
      trecho: trecho(a.conteudo || '', q),
    })),
  });
});

module.exports = router;
