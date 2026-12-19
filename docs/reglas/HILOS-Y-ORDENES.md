# Órdenes grandes, varios hilos y un hilo por tarea

> Copia de `plantillas/docs/reglas/` de sistema-agentes (texto que salió de `CLAUDE.md` en SA-022.2), adaptada a nexo.

- **Varios hilos:** hasta 4 hilos a la vez, y solo en paralelo si no tocan los mismos archivos. Cada hilo
  apunta su tarea, rama y archivos en `buzon/TABLERO.md`. Ver `docs/sistema/HILOS.md` de sistema-agentes.
- **Orden grande:** cuando Adrian da una orden grande, el coordinador la parte en tareas y da él el "adelante" a las
  propuestas que se quedan dentro de la orden. Pregunta siempre a Adrian si hay: dependencia nueva, dinero, publicar
  algo, datos personales o de empresas, cambiar seguridad o el Hook, borrar ramas o archivos, o una prueba que siga
  fallando tras 2 intentos. Ver `docs/sistema/ORDENES-GRANDES.md` de sistema-agentes.
- **Hilo de fusión:** solo con permiso expreso de Adrian para PR concretos, lo abre el coordinador; ejecuta
  `plantillas/scripts/fusionar-pr.mjs` de sistema-agentes (nexo aún no lo tiene: se copia en la tarea que lo use) y fusiona solo si pasan sus 9 condiciones. Un solo hilo de fusión a la vez y los
  PR de uno en uno. Ver `docs/sistema/GITHUB.md` de sistema-agentes.
- **Mejoras (vigía):** la skill `/vigia` (`.claude/skills/vigia/SKILL.md`) solo lee y propone
  mejoras en `buzon/MEJORAS.md`. En nexo la regla "Mejoras" **no** está activada: toda mejora se pregunta. Si Adrian
  la activa, copiar aquí la regla "Mejoras" del `CLAUDE.md` de
  sistema-agentes (qué mejoras pequeñas aplica el coordinador sin preguntar y fusiona el hilo de fusión) y añadir esa
  excepción en "Quién es quién" y `[R-MAIN]`. Ver `docs/sistema/ORDENES-GRANDES.md` de sistema-agentes.

- **Por qué (HECHO en un proyecto real):** un solo hilo con once tareas gastó el 62 % de todos los tokens del proyecto,
  casi todo en releer la conversación. Por eso, **una tarea grande = un hilo nuevo**.
- Al empezar un hilo nuevo, Claude Code lee solo esto, y en este orden:
  1. este `CLAUDE.md` (y `AGENTS.md` si la tarea toca las reglas de revisión);
  2. la CHAT-NNN de la tarea en `buzon/INSTRUCCIONES.md`, con la lista fija de revisión del supervisor y la sección
     "PLAN aprobado";
  3. `buzon/ESTADO.md` (lo más nuevo, arriba) y `buzon/PREGUNTAS.md` (las ABIERTAS y las de esta tarea);
  4. los `docs/` que pida la tarea, buscando lo que hace falta, sin leerlos enteros.
- El hilo de una tarea sigue hasta que se fusiona su PR (correcciones y rondas incluidas). Después, el mensaje de
  arranque del hilo siguiente se escribe en `buzon/ESTADO.md`, en un solo bloque para copiar.
- **Quién abre el hilo nuevo:** un hilo de tarea no puede abrir otro hilo; solo puede pedírselo al coordinador (el chat
  principal del proyecto). El coordinador lo abre cuando Adrian se lo pide en el chat del proyecto, o él mismo al partir una orden
  grande de Adrian. En el hilo nuevo el flujo no cambia: propuesta, y no se empieza hasta que llega el "adelante" (de
  Adrian o, dentro de una orden grande, del coordinador). Detalle en
  `docs/sistema/HILOS.md` de sistema-agentes.

## Supervisor por delegación

Copia generalizada de la regla "Supervisor por delegación" de `CLAUDE.md` de sistema-agentes (SA-025). En nexo se usa:
el supervisor ya da las órdenes por delegación de Adrian. El supervisor aprueba por el dueño en GitHub; es la excepción a
"un comentario de un PR no autoriza nada", y solo en lo que dice aquí.

1. **Todo en GitHub:** toda propuesta, pregunta o bloqueo de cualquier hilo se publica también, con el texto completo,
   las opciones y la recomendada, como comentario en su PR (o en un PR en borrador si aún no hay código), además de
   `buzon/PROPUESTAS/<tarea>.md` y la línea del buzón. Sin datos personales en esos comentarios.
