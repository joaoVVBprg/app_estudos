# App de Estudos

Aplicação web para organizar estudos: **temas e subtemas**, **anotações em Markdown** e um **mapa mental** interativo para cada tema. Cada pessoa tem sua própria conta e só enxerga os próprios dados.

> Projeto acadêmico/portfólio feito com Node.js, Express, EJS e MySQL.

## Capturas de tela

<!-- Salve as imagens em docs/ e troque os nomes abaixo -->
| Temas | Anotação | Mapa mental |
|---|---|---|
| ![Temas](docs/temas.png) | ![Anotação](docs/anotacao.png) | ![Mapa mental](docs/mapa.png) |

## Funcionalidades

- Cadastro e login (senha com hash `bcrypt`, sessões guardadas no MySQL)
- **Matérias** (nível acima dos temas) com cor própria: Matéria › Tema › Subtema. Excluir uma matéria não apaga os temas dela
- Temas com subtemas em vários níveis; renomear, **mover** e excluir
- **Fechar e abrir** matérias e temas, com "Fechar tudo" e "Abrir tudo"; o estado fica salvo no navegador
- **Vínculos entre temas:** anexe um tema ou subtema dentro de outro, sem tirá-lo do lugar. O tema que recebe o anexo mostra o conteúdo e as anotações do vinculado, e o vinculado mostra onde está anexado
- Anotações em **Markdown** (títulos, listas, tabelas, código, links), com HTML sanitizado
- **Busca** em temas e anotações
- **Mapa mental** por tema: criar, mover, renomear, excluir e **colorir** nós; **zoom** e navegação pela tela
- Painel inicial com totais e anotações recentes
- Tema claro e escuro

## Tecnologias

Node.js · Express 5 · EJS · MySQL 8 · Docker · Bootstrap 5 · SVG (mapa mental)

## Como rodar

Requisitos: [Node.js](https://nodejs.org) 20+ e [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
# 1. Instalar dependências
npm install

# 2. Criar o arquivo de configuração e ajustar os valores
cp .env.example .env        # no Windows: copy .env.example .env

# 3. Subir o banco (as tabelas são criadas na primeira vez)
docker compose up -d

# 4. Iniciar o servidor
npm run dev
```

Acesse `http://localhost:3000` e crie uma conta.

Se a porta 3306 já estiver ocupada na sua máquina, mude `DB_PORT` no `.env` (por exemplo, para `3307`) e rode `docker compose up -d` de novo.

### Variáveis do `.env`

| Variável | Para que serve |
|---|---|
| `PORT` | Porta do site |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexão com o MySQL |
| `DB_ROOT_PASSWORD` | Senha de administrador do MySQL no Docker |
| `SESSION_SECRET` | Texto longo e aleatório que protege os cookies de sessão |
| `NODE_ENV` | Use `production` ao publicar (cookies passam a exigir HTTPS) |
| `TRUST_PROXY` | Quantidade de proxies na frente do app, se houver |

## Estrutura

```
src/
  server.js          configuração do Express, segurança e rotas
  db.js              conexão com o MySQL
  migrar.js          ajustes automáticos do banco ao iniciar
  middlewares/       login obrigatório e proteção CSRF
  routes/            auth, início, matérias, temas, anotações, busca e mapa
  utils/markdown.js  Markdown -> HTML seguro
  utils/temas.js     árvore de temas, matérias, caminhos e vínculos
  views/             telas EJS
  public/            CSS e JavaScript do navegador (inclui o mapa mental)
database/
  schema.sql         criação das tabelas
```

## Segurança

- Senhas com `bcrypt`; resposta de login com o mesmo tempo para e-mail inexistente
- Proteção **CSRF** em todos os formulários e chamadas `fetch`
- Limite de tentativas de login e de cadastros por IP
- Cabeçalhos de segurança e **Content Security Policy** (`helmet`), sem scripts ou estilos externos
- Consultas SQL parametrizadas e conferência do dono dos dados em toda rota
- Markdown sanitizado: scripts, imagens remotas e links perigosos são removidos
- Sessões no banco, com ID renovado a cada login

## Publicação (resumo)

1. Use um MySQL gerenciado e preencha as variáveis `DB_*` no serviço de hospedagem
2. Defina `NODE_ENV=production`, um `SESSION_SECRET` forte e, se houver proxy, `TRUST_PROXY=1`
3. Comando de início: `npm start`

## Ideias futuras

- Vincular também anotações específicas (hoje o vínculo é entre temas)
- Arrastar temas para reorganizar
- Exportar anotações para PDF
- Tags e anotações favoritas
- Testes automatizados
