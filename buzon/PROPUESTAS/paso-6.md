**Propuesta PASO-6 (buzón de nexo)** (19-12-2026, 22:14, hora de Madrid sacada con `TZ=Europe/Madrid date`)

**Qué se hace:** se crea en nexo la rama huérfana `buzon` (no comparte historia con `main` y nunca se fusiona), con la carpeta `buzon/` copiada de `plantillas/buzon/` de sistema-agentes, como dice el paso 6 de `docs/GUIA-PROYECTO-NUEVO.md` y `docs/sistema/BUZON.md`. Como esa rama no se puede comparar con `main`, este PR en borrador lleva solo una línea en `README.md` que dice dónde está el buzón; sirve para la propuesta, la revisión de Codex y el TERMINADO.

**Archivos:**
- Rama `buzon` (commit `[CLAUDE CODE] Buzón: archivos iniciales`, creada con `git worktree add --orphan -b buzon ../buzon`):
  - `buzon/LEEME.md`: copia literal de la plantilla (reglas del buzón).
  - `buzon/INSTRUCCIONES.md`: copia literal; sus `[RELLENAR: …]` los rellena el supervisor (es el único que escribe ahí).
  - `buzon/ESTADO.md`: plantilla sin los ejemplos inventados, con la primera entrada (RECIBIDO, PROPUESTA LISTA).
  - `buzon/TABLERO.md`: plantilla sin las líneas de ejemplo, con la línea de esta tarea.
  - `buzon/PREGUNTAS.md`: copia de la plantilla, sin los ejemplos inventados.
  - `buzon/ORDEN.md`: copia literal; es la plantilla que usa el coordinador para cada `ORDEN-<nombre>.md` (no es una orden).
  - `buzon/MEJORAS.md`: plantilla del vigía; la línea "Lo normal en este proyecto" se rellena con "todavía sin datos propios (proyecto nuevo, 19-12-2026); se rellena con los 3 primeros PR fusionados", porque nexo aún no tiene PR fusionados y no se inventan cifras.
  - `buzon/PROPUESTAS/paso-6.md`: esta propuesta entera.
- Rama de este PR: `README.md`, una línea: "El buzón del sistema de trabajo está en la rama `buzon` (no se fusiona nunca)."

**Pruebas:** nexo aún no tiene `package.json` ni pruebas (llegan en el paso 7), así que no hay `npm test` que pasar. Se comprueba a mano: que `buzon` no comparte historia con `main` (`git merge-base` no da nada), que solo tiene `buzon/`, y que no hay datos personales, de empresa ni claves (búsqueda con `grep`).

**Dependencias:** sin dependencias nuevas.

**Riesgos y dudas:**
- nexo es PÚBLICO (excepción aprobada por Adrian): todo lo del buzón se ve desde fuera. Por eso no se escribe ningún nombre de empresa, dato personal ni clave; tampoco en las propuestas que irán al buzón.
- Crear la rama `buzon` es subir a una rama distinta de la de trabajo del hilo; lo pide la guía y la orden del supervisor.
- HECHO (comprobado 22:14): el Hook del entorno está puesto: `git push origin main` sale "Bloqueado: git push a main. Lo protege el Hook del entorno".

**Tiempo estimado:** 15-25 minutos después del "adelante" — HIPÓTESIS: 8 archivos de texto copiados casi tal cual, la Revisión propia (revisor-general) y 1 ronda de Codex sobre una línea de README.

PROPUESTA LISTA — esperando el 'adelante'
