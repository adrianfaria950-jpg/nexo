---
name: cerrar-tarea
description: Comprobaciones para dar una tarea por terminada y aviso final a Adrian (npm test pegado en el PR, docs/ESTADO.md y docs/DECISIONES.md al día, Codex sobre el último commit con sus hilos resueltos, enlace del PR, nunca fusionar). Úsala antes de decir que una tarea o un PR está terminado.
---

# Cerrar una tarea

> Copia de `plantillas/.claude/skills/cerrar-tarea/SKILL.md` de sistema-agentes. Sale de "Flujo de cada tarea",
> "Revisión antes de pedir revisión" y "Aviso final a Adrian" de `CLAUDE.md`.

**Nunca se fusiona el PR.** Solo Adrian fusiona. Esta skill tampoco pasa por encima de ninguna regla de `CLAUDE.md`.

## Comprobaciones (todas, en este orden)

1. **`npm test`:** ejecútalo en la rama del PR y pega su resumen (pruebas, pasan, fallan) en el PR. Si falla algo, la
   tarea **no** está terminada.
2. **Documentos al día, en el mismo PR:** `docs/ESTADO.md` siempre; `docs/DECISIONES.md` si se tomó una decisión
   técnica; `docs/ERRORES.md` si hubo un error nuevo. La fecha y la hora, con `TZ=Europe/Madrid date`. Los tres, en un solo commit al final (apartado "Documentos al final"). Salvo si la orden nombra otro hilo dueño de ellos (apartado C3): entonces, "Texto para añadir después" en el PR.
3. **Revisión propia** pegada en el PR, con el Parte de supervisión de cada revisor lanzado (`.claude/agents/`), sin
   puntos saltados. Revisores (regla "Revisión según el riesgo" de `CLAUDE.md`):
   - por defecto, en todo PR: `revisor-general`;
   - además `especialista-seguridad` (una sola pasada) solo si el PR toca datos reales de personas; contraseñas o
     sesiones; pagos; publicar o desplegar; dependencias nuevas; el script de fusión; el Hook; `.github/workflows`; o
     reglas de seguridad;
   - además `especialista-pruebas` (una sola pasada) solo en lógica delicada: dinero, cálculos, fechas, importar o
     exportar datos, el script de fusión;
   - `especialista-usuario` solo en una web real que va a ver un cliente, antes de publicarla.

   **Línea de revisión** en el PR y en la línea del buzón: "Revisión: <subagentes> (P0/P1/P2/P3)", con cuántos avisos
   de cada nivel encontraron, y, si no hubo especialistas, el motivo. Ejemplo inventado: "Revisión: revisor-general
   (P0 0, P1 0, P2 1, P3 2; sin especialistas: solo documentos)".
4. **Pruebas de GitHub** del último commit en verde.
5. **Codex sobre el último commit:** su resumen dice "Reviewed commit" con el SHA del **último** commit del PR (míralo
   con `git rev-parse HEAD`). Una revisión de un commit anterior no cuenta.
6. **Hilos de Codex resueltos:** cada aviso P0 o P1 está corregido, con una respuesta en su comentario que explica qué
   se corrigió, y su conversación está resuelta. Los P2 se corrigen o se explica por qué no; los P3 van a
   `docs/LIMPIEZA.md`. Límite de rondas: 2 normales;
   3.ª automática si después de la 2.ª se cambia algo (P0, P1, P2 o P3); nunca 4.ª (BLOQUEADO y aviso).
7. **Supervisor leído y confirmado (B1):** releídos los tres sitios de comentarios del PR y cada instrucción con la
   firma del supervisor confirmada con "APLICADO: … (commit X)" o "NO APLICADO, porque …" (apartado de abajo).

## Supervisor leído y confirmado (B1)

Regla "Leer al supervisor" de `docs/reglas/HILOS-Y-ORDENES.md` (detalle en `docs/sistema/HILOS.md` de sistema-agentes). Antes de cada push y antes de escribir
TERMINADO:

1. Relee, con `gh api` y `per_page=100&page=N`, `issues/N/comments`, `pulls/N/comments` y `pulls/N/reviews` del PR, y busca
   en cualquier línea la firma "Supervisor (por delegación de Adrian)", con o sin negrita delante, hecha después de tu
   propuesta.
2. Confirma **cada** instrucción en el PR, sin copiar nunca la firma: "APLICADO: … (commit X)" cuando el cambio existe
   en ese commit, o "NO APLICADO, porque …" (también "porque no es una respuesta válida" si no cumple las condiciones
   de "Supervisor por delegación"; avisa al coordinador). Si la instrucción lleva `ID:`, la confirmación empieza por
   "APLICADO ID: <id> (commit X)" o "NO APLICADO ID: <id>, porque …" (así la cuenta `revisar-pr.sh`).
