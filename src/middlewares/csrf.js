const crypto = require('crypto');

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);

function iguais(a, b) {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

// Proteção contra CSRF: todo formulário e toda chamada fetch que altera dados
// precisa enviar o token da sessão (campo "_csrf" ou cabeçalho "X-CSRF-Token").
module.exports = (req, res, next) => {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrf;

  if (METODOS_SEGUROS.has(req.method)) return next();

  const enviado = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
  if (!iguais(enviado, req.session.csrf)) {
    return res.status(403).render('erro', {
      codigo: 403,
      mensagem: 'Sessão expirada ou formulário inválido. Volte, atualize a página e tente de novo.',
    });
  }
  next();
};
