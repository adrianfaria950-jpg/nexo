# Revisión antes de pedir revisión: el detalle

> Copia de `plantillas/docs/reglas/` de sistema-agentes (texto que salió de `CLAUDE.md` en SA-022.2), adaptada a nexo. La regla corta ("Revisión según el riesgo" y "Regla de Codex") sigue en `CLAUDE.md`.

1. **Revisión propia.** Antes de pasar un PR a "listo" (o de pedir otra ronda), Claude Code pega en el PR un
   comentario "Revisión propia" con:
   - el diff entero releído (código, pruebas y documentos), no solo las pruebas, y el **cuerpo del PR** (sin
     "@codex" dentro: las peticiones a Codex van solo en comentarios);
   - si se cambió alguna prueba: cuál, por qué y la confirmación de que no se ha debilitado comparada con `main`
     (ningún límite subido, ninguna comprobación quitada o cambiada para que pase, nada saltado);
   - (si el PR toca algo pesado, como animaciones o 3D) el tiempo por imagen en el móvil, en el caso más cargado;
   - los minutos de GitHub Actions gastados por el PR y el total del mes (contador de minutos), y cuánto tardó la
     comprobación de pruebas de GitHub en el último commit;
   - lo que NO se ha podido comprobar, dicho claramente.

   Cuando nexo sea una web, se añaden aquí la prueba a mano en un navegador de verdad y las capturas (ver la plantilla
   `plantillas/docs/reglas/REVISION.md` de sistema-agentes).


   Por qué (dos pruebas comparativas de sistema-agentes, SA-013 y SA-015): con el revisor general solo y con los
   especialistas salió la misma nota (en la SA-015, 20 de 20 los dos en el examen del supervisor), pero los
   especialistas gastaron casi el triple (SA-013) y 3,6 veces más (SA-015) uso. Se guardan para lo que puede hacer
   daño de verdad, y una sola vez.

   **Especialistas.** Cada uno tiene su profesión y su lista. Cada uno recibe el diff, la lista
   fija de revisión del supervisor (`buzon/INSTRUCCIONES.md`) y las "Code Review Rules" de `AGENTS.md`, pero **no las
   conclusiones de Claude Code** (para que su opinión no salga contagiada). Su lista, sus puntos de "Ningún punto sin
   dueño" y sus herramientas están en su archivo de `.claude/agents/`:
   1. **Especialista en seguridad y privacidad:** `.claude/agents/especialista-seguridad.md` (solo lee).
   2. **Especialista en pruebas y rendimiento:** `.claude/agents/especialista-pruebas.md` (ejecuta pruebas y
      mutaciones, pero solo cambia cosas en una copia temporal).
   3. **Especialista en lo que ve el usuario:** `.claude/agents/especialista-usuario.md` (prueba en un navegador de
      verdad, pero solo cambia cosas en una copia temporal).

   **Cuándo:** según "Revisión según el riesgo" (arriba). En nexo no hay nada más que cuente como datos reales, lógica
   delicada o web de cliente. El **revisor
   general** es un subagente que NO ha escrito el cambio y recibe el diff, la lista fija del supervisor y las "Code
   Review Rules" de `AGENTS.md`, sin las conclusiones de Claude Code. Si un especialista lanzado no tiene nada que
   mirar en un PR, lo dice en una línea; no se salta.

   **Modelo de los ayudantes** (fijado en cada archivo de `.claude/agents/`): `especialista-pruebas`,
   `especialista-usuario` e `investigador-tecnico` usan **Sonnet** (comprueban, ejecutan pruebas y leen
   documentación, y así gastan menos uso); `especialista-seguridad`, `depurador` y `revisor-general` usan el mismo
   modelo que la sesión (`inherit`), porque buscar fallos de seguridad, la causa de un error o revisar todo el PR pide
   más razonamiento.

   En la "Revisión propia" se pega qué revisó cada uno y qué encontró, aunque no encuentre nada. Lo que encuentren se
   corrige antes de pedir revisión a Codex.

   **Las correcciones también se revisan.** Después de corregir avisos de Codex, del supervisor o de Adrian, y antes
   de pedir otra ronda o de pasar a "listo", Claude Code lanza el revisor general sobre el diff de la corrección (los
   especialistas hacen una sola pasada y no se repiten), y lo pega con su Parte en una adenda de la Revisión propia.
   (Lección de un proyecto real: una corrección de dos P2 se subió sin revisar y Codex encontró que no tenía prueba.)

   **Revisores que aprenden.** Cada P1 que encuentre Codex, el supervisor o Adrian después de la Revisión propia se
   apunta en `docs/ERRORES.md` en el mismo PR que lo corrige, con qué revisor lo tenía que ver y por qué no lo vio;
   y se cambia su instrucción en su archivo de `.claude/agents/` o se añade una prueba que lo habría encontrado.

   **Ningún punto sin dueño.** Además de su lista, cada especialista responde de los puntos de la lista fija del
   supervisor y de las "Code Review Rules" que le tocan (están en su archivo de `.claude/agents/`); el revisor
   general, que va en todo PR, los comprueba todos. Claude Code hace el seguimiento de los puntos
   1, 2, 7, 8 y 12 (comprobaciones de GitHub, Codex, buzón, correcciones del supervisor y revisión de Codex al pasar a
   "listo"), una tarea por PR, `docs/ESTADO.md` y `docs/DECISIONES.md` al día, y el resumen de `npm test` en el PR.

   El revisor general está en `.claude/agents/revisor-general.md` (solo lee): su lista son todos los puntos de la lista
   fija y las "Code Review Rules" enteras.

   **Parte de supervisión (obligatorio).** Toda "Revisión propia" lleva una tabla con cada revisor lanzado (el revisor
   general y los especialistas que tocaron) y **cada punto de su lista**, y para cada punto:
   - "hecho", o "no aplica" con el motivo;
   - lo que encontró;
   - lo que se corrigió (con el commit);
   - lo que NO se corrigió, con su motivo.

   Lo encontrado que no se corrige solo puede quedarse así si es un falso positivo (explicado) o con permiso escrito de
   Adrian; si no, se corrige.

   **Si un revisor se salta un punto de su lista** (ni "hecho" ni "no aplica" con motivo), **el PR no está listo**: se
   vuelve a lanzar ese revisor para ese punto antes de pasarlo a "listo".

   Los puntos que solo se pueden comprobar después (1, 2 y 12 de la lista fija: comprobaciones de GitHub, Codex y su
   revisión al pasar a "listo") se marcan en el Parte "pendiente: se comprueba después" y se cierran con "hecho" en un
   comentario final del PR antes de escribir TERMINADO.

   En `docs/ESTADO.md` ("Revisores por PR") se apunta, por PR, cuántas rondas de Codex hicieron falta y cuántos fallos
   encontró cada revisor, para saber si compensa.
