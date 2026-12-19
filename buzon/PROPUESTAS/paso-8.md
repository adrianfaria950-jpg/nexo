**Propuesta PASO-8 (comprobaciones de GitHub en nexo)** (19-12-2026, 22:49, hora de Madrid sacada con `TZ=Europe/Madrid date`)

**Qué se hace:** se copian de `plantillas/.github/` de sistema-agentes los tres workflows del paso 8 de `docs/GUIA-PROYECTO-NUEVO.md` (`ci.yml`, `secretos.yml` y `aviso-main.yml` con su `comprobar-main.mjs`) y `scripts/minutos-github.mjs`, ajustados a nexo. Sin Lighthouse, porque nexo aún no es una web. Rama `claude/project-thread-z3fdzs-paso8`, que sale de `main` (el PR #3 ya está fusionado).

**Archivos:**
- `.github/workflows/ci.yml` ("Pruebas"): sin el paso "Compilar" (nexo no compila nada) ni el de la versión de Chrome (no hay pruebas de navegador); `timeout-minutes` de 40 a 10 (las 24 pruebas de hoy tardan menos de 1 s en local, `npm test`); el trabajo se llama `Pruebas`.
- `.github/workflows/secretos.yml` ("Secretos", Gitleaks con su huella SHA-256, sin red): copia tal cual.
- `.github/workflows/aviso-main.yml` y `.github/scripts/comprobar-main.mjs` ("Aviso de main"): copia tal cual.
- `scripts/minutos-github.mjs`: copia tal cual (contador de minutos).
- `docs/ESTADO.md`, `docs/DECISIONES.md` y `CLAUDE.md` ("Estructura"): una línea cada uno.

**Pruebas:** `npm test` antes del PR. La primera vez se comprueba cada workflow en su momento: con el PR en borrador solo "Secretos"; al pasarlo a "listo" también "Pruebas"; después de fusionar, todos en `main` y el "Aviso de main".

**Dependencias:** sin dependencias nuevas. Gitleaks no se instala en el proyecto: el workflow lo descarga en el equipo de GitHub con versión y huella fijas (como en sistema-agentes).

**Preguntas para Adrian (no me las invento):**
1. **COMPROBACIONES_OBLIGATORIAS:** ¿qué comprobaciones tienen que estar en verde para fusionar? Los nombres que saldrán son `Pruebas` (de `ci.yml`) y `Buscar secretos (Gitleaks)` (de `secretos.yml`); el "Aviso de main" solo corre en `main`, no en los PR. RECOMENDACIÓN: `['Pruebas', 'Buscar secretos (Gitleaks)']`.
2. **¿Copio `scripts/fusionar-pr.mjs` en este PR?** La guía no lo pone en el paso 8 (solo hace falta si un hilo de fusión va a fusionar en nexo). RECOMENDACIÓN: no copiarlo ahora y apuntar tu lista en `docs/DECISIONES.md` para cuando se copie; si prefieres copiarlo ya, lo copio con tu lista y `APP_ESPERADA = 'github-actions'`.

**Riesgos y dudas:**
- Toca `.github/workflows`: lo decide solo Adrian y lleva además una pasada de `especialista-seguridad`.
- nexo es público: los registros de las ejecuciones de GitHub se ven desde fuera. Ningún workflow escribe secretos (Gitleaks usa `--redact`).
- HIPÓTESIS sin comprobar hoy: en un repositorio público los workflows en equipos normales de GitHub no gastan minutos del plan; el contador seguirá funcionando igual.

**Tiempo estimado:** 40-60 minutos después del "adelante" — HIPÓTESIS: 5 archivos casi copiados, revisor-general + especialista-seguridad, 1-2 rondas de Codex y esperar a las comprobaciones en los tres momentos.

PROPUESTA LISTA — esperando el 'adelante'

**Nota (22:52):** Adrian cambió la forma de trabajar en el chat del proyecto. Da el "adelante" del paso 8 sin propuesta previa, en un solo PR, y la lista COMPROBACIONES_OBLIGATORIAS sale de los nombres de los trabajos: `['Pruebas', 'Buscar secretos (Gitleaks)']`. `fusionar-pr.mjs` no se copia. Se hace en el PR #4.
