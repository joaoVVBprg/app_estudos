const db = require('../db');

// Cores permitidas para as matérias. Cada uma tem uma classe .mat-<hex> no CSS,
// porque a política de segurança do site não aceita estilos escritos dentro do HTML.
const PALETA_MATERIAS = ['#4f46e5', '#0f766e', '#b45309', '#be123c', '#7c3aed', '#0369a1', '#15803d', '#64748b'];

const corMateria = (cor) => {
  const valor = String(cor || '').toLowerCase();
  return PALETA_MATERIAS.includes(valor) ? valor : PALETA_MATERIAS[0];
};

// Transforma a lista plana do banco em árvore e guarda os ids de todos os descendentes
function montarArvore(temas, paiId = null) {
  return temas
    .filter((t) => t.tema_pai_id === paiId)
    .map((t) => {
      const filhos = montarArvore(temas, t.id);
      return { ...t, filhos, descendentes: filhos.flatMap((f) => [f.id, ...f.descendentes]) };
    });
}

// Lista plana em ordem de árvore, usada nos seletores ("mover para", "vincular a").
// O "rotulo" já vem pronto: recuo por nível e, nos temas principais, o nome da matéria.
function achatar(arvore, nivel = 0) {
  return arvore.flatMap((t) => [
    {
      id: t.id,
      nome: t.nome,
      nivel,
      rotulo: '— '.repeat(nivel) + t.nome + (nivel === 0 && t.materia_nome ? ` (${t.materia_nome})` : ''),
    },
    ...achatar(t.filhos, nivel + 1),
  ]);
}

// "Programação › JavaScript › Closures": ajuda a distinguir temas com o mesmo nome
function caminhoDe(id, porId) {
  const partes = [];
  const vistos = new Set();
  let atual = porId.get(id);
  while (atual && !vistos.has(atual.id)) {
    vistos.add(atual.id);
    partes.unshift(atual.nome);
    atual = porId.get(atual.tema_pai_id);
  }
  return partes.join(' › ');
}

// Tema principal de um tema (ele mesmo, se já for principal)
function raizDe(tema, porId) {
  const vistos = new Set();
  let atual = tema;
  while (atual.tema_pai_id && porId.has(atual.tema_pai_id) && !vistos.has(atual.id)) {
    vistos.add(atual.id);
    atual = porId.get(atual.tema_pai_id);
  }
  return atual;
}

// Todos os temas do usuário, já com caminho, matéria (herdada do tema principal) e quantidade de anotações
async function carregarTemas(usuarioId) {
  const [temas] = await db.execute(
    `SELECT t.id, t.tema_pai_id, t.materia_id, t.nome,
            m.nome AS materia_nome, m.cor AS materia_cor,
            (SELECT COUNT(*) FROM anotacoes a WHERE a.tema_id = t.id) AS total_anotacoes
     FROM temas t
     LEFT JOIN materias m ON m.id = t.materia_id
     WHERE t.usuario_id = ?
     ORDER BY t.nome`,
    [usuarioId]
  );
  const porId = new Map(temas.map((t) => [t.id, t]));

  // Primeiro lê a matéria de cada tema principal; depois copia para os descendentes
  const heranca = new Map();
  temas.forEach((t) => {
    const raiz = raizDe(t, porId);
    heranca.set(t.id, {
      materia_nome: raiz.materia_nome || null,
      materia_cor: raiz.materia_nome ? corMateria(raiz.materia_cor) : null,
    });
  });

  temas.forEach((t) => {
    t.caminho = caminhoDe(t.id, porId);
    t.total_anotacoes = Number(t.total_anotacoes);
    Object.assign(t, heranca.get(t.id));
  });
  return { temas, porId };
}

async function carregarMaterias(usuarioId) {
  const [materias] = await db.execute(
    'SELECT id, nome, cor FROM materias WHERE usuario_id = ? ORDER BY nome',
    [usuarioId]
  );
  return materias.map((m) => ({ ...m, cor: corMateria(m.cor) }));
}

// Vínculos do usuário, agrupados por tema de origem e por tema de destino
async function carregarVinculos(usuarioId, porId) {
  const [linhas] = await db.execute(
    `SELECT v.tema_id, v.vinculado_id
     FROM temas_vinculos v
     JOIN temas t ON t.id = v.tema_id
     WHERE t.usuario_id = ?
     ORDER BY v.id`,
    [usuarioId]
  );

  const anexos = new Map(); // tema -> temas que ele anexa
  const anexadoEm = new Map(); // tema -> temas que o anexam
  const guardar = (mapa, chave, valor) => {
    if (!mapa.has(chave)) mapa.set(chave, []);
    mapa.get(chave).push(valor);
  };

  linhas.forEach(({ tema_id: origem, vinculado_id: destino }) => {
    const o = porId.get(origem);
    const d = porId.get(destino);
    if (!o || !d) return;
    guardar(anexos, origem, d);
    guardar(anexadoEm, destino, o);
  });

  return { anexos, anexadoEm };
}

module.exports = {
  PALETA_MATERIAS,
  corMateria,
  montarArvore,
  achatar,
  carregarTemas,
  carregarMaterias,
  carregarVinculos,
};
