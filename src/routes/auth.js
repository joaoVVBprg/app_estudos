const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");

const router = express.Router();

router.get("/cadastro", (req, res) => res.render("cadastro", { erro: null }));
router.get("/login", (req, res) => res.render("login", { erro: null }));

router.post("/cadastro", async (req, res) => {
  const { nome, email, senha } = req.body;

  if (!nome || !email || !senha || senha.length < 8) {
    return res
      .status(400)
      .render("cadastro", { erro: "Preencha tudo (senha com 8+ caracteres)" });
  }

  try {
    const hash = await bcrypt.hash(senha, 10);
    await db.execute(
      "INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)",
      [nome, email, hash],
    );
    res.redirect("/login");
  } catch (erro) {
    if (erro.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .render("cadastro", { erro: "E-mail já cadastrado" });
    }
    console.error(erro);
    res.status(500).send("Erro ao cadastrar");
  }
});

router.post("/login", async (req, res) => {
  const { email, senha } = req.body;

  try {
    const [linhas] = await db.execute(
      "SELECT * FROM usuarios WHERE email = ?",
      [email || ""],
    );
    const usuario = linhas[0];
    const confere =
      usuario && (await bcrypt.compare(senha || "", usuario.senha_hash));

    if (!confere) {
      return res
        .status(401)
        .render("login", { erro: "E-mail ou senha inválidos" });
    }

    req.session.regenerate((erro) => {
      if (erro) return res.status(500).send("Erro ao entrar");
      req.session.usuario = { id: usuario.id, nome: usuario.nome };
      res.redirect("/");
    });
  } catch (erro) {
    console.error(erro);
    res.status(500).send("Erro ao entrar");
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/login"));
});

module.exports = router;
