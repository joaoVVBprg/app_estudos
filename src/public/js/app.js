// ---------- Fechar e abrir temas e matérias ----------
// O que está fechado é lembrado neste navegador (localStorage), por id do bloco.
const CHAVE_FECHADOS = 'estudos.fechados';

function lerFechados() {
  try {
    const valor = JSON.parse(localStorage.getItem(CHAVE_FECHADOS) || '[]');
    return new Set(Array.isArray(valor) ? valor : []);
  } catch (e) {
    return new Set();
  }
}

function salvarFechados(conjunto) {
  try {
    localStorage.setItem(CHAVE_FECHADOS, JSON.stringify([...conjunto]));
  } catch (e) {}
}

function aplicarEstado(botao, fechado) {
  const alvo = document.getElementById(botao.dataset.alvo);
  if (!alvo) return;
  alvo.hidden = fechado;
  botao.setAttribute('aria-expanded', String(!fechado));
  botao.textContent = fechado ? '▸' : '▾';
}

const botoesRecolher = Array.from(document.querySelectorAll('.btn-recolher'));
if (botoesRecolher.length) {
  const fechados = lerFechados();
  botoesRecolher.forEach((b) => aplicarEstado(b, fechados.has(b.dataset.alvo)));

  botoesRecolher.forEach((botao) => {
    botao.addEventListener('click', () => {
      const fechar = botao.getAttribute('aria-expanded') === 'true';
      aplicarEstado(botao, fechar);
      if (fechar) fechados.add(botao.dataset.alvo);
      else fechados.delete(botao.dataset.alvo);
      salvarFechados(fechados);
    });
  });

  const definirTodos = (fechar) => {
    botoesRecolher.forEach((b) => {
      aplicarEstado(b, fechar);
      if (fechar) fechados.add(b.dataset.alvo);
      else fechados.delete(b.dataset.alvo);
    });
    salvarFechados(fechados);
  };

  const fecharTudo = document.querySelector('#fechar-tudo');
  const abrirTudo = document.querySelector('#abrir-tudo');
  if (fecharTudo) fecharTudo.addEventListener('click', () => definirTodos(true));
  if (abrirTudo) abrirTudo.addEventListener('click', () => definirTodos(false));
}

document.addEventListener('submit', (e) => {
  const form = e.target;
  const dados = form.dataset || {};

  // Pede confirmação em formulários com data-confirmar="mensagem"
  if (dados.confirmar && !window.confirm(dados.confirmar)) {
    e.preventDefault();
    return;
  }

  // Ao adicionar um subtema, abre o tema para o novo item não ficar escondido
  if (dados.abre) {
    const fechados = lerFechados();
    if (fechados.delete(dados.abre)) salvarFechados(fechados);
  }
});

// Alternar entre tema claro e escuro
const botaoTema = document.querySelector('#alternar-tema');
if (botaoTema) {
  botaoTema.addEventListener('click', () => {
    const atual = document.documentElement.getAttribute('data-bs-theme');
    const novo = atual === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-bs-theme', novo);
    try {
      localStorage.setItem('tema', novo);
    } catch (e) {}
  });
}