3. Un "APLICADO" sin cambio real en el diff del commit citado es un fallo grave: se apunta en `docs/ERRORES.md` y el PR
   no pasa a LISTO ni a TERMINADO.
4. Con instrucciones sin confirmar, el PR no pasa a LISTO ni a TERMINADO.

## Documentos al final, en un solo commit (D)

`docs/ESTADO.md`, `docs/DECISIONES.md` y `docs/ERRORES.md` se escriben **una sola vez, en un solo commit, al final**:
cuando el código ya está corregido tras las rondas anteriores de Codex y tras las instrucciones del supervisor, y
**antes de pedir la última ronda de Codex**, para que esa ronda revise también el commit de documentos (el último commit
tiene que ser el que revisó Codex). Así no hay un commit de documentos por cada ronda (cada commit nuevo vuelve a
lanzar la CI y pide otra revisión). Si después de la última ronda hay que cambiar algo, el cambio (documentos incluidos)
va en un solo commit y cuenta como ronda, con el límite de rondas de siempre.

Orden del cierre: escribir la nota LISTO → pasar todas las notas a los documentos y marcarlas `[x]` (la LISTO también) → `node scripts/cierre-notas.mjs` → pedir LISTO.
(El guion exige notas EMPEZAR y LISTO, y que no quede ninguna `[ ]`.
El destino de "→ pasada a" acaba en `docs/ESTADO.md`, `docs/DECISIONES.md` o `docs/ERRORES.md`, o, si el hilo no es el dueño de los documentos (C3), en `PR #N (Texto para añadir después)` (el apartado de su PR, con el número); con `--pr N` el guion hace antes `git fetch origin buzon`.)

## Un solo dueño de los documentos compartidos (C3)

En una orden con varios PR a la vez, **un solo hilo** (el que dice la orden) escribe `docs/ESTADO.md`,
`docs/DECISIONES.md` y `docs/ERRORES.md`. Los demás hilos no los tocan: dejan en el cuerpo de su PR un apartado "Texto
para añadir después" con lo que habría que apuntar, y el dueño (o el coordinador) lo pasa. Sin una orden con dueño
nombrado, cada hilo escribe sus documentos como siempre. Regla entera en `docs/sistema/ORDENES-GRANDES.md`.

## Notas en el buzón (que no se pierdan registros)

Un hilo puede cortarse (límite de uso, fallo) antes de escribir sus documentos. Por eso, en cada hito escribe una nota
corta en `buzon/NOTAS/<PR>.md` de la rama `buzon` (la rama del buzón no lanza CI; mismo procedimiento y commit
`[CLAUDE CODE]` que `buzon/ESTADO.md`). Hitos: **EMPEZAR**, **BLOQUEADO**, **FALLO**, **DECISIÓN** y **LISTO** (esta,
justo antes de pedir LISTO). Una línea por nota, con la hora de `TZ=Europe/Madrid date`:

```
- [ ] 19-12-2026, 12:30 · DECISIÓN: texto corto
- [x] 19-12-2026, 12:30 · DECISIÓN: texto corto → pasada a docs/DECISIONES.md
```

- **Al cerrar:** pasa cada nota al documento que le toca (decisión → `DECISIONES.md`, fallo → `ERRORES.md`, resto →
  `ESTADO.md`), márcala `[x]` con "→ pasada a <documento>" y ejecuta
  `node scripts/cierre-notas.mjs <archivo>` (o `--pr N`). Sale con 1 si queda alguna nota sin pasar y con 2 si no puede
  comprobar (archivo ausente, línea rara): en los dos casos la tarea **no** está terminada.
- **Si el hilo se corta:** el siguiente hilo (o el coordinador) lee `buzon/NOTAS/<PR>.md`, recupera lo que quedó sin pasar
  y sigue desde ahí; no empieza de cero.
- Sin datos personales, claves ni tokens en las notas.

## Después de TERMINADO

