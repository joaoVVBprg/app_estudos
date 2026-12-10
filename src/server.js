require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');

const db = require('./db');
const migrar = require('./migrar');
const csrf = require('./middlewares/csrf');
const exigirLogin = require('./middlewares/auth');
const authRoutes = require('./routes/auth');
const inicioRoutes = require('./routes/inicio');
const temasRoutes = require('./routes/temas');
const materiasRoutes = require('./routes/materias');
const { PALETA_MATERIAS } = require('./utils/temas');
const anotacoesRoutes = require('./routes/anotacoes');
const mapaRoutes = require('./routes/mapa');
const buscaRoutes = require('./routes/busca');

if (!process.env.SESSION_SECRET) {
  console.error('Defina SESSION_SECRET no arquivo .env');
  process.exit(1);
}

const producao = process.env.NODE_ENV === 'production';
const app = express();

// Atrás de um proxy (Render, Railway, Nginx...), informe quantos proxies existem: TRUST_PROXY=1
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

app.locals.paletaMaterias = PALETA_MATERIAS;
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Cabeçalhos de segurança. Os scripts e estilos são todos locais (sem CDN).
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'"],
      'style-src': ["'self'"],
      'upgrade-insecure-requests': null,
    },
  },
}));

// Arquivos estáticos ficam antes da sessão, para não criar sessão à toa
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(__dirname, '..', 'node_modules', 'bootstrap', 'dist')));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

// Sessões guardadas no MySQL: sobrevivem a reinícios do servidor
app.use(session({
  name: 'estudos.sid',
  secret: process.env.SESSION_SECRET,
  store: new MySQLStore({}, db),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: producao,
    maxAge: 1000 * 60 * 60 * 24,
  },
}));

app.use((req, res, next) => {
  res.locals.usuario = req.session.usuario || null;
  next();
});
app.use(csrf);

app.use(authRoutes);
app.use(inicioRoutes);
app.use('/temas', exigirLogin, temasRoutes);
app.use('/materias', exigirLogin, materiasRoutes);
app.use('/anotacoes', exigirLogin, anotacoesRoutes);
app.use('/mapa', exigirLogin, mapaRoutes);
app.use('/busca', exigirLogin, buscaRoutes);

app.use((req, res) => {
  res.status(404).render('erro', { codigo: 404, mensagem: 'Página não encontrada.' });
});

app.use((erro, req, res, next) => {
  console.error(erro);
  if (res.headersSent) return next(erro);
  res.status(500).render('erro', { codigo: 500, mensagem: 'Algo deu errado no servidor.' });
});

const porta = process.env.PORT || 3000;

migrar()
  .then(() => {
    app.listen(porta, () => console.log(`http://localhost:${porta}`));
  })
  .catch((erro) => {
    console.error('Falha ao iniciar (o banco está rodando?):', erro.message);
    process.exit(1);
  });
