const db = require('../db');

// Transforma a lista plana do banco em árvore e guarda os ids de todos os descendentes
function montarArvore(temas, paiId = null) {
  return temas
    .filter((t) => t.tema_pai_id === paiId)
    .map((t) => {
      const filhos = montarArvore(temas, t.id);
      return { ...t, filhos, descendentes: filhos.flatMap((f) => [f.id, ...f.descendentes]) };
    });
}

// Lista plana em ordem de árvore, usada nos seletores ("mover para", "vincular a")
function achatar(arvore, nivel = 0) {
  return arvore.flatMap((t) => [{ id: t.id, nome: t.nome, nivel }, ...achatar(t.filhos, nivel + 1)]);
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

// Todos os temas do usuário, já com caminho e quantidade de anotações
async function carregarTemas(usuarioId) {
  const [temas] = await db.execute(
    `SELECT t.id, t.tema_pai_id, t.nome,
            (SELECT COUNT(*) FROM anotacoes a WHERE a.tema_id = t.id) AS total_anotacoes
     FROM temas t
     WHERE t.usuario_id = ?
     ORDER BY t.nome`,
    [usuarioId]
  );
  const porId = new Map(temas.map((t) => [t.id, t]));
  temas.forEach((t) => {
    t.caminho = caminhoDe(t.id, porId);
    t.total_anotacoes = Number(t.total_anotacoes);
  });
  return { temas, porId };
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

module.exports = { montarArvore, achatar, carregarTemas, carregarVinculos };