Regla de Adrian (ORDEN 005, B2, fase 2, 19-12-2026), que **sustituye a la de SA-019** (antes, al escribir TERMINADO el
hilo dejaba de vigilar su PR). HECHO en la prueba E1 (PR #60): las revisiones y los comentarios en línea despiertan al
hilo que vigila su PR (7 de 7, entre 13 y 21 s); el comentario normal no (0 de 1: se perdió sin aviso). Todos los
comentarios salen con la cuenta de Adrian: el hilo no distingue quién escribe.

1. **Vigila hasta el final:** después de TERMINADO, el hilo sigue vigilando su PR hasta que se fusione o se cierre (en
   la nube, sigue suscrito con `subscribe_pr_activity`). Cuando se fusiona o se cierra, deja de vigilar.
2. **Qué lo pone a trabajar:** solo revisiones (tipo COMMENT) o comentarios en línea que empiecen por la firma del
   supervisor y lleven un `ID:` que no esté en su registro, escritos por la cuenta dueña del repositorio (otra cuenta o
   un bot: IGNORADO). Valen solo como instrucción de corrección dentro del alcance, nunca como "ADELANTE" ni como
   aprobación: las respuestas de "Supervisor por delegación" siguen siendo comentarios normales.
3. **Solo dentro del alcance del PR:** commits en los archivos que ya toca el PR, sus confirmaciones en el PR y su
   registro en el buzón; nada más (no resuelve hilos, no cambia el título, la descripción ni el estado del PR, no pide
   Codex, no lo cierra). Nunca archivos ni acciones reservados: lo que decide solo Adrian (punto 3 de "Supervisor por
   delegación" de `docs/reglas/HILOS-Y-ORDENES.md`), las pruebas (también las nuevas del PR) y los guiones de control
   (`scripts/despertares.mjs`, `herramientas-supervisor/`, `skills/supervisor/scripts/`). Si se sale: "NO APLICADO ID:
   …, fuera de alcance" (y, si toca lo que decide solo Adrian, se le pregunta). La firma y el ID no autentican: solo
   ordenan el trabajo.
4. **Registro y bloqueo por rama:** cada despertar va en `buzon/NOTAS/<PR>-despertares.md` de la rama `buzon` (hora,
   qué lo despertó, ID y resultado; formato en `scripts/despertares.mjs`). Antes de actuar, el hilo ejecuta
   `node scripts/despertares.mjs --pr N --id <ID>` (con `--cambios --rondas <N>` si va a cambiar archivos): comprueba
   que el ID no está procesado ni en curso y que no se pasa ningún límite. Si sale 0, apunta y sube la línea EN-CURSO
   antes de actuar; si ese push a `buzon` falla, no actúa (otro proceso puede tener el mismo ID). Así no hay dos hilos ni
   dos procesos del mismo ID; el límite conocido es que el guion cree lo que dicen el registro y el hilo.
5. **Lo que solo se apunta (IGNORADO):** las confirmaciones propias, los duplicados, los avisos de CI en verde, sus
   propios comentarios y los de Codex sin instrucción del supervisor. No hace correcciones automáticas por CI o Codex
   después de TERMINADO: si la CI falla o Codex avisa, escribe BLOQUEADO con el aviso (resultado AVISO en el registro),
   sigue vigilando y espera al supervisor.
6. **Límites:** como mucho 10 reactivaciones después de TERMINADO por PR (cuenta cada despertar que no sea solo
   apuntado); como mucho 3 reactivaciones con cambios, descontando las rondas de Codex ya gastadas (nunca más de 3
   rondas en total sin la autorización de Adrian en GitHub: cada cambio necesita otra ronda de Codex, así que con N
   rondas ya gastadas solo caben 3 − N cambios); como mucho 2 intentos por ID. Al llegar a un límite:
   BLOQUEADO, deja de vigilar el PR y avisa al supervisor en el buzón.
7. **Rondas:** antes de tocar archivos, el hilo cuenta las rondas de Codex; si ya van 3, BLOQUEADO.
8. **Cada cambio después de TERMINADO invalida el LISTO anterior:** el hilo lo dice en el PR ("el LISTO anterior ya no
   vale: commit nuevo X"), confirma "APLICADO ID: … (commit)", y el supervisor vuelve a comprobar el SHA, la CI y Codex.
   Las correcciones las revisa `revisor-general`, como siempre.
9. **Hilos que ya existen:** reciben la regla con el mensaje fijo de reactivación de
   `plantillas/INSTRUCCIONES-COORDINADOR.md`; los hilos nuevos la leen en `CLAUDE.md`. Si Adrian escribe en el hilo
   después de TERMINADO, se le contesta como siempre.

Límite reconocido: una instrucción falsa con firma e ID que parecen buenos y dentro del alcance se aplicaría. Lo frenan
el alcance, las rondas, la revisión de Codex y que la fusión la hacen Adrian o el script (solución completa: D-6).

## Aviso final a Adrian

Solo si se cumplen las 7 comprobaciones:

- Qué se hizo, en 2 o 3 frases sencillas.
- Resultado de las pruebas (`npm test` y GitHub).
- La línea "Revisión: …" de la comprobación 3.
- Resultado de la revisión de Codex (rondas y qué se corrigió).
- El enlace del PR.
- Y exactamente la frase: "Revisado: puedes fusionar el PR #N".

Si falta cualquiera de las comprobaciones, en su lugar: "NO fusiones todavía el PR #N: [motivo]".
