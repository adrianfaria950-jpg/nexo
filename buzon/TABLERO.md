# Tablero de hilos

<!-- PLANTILLA de sistema-agentes (tarea SA-006). Va en la rama "buzon" (buzon/TABLERO.md). Explicación en
docs/sistema/HILOS.md ("Varios hilos a la vez"). -->

Una línea por hilo. Cada hilo cambia **solo su línea** (la añade al recibir la tarea y la actualiza en cada paso). El
detalle de cada paso va en `buzon/ESTADO.md`. Las horas salen de `TZ=Europe/Madrid date`.

- **Estado** (B1, vocabulario fijo del PR): PROPUESTA, EN CURSO, CAMBIOS SOLICITADOS, ESPERANDO CI/CODEX, LISTO, BLOQUEADO o FUSIONADO. Pasa a CAMBIOS SOLICITADOS el hilo que, al releer,
  encuentra instrucciones del supervisor sin confirmar (o el coordinador, si se las traslada); TERMINADO del buzón
  equivale a LISTO. En el buzón siguen RECIBIDO, PROPUESTA LISTA, PR, REACTIVADO, TERMINADO y BLOQUEADO.
- **Archivos que toca:** los de su propuesta. Dos hilos van a la vez solo si estas listas no se cruzan (los documentos
  comunes `docs/PLAN.md`, `docs/ESTADO.md`, `docs/DECISIONES.md` y `docs/INVENTARIO.md` no cuentan: cada hilo cambia
  solo las líneas de su tarea).
- Si el push choca con el de otro hilo: `git -C ../buzon pull --rebase origin buzon` y otra vez
  `git -C ../buzon push origin buzon`. Nunca push forzado.

| Tarea | Rama | Archivos que toca | Estado | PR | Hora |
| ----- | ---- | ----------------- | ------ | -- | ---- |
| PASO-6 | `buzon` y `claude/project-thread-z3fdzs` | `buzon/*`, `README.md` | FUSIONADO | #2 | 19-12-2026, 22:24 |
| PASO-7 | `claude/project-thread-z3fdzs-paso7` | `CLAUDE.md`, `AGENTS.md`, `.nvmrc`, `.gitignore`, `docs/`, `.claude/`, `package.json`, `scripts/resumen-pruebas.mjs`, `tests/base.test.mjs` | FUSIONADO | #3 | 19-12-2026, 22:48 |
| PASO-8 | `claude/project-thread-z3fdzs-paso8` | `.github/`, `scripts/minutos-github.mjs`, `tests/workflows.test.mjs`, `tests/minutos-github.test.mjs`, `docs/` | FUSIONADO | #4 | 19-12-2026, 23:06 |
| APP-NEXO | `claude/project-thread-zvrmt2` | `app/`, `public/`, `tests/app-*.test.mjs`, `package.json` (scripts), `docs/`, despliegue (`render.yaml`, `Dockerfile`) | FUSIONADO (TERMINADO) | #5 | 20-12-2026, 00:38 |
| NEXO-T5 | `claude/project-thread-101ssv` | `public/app.js`, `public/graficos.js`, `public/estilos.css`, `app/servidor.mjs`, `tests/app-*.test.mjs` (nuevas), `scripts/capturas-navegador.mjs`, `docs/` | ESPERANDO APROBADO EJECUCIÓN | #6 | 20-12-2026, 01:34 |
