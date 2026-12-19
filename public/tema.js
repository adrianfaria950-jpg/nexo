// Tema claro u oscuro: el que eligió el usuario (guardado en este navegador) o, si no eligió, el del sistema.
(function () {
  var guardado = null;
  try { guardado = localStorage.getItem('nexo-tema'); } catch (e) { /* sin almacenamiento */ }
  var oscuro = guardado ? guardado === 'oscuro' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
})();
