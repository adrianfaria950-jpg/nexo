# Estado del proyecto

Historial del proyecto: se actualiza al terminar cada tarea.

**Última actualización:** 19-12-2026, 22:58

## Tareas

- Tarea 1: buzón del sistema (rama `buzon`, paso 6). Terminada y fusionada (PR #2).
- Tarea 2: reglas y documentos del sistema (paso 7): `CLAUDE.md`, `AGENTS.md`, `docs/`, `.claude/` (7 revisores y 4
  skills), `package.json` sin dependencias y 24 pruebas. Terminada y fusionada (PR #3).
- Tarea 3: comprobaciones de GitHub (paso 8): workflows "Pruebas", "Secretos" y "Aviso de main" (sin Lighthouse),
  `scripts/minutos-github.mjs` (que busca reintentos en los dos meses anteriores) y 52 pruebas. En curso (PR #4).

## Próximo paso

Cuando se fusione el PR #4: comprobar que "Pruebas", "Secretos" y "Aviso de main" salen en verde en `main`, y
después la comprobación final de la instalación en un hilo nuevo (skill `instalar-sistema`). Luego, tarea 4 de
`docs/PLAN.md`.

### Revisores por PR

Para saber si compensan los especialistas. Una fila por PR. "—" = no se usó. Se cuentan los avisos de cada uno (P1, P2
y P3) sacándolos de las Revisiones propias y de los comentarios del PR, nunca de memoria.

| PR | Rondas de Codex | Avisos de Codex | Seguridad | Pruebas y rendimiento | Lo que ve el usuario | Revisor general | Supervisor | Adrian |
| -- | --------------- | --------------- | --------- | --------------------- | -------------------- | --------------- | ---------- | ------ |
| #2 | 1 (al pasar a "listo") | 0 | — | — | — | 1 P2 y 7 P3 | 0 | 0 |
| #3 | 3 | 2 P1 y 2 P2 | — | — | — | 1 P1, 4 P2 y 6 P3 | 0 | 1 (tarjeta: copiar los guiones del cierre) |
| #4 | 3 | 1 P1 y 1 P2 | 1 P1, 1 P2 y 3 P3 | — | — | 1 P1, 2 P2 y 5 P3 | 0 | 1 (tarjeta: APROBADO EJECUCIÓN de Gitleaks) |
