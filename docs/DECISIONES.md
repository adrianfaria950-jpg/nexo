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

## D2. Guiones del cierre y supervisor por delegación en nexo (tarea 2, 19-12-2026, 22:35)

- **Qué:** se copian `scripts/cierre-notas.mjs` y `scripts/despertares.mjs` de `plantillas/scripts/` y un
  `docs/LIMPIEZA.md` vacío, porque la skill `cerrar-tarea` los pide (P1 de la Revisión propia del PR #3). La regla
  "Supervisor por delegación" (`docs/reglas/HILOS-Y-ORDENES.md`) vale en nexo.
- **Por qué:** sin esos guiones ningún PR de nexo se podría cerrar como manda la skill; y el supervisor ya da las
  órdenes de nexo por delegación.
- **Aprobada por:** Adrian, en la tarjeta del hilo (opción "Copiar scripts y mantener delegación", 19-12-2026).

## D3. Comprobaciones de GitHub en nexo (tarea 3, 19-12-2026, 22:52)

- **Qué:** se copian `ci.yml`, `secretos.yml` y `aviso-main.yml` (con `comprobar-main.mjs`) y
  `scripts/minutos-github.mjs` de `plantillas/` de sistema-agentes. No se copia Lighthouse, porque nexo no es una web.
  En `ci.yml` se quitan "Compilar" y la versión de Chrome, el trabajo se llama `Pruebas` y el límite baja a 10 minutos.
  No se copia `scripts/fusionar-pr.mjs` (la guía no lo pone en el paso 8). Cuando se copie, su
  `COMPROBACIONES_OBLIGATORIAS` será `['Pruebas', 'Buscar secretos (Gitleaks)']`, los nombres de los trabajos de
  `ci.yml` y `secretos.yml` (los comprueba `tests/workflows.test.mjs`). El "Aviso de main" no entra porque no se
  ejecuta en los PR.
  `scripts/minutos-github.mjs` ya no es copia literal: busca reintentos en las ejecuciones de los dos meses anteriores,
  no solo del anterior, porque GitHub deja relanzar hasta 30 días después (Codex, ronda 1 del PR #4). La plantilla de
  sistema-agentes tiene el mismo fallo: se arregla allí.
- **Por qué:** el paso 8 de la guía, sin lo que nexo no usa todavía.
- **Aprobada por:** Adrian, en el chat del proyecto (19-12-2026, 22:52): todo el paso 8 en un solo PR, con la lista
  sacada de los nombres de los trabajos y comprobada por el supervisor en el PR.