3. **Codex con foco.** Cada ronda se pide con un comentario en el PR (nunca en el cuerpo) que dice en qué fijarse según
   lo que toca el PR. Ejemplo inventado: "@codex review fíjate en el botón Atrás del móvil y en el formulario de
   reservas". En todo PR que toque un formulario, lo que entra por la dirección (`#`, `?`) o el historial del
   navegador, la ronda pide a Codex que se fije también en eso. (`@codex security review` ha fallado siempre con "Something went wrong": no se pide; la seguridad la
   cubren el revisor general y, cuando toca, el especialista en seguridad.)
5. **Registro de errores.** Cada error nuevo, lo encuentre quien lo encuentre, se apunta en `docs/ERRORES.md` en el
   mismo PR que lo corrige, con sus 4 cosas: qué pasó, arreglo, qué lo evita (regla, prueba o herramienta) y cómo se
   detecta antes (más quién lo encontró y por qué no se vio antes).
6. **Pruebas inestables.** Una prueba que falla y pasa al relanzarla sin cambios no se ignora: se apunta en
   `docs/ERRORES.md` y se arregla, sin debilitarla, en la tarea siguiente.
7. **No dejar a Adrian esperando.** Después de subir un cambio, de pedir una ronda a Codex o de pasar el PR a "listo",
   Claude Code **no termina su turno**: cada 1–2 minutos mira las comprobaciones de GitHub del último commit y el
   resumen de Codex de ese mismo commit, durante 30 minutos como mucho.
   - **Pasar a "listo" también lanza una revisión de Codex:** se espera a que termine antes de escribir TERMINADO. Si
     deja avisos, se corrigen los P0 y P1 (y los P2/P3 que merezca la pena corregir en ese PR; los demás se apuntan
     para una tarea de detalles, sin cambiar nada) y, si se cambió algo, se pide la ronda siguiente, sin pasar del
     límite de rondas (punto 4).
   - En cuanto estén, **sigue solo** con el paso siguiente (corregir, o Revisión propia final, pasar a "listo", buzón y
     aviso a Adrian), sin pasar del límite de rondas (punto 4).
   - Si pasan los 30 minutos sin respuesta, escribe en `buzon/ESTADO.md` y en el chat una línea clara:
     "⏳ ESPERANDO a <Codex/GitHub> desde HH:MM. Cuando quieras, escríbeme 'sigue'." y termina.
   - (Si la herramienta tiene avisos automáticos de GitHub, se usan en lugar de mirar cada 1–2 minutos. HECHO: los
     hilos de Claude Code en la nube los tienen; se usaron en sistema-agentes en la SA-001.)

## Tamaño de las tareas

- Una función grande por tarea. Nunca dos funciones grandes en la misma tarea.
- Las cosas pequeñas se juntan en una sola tarea (por ejemplo, una tarea de "detalles").
- Las mejoras del sistema (reglas, pruebas, herramientas) van dentro de la tarea grande que las necesita.
- Lo pequeño que encaje con una tarea grande se mete en ella.
- Si una tarea sale muy grande, se propone partirla en varios PR seguidos dentro del mismo hilo (el siguiente empieza
  cuando se fusiona el anterior).

## Aviso final a Adrian

Solo cuando las pruebas estén en verde y no quede ningún comentario P0 o P1 sin resolver:

- Qué se hizo, en 2 o 3 frases sencillas.
- Resultado de las pruebas.
- Resultado de la revisión de Codex.
- Y exactamente la frase: "Revisado: puedes fusionar el PR #N".

Si falta algo de lo anterior: "NO fusiones todavía el PR #N: [motivo]".