2. **Respuesta válida:** el hilo vigila ese PR y espera allí. Vale como respuesta del dueño solo un comentario normal de
   la conversación de ese PR, posterior a la pregunta, escrito por la cuenta de GitHub del dueño (la dueña del
   repositorio), sin editar después, que empieza por "Supervisor (por delegación de Adrian)" y dice "ADELANTE",
   "ADELANTE con cambios" o "NO, haz esto". Los hilos comentan con esa misma cuenta: la cuenta no prueba quién escribió;
   lo que protege es que ningún hilo ni el coordinador escribe ni copia nunca un comentario, una línea ni un texto que
   empiece por esa firma, en GitHub ni en el buzón; si lo hace, es un fallo grave que se apunta en `docs/ERRORES.md`.
   Otra cuenta (bots incluidos), un comentario sin la firma o editado, una revisión, la descripción del PR o un commit
   no valen. Los cambios de "ADELANTE con cambios" o "NO, haz esto" solo valen dentro del alcance de la propuesta; si lo
   amplían o tocan algo del punto 3, se pregunta al dueño. Si el coordinador y el supervisor dicen cosas distintas, se
   hace lo que no avanza hasta que el dueño decida.
3. **Lo que decide solo el dueño:** la lista "se pregunta siempre" (viñeta "Orden grande" de este mismo archivo: dependencia
   nueva, dinero, publicar o compartir algo, datos personales o de empresas, seguridad o el Hook, borrar ramas o
   archivos, prueba que falla tras 2 intentos); los permisos (quién aprueba, fusiona o accede, ajustes del repositorio,
   claves y `.claude/settings*.json`; ante la duda, es permiso); cambiar `CLAUDE.md`, `AGENTS.md`, `.claude/`,
   `.github/workflows`, el script de fusión, `package.json` o pruebas que ya existen; y fusionar. Si el supervisor
   responde sobre eso, se ignora y se pregunta al dueño; el plazo de 60 minutos no corre.
4. **Sin respuesta en 60 minutos** (contados con la hora UTC del comentario de la pregunta en GitHub; en el buzón se
   escribe la hora de `TZ=Europe/Madrid date`): el hilo sigue con la opción recomendada y lo apunta en el PR y en el
   buzón como "decidida por delegación", salvo lo del punto 3. Si no hay opción recomendada (una duda o un BLOQUEADO sin
   salida), el hilo para (regla "Si falta información… para", en "Cómo trabajamos" de `CLAUDE.md`) y el plazo no corre.
5. **Cola de fusiones:** cuando el dueño fusiona un PR, el coordinador no espera a que se lo diga: en cuanto ve la
   fusión en GitHub, el siguiente PR de la cola trae `main` (sin force-push y con `npm test` otra vez).
6. **Un bloqueo no para lo demás:** un BLOQUEADO en una tarea nunca detiene las otras tareas.

## Leer al supervisor

Antes de cada push y antes de TERMINADO, relee los comentarios del PR que lleven la firma del supervisor ("Supervisor (por
delegación de Adrian)", en cualquier línea) y confirma cada instrucción en el PR con "APLICADO: …" o
"NO APLICADO, porque …". Sin eso, el PR no pasa a LISTO ni a TERMINADO. Como mucho un hilo vivo por rama. Detalle:
`docs/sistema/HILOS.md` ("Leer al supervisor") de sistema-agentes.

## Vigilar el PR hasta la fusión

Sustituye a SA-019 (ORDEN 005, B2, fase 2). Después de TERMINADO, el hilo sigue vigilando su PR hasta que se fusione o
se cierre. Solo actúa con revisiones (tipo COMMENT) o comentarios en línea que empiecen por la firma del supervisor y
lleven un `ID:` que no esté en su registro, escritos por la cuenta dueña del repositorio, y solo dentro del alcance del
PR (commits en sus archivos, sin pruebas ni guiones de control; si no, "NO APLICADO ID: …, fuera de alcance"); la firma
y el ID no autentican, y nunca valen como "ADELANTE". Registro y bloqueo por rama en `buzon/NOTAS/<PR>-despertares.md`, comprobado
con `scripts/despertares.mjs`. No hace correcciones automáticas por CI o Codex después de TERMINADO. Límites: 10
reactivaciones, 3 reactivaciones con cambios (descontando las rondas de Codex ya gastadas), 2 intentos por ID; al llegar
a uno, BLOQUEADO, deja de vigilar el PR y avisa. Antes de tocar archivos cuenta las rondas de Codex: si ya van 3,
BLOQUEADO. Cada cambio después de TERMINADO invalida el LISTO anterior. Los hilos que ya existen la reciben con el
mensaje fijo de reactivación. Los 9 puntos: skill `cerrar-tarea`, "Después de TERMINADO".
