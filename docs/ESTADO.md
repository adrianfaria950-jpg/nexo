# Estado del proyecto

Historial del proyecto: se actualiza al terminar cada tarea.

**Última actualización:** 20-12-2026, 01:33

## Tareas

- Tarea 1: buzón del sistema (rama `buzon`, paso 6). Terminada y fusionada (PR #2).
- Tarea 2: reglas y documentos del sistema (paso 7): `CLAUDE.md`, `AGENTS.md`, `docs/`, `.claude/` (7 revisores y 4
  skills), `package.json` sin dependencias y 24 pruebas. Terminada y fusionada (PR #3).
- Tarea 3: comprobaciones de GitHub (paso 8): workflows "Pruebas", "Secretos" y "Aviso de main" (sin Lighthouse),
  `scripts/minutos-github.mjs` (que busca reintentos en los dos meses anteriores) y 52 pruebas. Terminada y fusionada
  (PR #4).
- Tarea 4: aplicación web de finanzas personales Nexo (`app/`, `public/`, D4): registro, entrada y salida; panel con
  saldo, ingresos, gastos y ahorro del mes; transacciones (crear, editar, borrar); categorías; gráficos interactivos;
  presupuestos mensuales; objetivos de ahorro; historial con buscador y filtros; CSV; SQLite; datos separados por
  usuario; modo claro y oscuro. `npm test` 91 de 91 y recorrido en navegador (`scripts/capturas-navegador.mjs`) con
  capturas en la rama `buzon` (`buzon/CAPTURAS/app-nexo/`). Despliegue preparado (`render.yaml`, `docs/DESPLIEGUE.md`),
  sin publicar. Terminada y fusionada (PR #5).
- Tarea 5: corregir los 8 fallos de la auditoría del supervisor (`buzon/PROPUESTAS/AUDITORIA-app-nexo.md`): "null"
  bajo la lista, espacio para el botón "+" en el móvil, anillo al 100 %, globo del gráfico en el móvil, contraste AA en
  modo claro, categorías repetidas sin distinguir mayúsculas ni tildes, registro que no dice si un correo tiene cuenta
  y `nested-interactive` de los gráficos. Pruebas nuevas en `tests/app-auditoria.test.mjs` y en el recorrido del
  navegador (sección de 360 px). En curso (PR de la rama `claude/project-thread-101ssv`).

## Próximo paso

Revisión y fusión del PR de la tarea 5 (lo fusiona Adrian). Sigue pendiente de Adrian decidir si publica la app en
Render (gratis, pero los datos se borran tras 15 minutos sin uso) o la prueba en su ordenador (`docs/DESPLIEGUE.md`).

### Revisores por PR

Para saber si compensan los especialistas. Una fila por PR. "—" = no se usó. Se cuentan los avisos de cada uno (P1, P2
y P3) sacándolos de las Revisiones propias y de los comentarios del PR, nunca de memoria.

| PR | Rondas de Codex | Avisos de Codex | Seguridad | Pruebas y rendimiento | Lo que ve el usuario | Revisor general | Supervisor | Adrian |
| -- | --------------- | --------------- | --------- | --------------------- | -------------------- | --------------- | ---------- | ------ |
| #2 | 1 (al pasar a "listo") | 0 | — | — | — | 1 P2 y 7 P3 | 0 | 0 |
| #3 | 3 | 2 P1 y 2 P2 | — | — | — | 1 P1, 4 P2 y 6 P3 | 0 | 1 (tarjeta: copiar los guiones del cierre) |
| #4 | 3 | 1 P1 y 1 P2 | 1 P1, 1 P2 y 3 P3 | — | — | 1 P1, 2 P2 y 5 P3 | 0 | 1 (tarjeta: APROBADO EJECUCIÓN de Gitleaks) |
