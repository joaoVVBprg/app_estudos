(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const LARGURA = 160;
  const CORES = [
    '#ffffff', '#fde68a', '#bbf7d0', '#bfdbfe', '#fbcfe8',
    '#ddd6fe', '#fed7aa', '#fecaca', '#4f46e5', '#0f766e',
  ];

  const svg = document.querySelector('#mapa');
  const base = `/mapa/${svg.dataset.tema}/nos`;
  const token = document.querySelector('meta[name="csrf-token"]').content;
  const cena = document.createElementNS(NS, 'g');
  svg.append(cena);

  let nos = [];
  let selecionado = null;
  let arrasto = null;
  let ultimoToque = { id: null, quando: 0 };
  const vista = { x: 40, y: 40, z: 1 };

  /* ---------- Comunicação com o servidor ---------- */

  async function api(url, metodo = 'GET', dados) {
    const resposta = await fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
      body: dados ? JSON.stringify(dados) : undefined,
    });
    if (!resposta.ok) {
      alert('Não foi possível concluir a ação. Atualize a página e tente de novo.');
      throw new Error(resposta.status);
    }
    return resposta;
  }

  async function carregar() {
    nos = await (await api(base)).json();
    nos.forEach(preparar);
    desenhar();
  }

  /* ---------- Desenho ---------- */

  function criar(tag, atributos) {
    const el = document.createElementNS(NS, tag);
    for (const [nome, valor] of Object.entries(atributos)) el.setAttribute(nome, valor);
    return el;
  }

  // Escolhe texto preto ou branco conforme o brilho da cor do nó
  function corDoTexto(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = n >> 16;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111827' : '#ffffff';
  }

  // Quebra o texto em linhas que cabem na largura da caixa
  function quebrarLinhas(texto) {
    const medidor = criar('text', {});
    cena.append(medidor);
    const cabe = (s) => {
      medidor.textContent = s;
      return medidor.getComputedTextLength() <= LARGURA - 20;
    };

    const linhas = [];
    let atual = '';

    for (const palavra of texto.split(/\s+/)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (cabe(tentativa)) {
        atual = tentativa;
        continue;
      }
      if (atual) linhas.push(atual);
      atual = '';
      // Palavra maior que a caixa é dividida letra por letra
      for (const letra of palavra) {
        if (atual && !cabe(atual + letra)) {
          linhas.push(atual);
          atual = '';
        }
        atual += letra;
      }
    }

    if (atual) linhas.push(atual);
    medidor.remove();
    return linhas;
  }

  function preparar(no) {
    no.cor = /^#[0-9a-f]{6}$/i.test(no.cor || '') ? no.cor : '#ffffff';
    no.linhas = quebrarLinhas(no.texto);
    no.altura = Math.max(40, no.linhas.length * 20 + 20);
  }

  function aplicarVista() {
    cena.setAttribute('transform', `translate(${vista.x} ${vista.y}) scale(${vista.z})`);
  }

  function desenhar() {
    cena.replaceChildren();
    const porId = new Map(nos.map((n) => [n.id, n]));

    // Ligações primeiro, para ficarem atrás dos nós
    nos.forEach((no) => {
      const pai = porId.get(no.no_pai_id);
      if (!pai) return;
      cena.append(criar('line', {
        class: 'ligacao',
        x1: pai.pos_x + LARGURA / 2, y1: pai.pos_y + pai.altura / 2,
        x2: no.pos_x + LARGURA / 2, y2: no.pos_y + no.altura / 2,
      }));
    });

    nos.forEach((no) => {
      const grupo = criar('g', {
        class: 'no-mapa' + (no.id === selecionado ? ' selecionado' : ''),
        transform: `translate(${no.pos_x} ${no.pos_y})`,
      });
      grupo.append(criar('rect', { width: LARGURA, height: no.altura, rx: 10, fill: no.cor }));

      const texto = criar('text', { 'text-anchor': 'middle', fill: corDoTexto(no.cor) });
      no.linhas.forEach((linha, i) => {
        const trecho = criar('tspan', { x: LARGURA / 2, y: 25 + i * 20 });
        trecho.textContent = linha;
        texto.append(trecho);
      });
      grupo.append(texto);

      grupo.addEventListener('pointerdown', (e) => aoPressionarNo(e, no));
      cena.append(grupo);
    });
  }

  /* ---------- Zoom e navegação ---------- */

  function zoomEm(clienteX, clienteY, fator) {
    const caixa = svg.getBoundingClientRect();
    const px = clienteX - caixa.left;
    const py = clienteY - caixa.top;
    const novo = Math.min(Math.max(vista.z * fator, 0.2), 3);
    const real = novo / vista.z;
    vista.x = px - (px - vista.x) * real;
    vista.y = py - (py - vista.y) * real;
    vista.z = novo;
    aplicarVista();
  }

  function zoomCentro(fator) {
    const caixa = svg.getBoundingClientRect();
    zoomEm(caixa.left + caixa.width / 2, caixa.top + caixa.height / 2, fator);
  }

  function ajustar() {
    if (!nos.length) {
      Object.assign(vista, { x: 40, y: 40, z: 1 });
      return aplicarVista();
    }
    const caixa = svg.getBoundingClientRect();
    const minX = Math.min(...nos.map((n) => n.pos_x));
    const maxX = Math.max(...nos.map((n) => n.pos_x + LARGURA));
    const minY = Math.min(...nos.map((n) => n.pos_y));
    const maxY = Math.max(...nos.map((n) => n.pos_y + n.altura));
    const margem = 40;
    const z = Math.min(
      Math.max(Math.min((caixa.width - 2 * margem) / (maxX - minX), (caixa.height - 2 * margem) / (maxY - minY)), 0.2),
      1.2
    );
    vista.z = z;
    vista.x = (caixa.width - (maxX - minX) * z) / 2 - minX * z;
    vista.y = (caixa.height - (maxY - minY) * z) / 2 - minY * z;
    aplicarVista();
  }

  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomEm(e.clientX, e.clientY, e.deltaY < 0 ? 1.1 : 1 / 1.1);
  }, { passive: false });

  /* ---------- Mouse e toque ---------- */

  function aoPressionarNo(e, no) {
    if (e.button !== 0) return;
    e.stopPropagation();

    // Clique duplo no mesmo nó renomeia (os elementos são redesenhados, então o evento dblclick não serve)
    const agora = Date.now();
    const duplo = ultimoToque.id === no.id && agora - ultimoToque.quando < 350;
    ultimoToque = { id: no.id, quando: agora };

    selecionado = no.id;
    if (duplo) {
      desenhar();
      renomear();
      return;
    }

    arrasto = { tipo: 'no', no, x0: e.clientX, y0: e.clientY, px: no.pos_x, py: no.pos_y, moveu: false };
    svg.setPointerCapture(e.pointerId);
    desenhar();
  }

  svg.addEventListener('pointerdown', (e) => {
    if (e.target !== svg || e.button !== 0) return;
    selecionado = null;
    desenhar();
    arrasto = { tipo: 'vista', x0: e.clientX, y0: e.clientY, vx: vista.x, vy: vista.y };
    svg.classList.add('arrastando');
    svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener('pointermove', (e) => {
    if (!arrasto) return;
    const dx = e.clientX - arrasto.x0;
    const dy = e.clientY - arrasto.y0;

    if (arrasto.tipo === 'vista') {
      vista.x = arrasto.vx + dx;
      vista.y = arrasto.vy + dy;
      return aplicarVista();
    }

    if (!arrasto.moveu && Math.hypot(dx, dy) < 3) return;
    arrasto.moveu = true;
    arrasto.no.pos_x = Math.round(arrasto.px + dx / vista.z);
    arrasto.no.pos_y = Math.round(arrasto.py + dy / vista.z);
    desenhar();
  });

  async function terminarArrasto() {
    if (!arrasto) return;
    const atual = arrasto;
    arrasto = null;
    svg.classList.remove('arrastando');
    if (atual.tipo === 'no' && atual.moveu) {
      await api(`${base}/${atual.no.id}`, 'PATCH', { pos_x: atual.no.pos_x, pos_y: atual.no.pos_y });
    }
  }

  svg.addEventListener('pointerup', terminarArrasto);
  svg.addEventListener('pointercancel', terminarArrasto);

  /* ---------- Ações ---------- */

  async function criarNo() {
    const texto = prompt('Texto do nó:');
    if (!texto || !texto.trim()) return;

    const pai = nos.find((n) => n.id === selecionado);
    const irmaos = nos.filter((n) => (n.no_pai_id ?? null) === (pai ? pai.id : null));
    const y = irmaos.length
      ? Math.max(...irmaos.map((n) => n.pos_y + n.altura)) + 20
      : (pai ? pai.pos_y : 40);

    await api(base, 'POST', {
      texto,
      no_pai_id: pai ? pai.id : undefined,
      pos_x: pai ? pai.pos_x + LARGURA + 60 : 40,
      pos_y: y,
    });
    await carregar();
  }

  async function renomear() {
    const no = nos.find((n) => n.id === selecionado);
    if (!no) return alert('Selecione um nó primeiro.');
    const texto = prompt('Novo texto:', no.texto);
    if (!texto || !texto.trim()) return;
    await api(`${base}/${no.id}`, 'PATCH', { texto });
    await carregar();
  }

  async function excluir() {
    if (!selecionado) return alert('Selecione um nó primeiro.');
    if (!confirm('Excluir o nó e todas as suas ramificações?')) return;
    await api(`${base}/${selecionado}`, 'DELETE');
    selecionado = null;
    await carregar();
  }

  async function aplicarCor(cor) {
    if (!selecionado) return alert('Selecione um nó primeiro.');
    await api(`${base}/${selecionado}`, 'PATCH', { cor });
    await carregar();
  }

  const painelCores = document.querySelector('#cores');
  CORES.forEach((cor) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'cor-btn';
    botao.title = cor;
    botao.setAttribute('aria-label', `Cor ${cor}`);
    botao.style.backgroundColor = cor;
    botao.addEventListener('click', () => aplicarCor(cor));
    painelCores.append(botao);
  });

  document.querySelector('#novo').addEventListener('click', criarNo);
  document.querySelector('#renomear').addEventListener('click', renomear);
  document.querySelector('#excluir').addEventListener('click', excluir);
  document.querySelector('#zoom-mais').addEventListener('click', () => zoomCentro(1.2));
  document.querySelector('#zoom-menos').addEventListener('click', () => zoomCentro(1 / 1.2));
  document.querySelector('#ajustar').addEventListener('click', ajustar);

  aplicarVista();
  carregar().then(ajustar);
})();
