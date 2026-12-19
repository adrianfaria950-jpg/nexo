**Propuesta PASO-7 (reglas y documentos de nexo)** (19-12-2026, 22:20, hora de Madrid sacada con `TZ=Europe/Madrid date`)

**Qué se hace:** se copian a la raíz de nexo las reglas y los documentos del sistema desde `plantillas/` de sistema-agentes, como dice el paso 7 de `docs/GUIA-PROYECTO-NUEVO.md`, y se rellenan para nexo: un proyecto de prueba en Node.js (todavía no es una web). Se añade un `package.json` sin dependencias y una prueba mínima, y en `docs/PLAN.md` la primera tarea: una página de prueba que solo diga "Nexo". Rama `claude/project-thread-z3fdzs-paso7`, que sale de `main`.

**Archivos:**
- `CLAUDE.md` y `AGENTS.md`: copia de las plantillas con los `[RELLENAR]` cambiados (nombre "nexo", "proyecto de prueba del sistema de trabajo, en Node.js"), sin los avisos de "PLANTILLA" y sin las secciones "(si el proyecto es una web)", porque aún no lo es. Las reglas graves de ejemplo de una web se quitan; se deja dicho que no hay reglas propias todavía.
- `.nvmrc` (Node 22) y `.gitignore`: copia; del `.gitignore` se quitan las líneas que nexo no usa (Wrangler, Impeccable, Lighthouse, buzón local).
- `docs/PLAN.md` (objetivo y primera tarea: "página de prueba que solo diga Nexo"), `docs/ESTADO.md`, `docs/DECISIONES.md`, `docs/ERRORES.md` y `docs/reglas/` (`REVISION.md`, `HILOS-Y-ORDENES.md`, `BUZON.md`, `MODELOS-Y-MINUTOS.md`, `WEB-Y-TERCEROS.md`): copia con los `[RELLENAR]` cambiados o, si dicen "RELLENAR o borrar" y no aplican, borrados. No se copian `docs/PREGUNTAS-DUENO.md` ni `docs/NIVELES-DE-RIESGO.md`: la guía no los nombra y son de una web de cliente.
- `.claude/agents/` (los 7 revisores de la plantilla) y `.claude/skills/` (`propuesta`, `cerrar-tarea`, `instalar-sistema`, `vigia`): 11 archivos escritos uno a uno con la herramienta de escribir archivos (el Hook bloquea `cp` hacia `.claude`). En `especialista-usuario.md`, el `[RELLENAR]` del archivo de textos dice que nexo aún no tiene uno. El Hook anti-fugas de sistema-agentes no se copia.
- `package.json`: nombre `nexo`, `private: true`, sin dependencias, con `test`, `test:juntas`, `test:solas` y `config` de la plantilla, sin `pretest` (no se compila nada). Además `test:resumen` con `scripts/resumen-pruebas.mjs` copiado, porque el `CLAUDE.md` copiado manda usarlo mientras se trabaja (ver dudas).
- `tests/base.test.mjs`: prueba mínima que comprueba que `package.json` se lee y se llama `nexo` y que no tiene dependencias.

**Pruebas:** `npm test` con la prueba mínima (y `npm run test:resumen`), pegado en el PR. También `grep` para comprobar que no queda ningún `[RELLENAR` ni aviso de "PLANTILLA", ni datos personales, de empresa o claves.

**Dependencias:** sin dependencias nuevas (solo Node, que ya está).

**Riesgos y dudas:**
- La guía nombra "los cuatro revisores", pero `plantillas/.claude/agents/` tiene 7 (también depurador, investigador-tecnico y revisor-independiente). RECOMENDACIÓN: copiar los 7, porque el `CLAUDE.md` de la plantilla los nombra. Aviso aquí de la diferencia.
- La guía no nombra `test:resumen` ni `scripts/resumen-pruebas.mjs`, pero el `CLAUDE.md` de la plantilla sí. RECOMENDACIÓN: copiarlo (un archivo, sin dependencias). Si no, habría que quitar esa regla del `CLAUDE.md` de nexo.
- nexo es PÚBLICO: los documentos solo dicen lo que ya dicen las plantillas; no llevan empresa, datos personales ni claves.
- Es un PR grande en archivos (unos 25), pero casi todo es copia de texto. Si se prefiere, se puede partir en dos PR (reglas y docs; `.claude/`).
- Los workflows (`.github/`) no van aquí: son el paso 8.

**Tiempo estimado:** 60-90 minutos después del "adelante" — HIPÓTESIS: unos 25 archivos (11 escritos uno a uno), la Revisión propia (revisor-general) y 2 rondas de Codex.

PROPUESTA LISTA — esperando el 'adelante'
