const express = require("express");
const db = require("../db");

const router = express.Router();
const limpar = (texto) =>
  String(texto || "")
    .trim()
    .slice(0, 100);

function montarArvore(temas, paiId = null) {
  return temas
    .filter((t) => t.tema_pai_id === paiId)
    .map((t) => ({ ...t, filhos: montarArvore(temas, t.id) }));
}

// Listar
router.get("/", async (req, res) => {
  const [temas] = await db.execute(
    "SELECT * FROM temas WHERE usuario_id = ? ORDER BY nome",
    [req.session.usuario.id],
  );
  res.render("temas", { arvore: montarArvore(temas) });
});

// Criar tema ou subtema
router.post("/", async (req, res) => {
  const usuarioId = req.session.usuario.id;
  const nome = limpar(req.body.nome);
  const paiId = Number(req.body.tema_pai_id) || null;

  if (!nome) return res.redirect("/temas");

  if (paiId) {
    const [pai] = await db.execute(
      "SELECT id FROM temas WHERE id = ? AND usuario_id = ?",
      [paiId, usuarioId],
    );
    if (!pai.length) return res.status(404).send("Tema não encontrado");
  }

  await db.execute(
    "INSERT INTO temas (usuario_id, tema_pai_id, nome) VALUES (?, ?, ?)",
    [usuarioId, paiId, nome],
  );
  res.redirect("/temas");
});

// Renomear
router.post("/:id/editar", async (req, res) => {
  const nome = limpar(req.body.nome);
  if (nome) {
    await db.execute(
      "UPDATE temas SET nome = ? WHERE id = ? AND usuario_id = ?",
      [nome, req.params.id, req.session.usuario.id],
    );
  }
  res.redirect("/temas");
});

// Excluir
router.post("/:id/excluir", async (req, res) => {
  await db.execute("DELETE FROM temas WHERE id = ? AND usuario_id = ?", [
    req.params.id,
    req.session.usuario.id,
  ]);
  res.redirect("/temas");
});

module.exports = router;
