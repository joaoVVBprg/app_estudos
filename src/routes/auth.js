const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const db = require('../db');

const router = express.Router();

// Hash usado só para gastar o mesmo tempo quando o e-mail não existe
const HASH_FALSO = bcrypt.hashSync('senha-falsa-para-igualar-o-tempo', 10);
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Só conta tentativas que falharam: 10 a cada 15 minutos por IP
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).render('login', { erro: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' }),
});

const limiteCadastro = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) =>
    res.status(429).render('cadastro', { erro: 'Muitos cadastros deste endereço. Tente mais tarde.' }),
});

router.get('/cadastro', (req, res) => {
  if (req.session.usuario) return res.redirect('/');
  res.render('cadastro', { erro: null });
});

router.get('/login', (req, res) => {
  if (req.session.usuario) return res.redirect('/');
  res.render('login', { erro: null });
});

router.post('/cadastro', limiteCadastro, async (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 100);
  const email = String(req.body.email || '').trim().toLowerCase().slice(0, 150);
  const senha = String(req.body.senha || '');

  if (!nome || !EMAIL_VALIDO.test(email)) {
    return res.status(400).render('cadastro', { erro: 'Informe um nome e um e-mail válidos.' });
  }
  if (senha.length < 8 || senha.length > 72) {
    return res.status(400).render('cadastro', { erro: 'A senha precisa ter de 8 a 72 caracteres.' });
  }

  try {
    const hash = await bcrypt.hash(senha, 10);
    await db.execute(
      'INSERT INTO usuarios (nome, email, senha_hash) VALUES (?, ?, ?)',
      [nome, email, hash]
    );
    res.redirect('/login');
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(409).render('cadastro', { erro: 'Este e-mail já está cadastrado.' });
    }
    throw erro;
  }
});

router.post('/login', limiteLogin, async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const senha = String(req.body.senha || '');

  const [linhas] = await db.execute(
    'SELECT id, nome, senha_hash FROM usuarios WHERE email = ?',
    [email]
  );
  const usuario = linhas[0];
  const confere = await bcrypt.compare(senha, usuario ? usuario.senha_hash : HASH_FALSO);

  if (!usuario || !confere) {
    return res.status(401).render('login', { erro: 'E-mail ou senha inválidos.' });
  }

  // Sessão nova a cada login evita reaproveitar uma sessão antiga
  req.session.regenerate((erro) => {
    if (erro) return next(erro);
    req.session.usuario = { id: usuario.id, nome: usuario.nome };
    req.session.save((erroSalvar) => (erroSalvar ? next(erroSalvar) : res.redirect('/')));
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('estudos.sid');
    res.redirect('/login');
  });
});

module.exports = router;
