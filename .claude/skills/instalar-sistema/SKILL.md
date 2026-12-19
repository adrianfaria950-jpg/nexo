---
name: instalar-sistema
description: Instala el sistema de trabajo de sistema-agentes (Claude Code programa, Codex revisa, Adrian aprueba) en un repositorio nuevo, siguiendo docs/GUIA-PROYECTO-NUEVO.md paso a paso y separando lo que hace Adrian en las webs de lo que hace el hilo. Úsala cuando haya que montar el sistema en un proyecto nuevo o comprobar qué paso falta.
---

# Instalar el sistema en un repositorio nuevo

Sigue `docs/GUIA-PROYECTO-NUEVO.md` de sistema-agentes, en su orden. Esta skill no añade pasos: si la guía y esta
skill no dicen lo mismo, manda la guía y se avisa a Adrian.

**Reglas:** cada cambio en el repositorio nuevo va en una tarea con propuesta, "adelante", rama propia y PR (nunca en
`main`); el hilo nunca fusiona. Lo que hace Adrian se hace en las webs, con su cuenta: **nunca** se piden ni se pegan
contraseñas, claves ni códigos en un chat ni en el repositorio. Si falta un acceso, se dice exactamente cuál y se para.

## Lo que hace Adrian en las webs (el hilo solo le dice qué y dónde)

| Paso de la guía | Dónde | Qué |
| --------------- | ----- | --- |
| 1 | GitHub | Repositorio nuevo, **privado**, con `README` para que nazca `main`. |
| 2 | claude.ai y la app de Claude en GitHub | Conectar GitHub (https://claude.ai/connect-github) y marcar **solo** el repositorio nuevo. Detalle: `docs/sistema/CONFIGURAR-PROYECTO.md`, punto 1. |
| 3 | ChatGPT (Codex) | Conectar el repositorio a Codex y activar "Automatic review". Detalle: `docs/sistema/CODEX.md`. |
| 4 | claude.ai (Claude Code, Proyectos) | Proyecto nuevo con **dos** repositorios: el nuevo y sistema-agentes. Pegar las instrucciones del proyecto (copiarlas de las de sistema-agentes y cambiar el repositorio). Detalle: `docs/sistema/CONFIGURAR-PROYECTO.md`, punto 2. |
| 5 | claude.ai, Project settings → environment → rueda dentada → Setup script | Pegar `plantillas/entorno/script-configuracion.sh` (Hook de protección). Detalle: `docs/sistema/PROTECCION.md`. |
| 6 | claude.ai (chat aparte) | Abrir el chat del supervisor y pegarle su mensaje de arranque (`docs/sistema/SUPERVISOR.md`). |
| 9 | Cloudflare (solo si es una web y Adrian lo decide) | Conectar el repositorio. Detalle: `docs/sistema/CLOUDFLARE.md`. |

GitHub, Settings > General > Pull Requests: dejar solo "Allow squash merging" (`docs/sistema/CONFIGURAR-PROYECTO.md`,
punto 1b).

## Lo que hace el hilo (cada uno, en su tarea)

1. **Paso 6, buzón:** crear la rama huérfana `buzon` con `plantillas/buzon/` (`docs/sistema/BUZON.md`), también
   `MEJORAS.md` (el archivo del vigía de mejoras, vacío con su formato; rellenar su línea de "Lo normal").
2. **Paso 7, reglas y documentos** (primera tarea, con su PR):
   - copiar de `plantillas/` a la raíz `CLAUDE.md`, `AGENTS.md`, `.nvmrc`, `.gitignore` y `docs/` (`PLAN.md`,
     `ESTADO.md`, `DECISIONES.md`, `ERRORES.md` y la carpeta `reglas/`); cambiar cada `[RELLENAR: …]` y borrar los avisos de "PLANTILLA";
   - escribir en `docs/PLAN.md` las primeras tareas, pequeñas;
   - copiar `plantillas/.claude/` como `.claude/` en la raíz (agentes y skills, también la skill `vigia`) y cambiar
     los `[RELLENAR: …]` de `agents/especialista-usuario.md`. **Ojo:** el Hook bloquea `cp` y `mv`
     hacia rutas que acaban en `.claude`: los archivos se crean uno a uno con la herramienta de escribir archivos, o
     los copia Adrian. El Hook anti-fugas de sistema-agentes **no** se copia;
   - si usa Node.js: `package.json` con los scripts de `plantillas/package.json` y una prueba mínima `*.test.mjs`.
3. **Paso 8, comprobaciones de GitHub** (después del paso 7; cambia `.github/workflows`, así que necesita tarea
   aprobada por Adrian): workflows y `scripts/minutos-github.mjs` según `docs/sistema/GITHUB.md`. La primera vez se
   comprueba cada workflow en su momento (borrador, "listo" y después de fusionar) y que sale en verde.
   **Si el proyecto va a usar el script de fusión** (`scripts/fusionar-pr.mjs`): preguntar a Adrian los nombres
   exactos de las comprobaciones que tienen que estar en verde (los de `name:` de los trabajos de los workflows
   copiados, por ejemplo `pruebas`) y escribirlos en la constante `COMPROBACIONES_OBLIGATORIAS` del script copiado
   (también `APP_ESPERADA`, que por defecto es `github-actions`). La plantilla trae `['pruebas']` (la de sistema-agentes):
   hay que REEMPLAZARLA siempre, nunca dejarla sin mirar. Con la lista vacía el script no fusiona nada, y `skipped` no
   vale para una obligatoria. No se inventa la lista: si Adrian no la da, se deja vacía (no fusiona) y se avisa.
4. **Paso 9, Cloudflare** (solo web, cuando Adrian lo decida): copiar `plantillas/wrangler.jsonc` y cambiar el nombre
   del Worker y la fecha de compatibilidad.
5. **Paso 10:** después, cada tarea va siempre igual (propuesta, "adelante", rama, PR, revisión, Codex y aviso final);
   está en la guía y en `plantillas/CLAUDE.md`.

## Comprobación final, en un hilo NUEVO

Después de fusionar el PR del paso 7 (y de pegar el Setup script), un hilo **nuevo** comprueba, antes de tocar nada:

1. **Skills cargadas:** sale `/propuesta` en la lista de la sesión (y las demás skills copiadas de
   `plantillas/.claude/skills/`, también `/vigia`).
2. **Subagentes cargados:** salen `revisor-general` y los especialistas.
3. **Hook cargado**, con comandos inofensivos: `git status` pasa y `git push origin main` sale bloqueado sin llegar a
   ejecutarse. Si se puso otro Hook en el entorno, se prueba con un caso inofensivo y se borra lo creado.

Resultado con HECHO / HIPÓTESIS. Si algo no carga, se dice exactamente qué y se para. Motivo (HECHO, documentación
oficial `code.claude.com/docs/en/claude-projects`, 14-12-2026): en los hilos en la nube solo cargan las skills y los
subagentes del `.claude/` de la **raíz**, y los Hooks de `.claude/settings.json` del repositorio no se ejecutan: el
Hook va en el Setup script.
