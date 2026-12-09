const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');

// Converte Markdown em HTML e remove tudo que não for seguro (scripts, imagens remotas, etc.)
function renderizar(markdown) {
  const bruto = marked.parse(String(markdown || ''), { gfm: true, breaks: true, async: false });

  return sanitizeHtml(bruto, {
    allowedTags: [
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr',
      'strong', 'em', 'del', 'code', 'pre', 'blockquote',
      'ul', 'ol', 'li', 'a', 'input',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      code: ['class'],
      input: ['type', 'checked', 'disabled'],
      th: ['align'],
      td: ['align'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }),
    },
  });
}

module.exports = { renderizar };
