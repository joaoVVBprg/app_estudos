const svg = document.querySelector("#mapa");
const base = `/mapa/${svg.dataset.tema}/nos`;
let nos = [];
let selecionado = null;
let arrasto = null;

async function api(url, method = "GET", dados) {
  const resposta = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: dados ? JSON.stringify(dados) : undefined,
  });
  if (!resposta.ok) {
    alert("Não foi possível concluir a ação");
    throw new Error(resposta.status);
  }
  return resposta;
}

async function carregar() {
  nos = await (await api(base)).json();
  desenhar();
}

function criar(tag, atributos) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [nome, valor] of Object.entries(atributos))
    el.setAttribute(nome, valor);
  return el;
}

function desenhar() {
  svg.replaceChildren();

  // Linhas primeiro, para ficarem atrás dos nós
  nos.forEach((no) => {
    const pai = nos.find((n) => n.id === no.no_pai_id);
    if (!pai) return;
    svg.append(
      criar("line", {
        x1: pai.pos_x + 80,
        y1: pai.pos_y + 20,
        x2: no.pos_x + 80,
        y2: no.pos_y + 20,
        stroke: "#888",
        "stroke-width": 2,
      }),
    );
  });

  nos.forEach((no) => {
    const grupo = criar("g", {
      transform: `translate(${no.pos_x}, ${no.pos_y})`,
    });
    grupo.style.cursor = "move";
    grupo.append(
      criar("rect", {
        width: 160,
        height: 40,
        rx: 8,
        fill: "#fff",
        stroke: no.id === selecionado ? "#0d6efd" : "#555",
        "stroke-width": no.id === selecionado ? 4 : 1,
      }),
    );

    const texto = criar("text", {
      x: 80,
      y: 25,
      "text-anchor": "middle",
      fill: "#000",
    });
    texto.textContent =
      no.texto.length > 18 ? `${no.texto.slice(0, 18)}…` : no.texto;
    const dica = criar("title", {});
    dica.textContent = no.texto;
    grupo.append(texto, dica);

    grupo.addEventListener("pointerdown", (e) => {
      selecionado = no.id;
      arrasto = {
        no,
        x: e.clientX - no.pos_x,
        y: e.clientY - no.pos_y,
        moveu: false,
      };
      svg.setPointerCapture(e.pointerId);
      desenhar();
    });

    svg.append(grupo);
  });
}

svg.addEventListener("pointerdown", (e) => {
  if (e.target !== svg) return;
  selecionado = null;
  desenhar();
});

svg.addEventListener("pointermove", (e) => {
  if (!arrasto) return;
  arrasto.no.pos_x = Math.min(
    Math.max(Math.round(e.clientX - arrasto.x), 0),
    1840,
  );
  arrasto.no.pos_y = Math.min(
    Math.max(Math.round(e.clientY - arrasto.y), 0),
    1160,
  );
  arrasto.moveu = true;
  desenhar();
});

svg.addEventListener("pointerup", async () => {
  if (!arrasto) return;
  const { no, moveu } = arrasto;
  arrasto = null;
  if (moveu)
    await api(`${base}/${no.id}`, "PATCH", {
      pos_x: no.pos_x,
      pos_y: no.pos_y,
    });
});

document.querySelector("#novo").addEventListener("click", async () => {
  const texto = prompt("Texto do nó:");
  if (!texto?.trim()) return;
  const pai = nos.find((n) => n.id === selecionado);
  const irmaos = nos.filter(
    (n) => n.no_pai_id === (pai ? pai.id : null),
  ).length;
  await api(base, "POST", {
    texto,
    no_pai_id: pai?.id,
    pos_x: pai ? pai.pos_x + 220 : 40,
    pos_y: (pai ? pai.pos_y : 40) + irmaos * 60,
  });
  await carregar();
});

document.querySelector("#renomear").addEventListener("click", async () => {
  const no = nos.find((n) => n.id === selecionado);
  if (!no) return alert("Selecione um nó");
  const texto = prompt("Novo texto:", no.texto);
  if (!texto?.trim()) return;
  await api(`${base}/${no.id}`, "PATCH", { texto });
  await carregar();
});

document.querySelector("#excluir").addEventListener("click", async () => {
  if (!selecionado) return alert("Selecione um nó");
  if (!confirm("Excluir o nó e suas ramificações?")) return;
  await api(`${base}/${selecionado}`, "DELETE");
  selecionado = null;
  await carregar();
});

carregar();
