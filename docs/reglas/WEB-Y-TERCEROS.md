# Diseño de webs, webs de terceros y autonomía

> Copia de `plantillas/docs/reglas/` de sistema-agentes (texto que salió de `CLAUDE.md` en SA-022.2), adaptada a nexo.

RECOMENDACIÓN general, sacada de un proyecto real (no es el estilo de ninguna empresa: los colores y las tipografías
los elige cada proyecto). Adrian decide en cada proyecto si se aplican.

- **Primero el móvil.** Se diseña y se prueba primero en el móvil (390 × 844) y después en el ordenador: la mayoría de
  las visitas llegan desde el móvil.
- **Solo modo claro.** Se declara `color-scheme: only light` (en la etiqueta `meta` y en `:root`) y no se añade
  ningún bloque `@media (prefers-color-scheme: dark)`, para que la web se vea igual en cualquier móvil y navegador.
  HECHO en el proyecto original: algunos navegadores de móvil (con su propio modo oscuro)
  oscurecen la página aunque se declare `only light`; es el navegador del visitante y no se controla desde la web.
- El contraste de colores se comprueba con una prueba (nivel WCAG AA).

## Si el proyecto usa webs de terceros (opcional)

No se usa en nexo.

## Niveles de autonomía (opcional)

No se usa en nexo: cada tarea espera el "adelante" de Adrian (o del supervisor por delegación,
ver `docs/reglas/HILOS-Y-ORDENES.md`).
