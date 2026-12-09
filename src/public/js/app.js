// Pede confirmação em formulários com data-confirmar="mensagem"
document.addEventListener('submit', (e) => {
  const mensagem = e.target.dataset && e.target.dataset.confirmar;
  if (mensagem && !window.confirm(mensagem)) e.preventDefault();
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
