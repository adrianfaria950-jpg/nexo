# Decisiones técnicas

<!-- Decisiones de proceso ya tomadas en proyectos
anteriores (para copiarlas si valen): docs/sistema/DECISIONES-DEL-SISTEMA.md de sistema-agentes. -->

Cada decisión indica qué se decidió, por qué, cuándo y quién la aprobó. Se numeran D1, D2… sin repetir número. Una
decisión que cambia otra no la borra: dice "sustituye a la Dn" y la Dn dice "sustituida por la Dm".

## D1. Instalar el sistema siguiendo las plantillas donde la guía se queda corta (tarea 2, 19-12-2026, 22:28)

- **Qué:** se copian los 7 revisores de `plantillas/.claude/agents/` (la guía dice "cuatro") y el script
  `scripts/resumen-pruebas.mjs` con `npm run test:resumen` (la guía no lo nombra, pero el `CLAUDE.md` copiado lo pide).
  No se copian `docs/PREGUNTAS-DUENO.md` ni `docs/NIVELES-DE-RIESGO.md` (la guía no los nombra; son de una web de
  cliente). `package-lock.json` sin dependencias (hecho con `npm install --package-lock-only`, no instala nada) para
  que funcione `npm ci`. Se borran las partes "(si el proyecto es una web)": nexo aún no lo es.
- **Por qué:** que las reglas copiadas no pidan nada que falte en el repositorio.
- **Aprobada por:** Adrian, "adelante PASO-7, con las dos recomendaciones" (19-12-2026).
