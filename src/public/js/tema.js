// Aplica o tema salvo (ou o do sistema) antes da página aparecer, para não piscar
(function () {
  var tema = null;
  try {
    tema = localStorage.getItem('tema');
  } catch (e) {}
  if (tema !== 'dark' && tema !== 'light') {
    tema = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-bs-theme', tema);
})();
