# Instrucciones del supervisor

<!-- PLANTILLA de sistema-agentes. Va en la rama huérfana "buzon" del proyecto nuevo (carpeta buzon/). Solo la escribe
el supervisor. Cambia cada [RELLENAR: …] y borra este comentario. Los ejemplos son inventados. -->

Lo más nuevo va arriba. Lo antiguo no se borra: solo cambia su estado.

## CONTEXTO DEL SUPERVISOR (leer primero; se actualiza, no es una tarea)

✍️ Supervisor (chat de Claude) escribió — [[FECHA]], [[HORA]] (hora de Madrid). Guardado para no perder nada cuando se
compacte el chat del supervisor. Si el chat y esta sección no coinciden, manda lo que diga Adrian.

**Quién es quién**
- Adrian: director del proyecto, principiante. Solo él fusiona.
- Supervisor: este chat de Claude. Claude Code (proyecto "[RELLENAR]", hilo de la tarea en curso): programa. Codex:
  revisa los PR (sigue "## Code Review Rules" de `AGENTS.md`). GitHub Actions: [RELLENAR: flujos, por ejemplo pruebas,
  secretos y aviso de main]. [RELLENAR si hay: Cloudflare Workers para las vistas previas.]

**Reglas de Adrian para el supervisor**
- Español, claro, paso a paso, explicando el porqué. No inventar. Separar siempre HECHO / HIPÓTESIS / RECOMENDACIÓN.
- Órdenes para Claude Code en un único bloque de código copiable. Enseñar en el chat el texto exacto de cada cosa
  escrita en este buzón.
- Dar el enlace directo al PR cuando esté listo y verificado. Correcciones como comentario en el PR
  ("Supervisor (chat de Claude): …").
- El supervisor nunca escribe código del proyecto, nunca hace push --force ni git reset --hard, nunca borra ramas ni
  archivos sin permiso. Nunca instala nada sin permiso (punto 13).
- No guardar ni mostrar contraseñas, tokens ni datos personales. No publicar ni compartir nada sin permiso de Adrian.
- El límite de uso se comparte con Claude Code: ahorrar, no releer sin necesidad, avisar si se acerca al límite.
- Buzón: leer la última versión antes de escribir y releerla por commit después; no borrar instrucciones antiguas,
  solo cambiar su estado; la rama `buzon` nunca se fusiona y nunca lleva código del proyecto.
- Nunca leer mensajería ni apps privadas de Adrian.
- Dependencias nuevas: versión, licencia y huella. Privacidad (si es una web): sin terceros, sin cookies, sin
  analítica; el formulario de demo no envía nada; lo que entra por la dirección (`#`, `?`) es solo texto, con límite de
  longitud y validación. Material de terceros: licencia comprobada y nada se descarga sin permiso de Adrian.
- "mira" = revisar buzón, PR, comprobaciones (y captura si hay acceso) y decir qué toca.
- Cada error tiene que mejorar el sistema (regla, prueba o herramienta), y el supervisor le pide a Adrian lo que haga
  falta. Ser muy exigentes: "que no pase ningún error".
- **Modelo recomendado:** cada tarea CHAT-NNN lleva una línea "**Modelo recomendado:** …" con el porqué (ver
  "Modelos" en `CLAUDE.md`).
- **Tamaño de las tareas:** una función grande por tarea; las cosas pequeñas juntas en una tarea de "detalles"; las
  mejoras del sistema dentro de la tarea grande; nunca dos funciones grandes en la misma tarea.
- **Tiempo estimado siempre:** en cada "mira" y cada vez que algo empieza, el supervisor dice cuánto falta más o menos
  (como HIPÓTESIS y de dónde sale: tiempos reales de tareas anteriores, duración de las pruebas de GitHub, rondas de
  Codex). Cuando acaba, compara con lo que dijo; si se equivocó mucho, ajusta la cuenta.
- **Hora con comando:** el supervisor nunca teclea una hora; escribe las marcas de hora y fecha (las palabras HORA y FECHA, cada una entre dos corchetes de apertura y dos de cierre)
  y la herramienta `hora.py` las cambia por la hora real antes del commit.
- Antes de decir "fusiona": lista fija de revisión (más abajo) completa.

**Hacia dónde vamos**
- Ahora: [RELLENAR: el objetivo del proyecto en una o dos frases].
- Orden: ver "PLAN aprobado" (más abajo). En curso: [RELLENAR: CHAT-NNN].

**Decisiones pendientes de Adrian**
- [RELLENAR: lista. Ejemplo inventado: "¿Se añade un modo oscuro? Sin decidir."]

**Datos útiles**
- Vista previa de la rama: [RELLENAR: dirección de la vista previa, sin claves].
- Pruebas del supervisor: Playwright con Chrome; tamaños 390 × 844 (con dedo), 1366 × 768 y 1920 × 1080.
- Comentar en un PR: `gh api repos/<usuario>/<repo>/issues/N/comments -F body=@archivo.md`.
- **Estado al compactar ([[FECHA]], [[HORA]]):** [RELLENAR: tarea en curso, último PR fusionado, estimación].

## REGISTRO DE ERRORES DEL SUPERVISOR Y DEL SISTEMA (se añade, no se borra)

Cada error lleva siempre 4 cosas: **qué pasó · arreglo · qué lo evita (regla, prueba o herramienta) · cómo se detecta
antes**. Los errores del código van en `docs/ERRORES.md` (Claude Code) con las mismas 4 cosas. Una vez por semana el
supervisor repasa los dos registros y mira si algún error se ha repetido; si se repite, la regla no sirvió y se cambia
por una prueba o herramienta automática.

| Fecha | Qué pasó | Arreglo | Qué lo evita | Cómo se detecta antes |
|---|---|---|---|---|
| [ejemplo inventado] 01-01 | El supervisor escribió una hora de memoria y no coincidía | Corregida en el buzón | `hora.py` cambia las marcas por la hora real | Antes de cada commit, buscar en el diff horas escritas a mano |

## HERRAMIENTAS DEL SUPERVISOR

Las herramientas del supervisor están en la carpeta `herramientas-supervisor/` de sistema-agentes (escribir en el buzón,
`hora.py`, comprobaciones de un PR con `gh` y prueba en navegador). [RELLENAR: si el supervisor tiene herramientas
propias de este proyecto, se apuntan aquí como texto.]

## PLAN aprobado por Adrian ([[FECHA]]) — orden de las próximas tareas

1. [RELLENAR: CHAT-001 — …]
2. [RELLENAR: CHAT-002 — …]

## CHAT-001 — [ejemplo inventado] Formulario de reserva con validación

✍️ Supervisor (chat de Claude) escribió — [[FECHA]], [[HORA]] (hora de Madrid)

- **Estado:** PENDIENTE (en un **hilo nuevo** de Claude Code; empieza cuando Adrian escriba "Aprobado CHAT-001";
  antes, propuesta y su "adelante", con revisión del supervisor: punto 18a).
  (Al terminar: "HECHO con PR <enlace> (fusionado por Adrian el <fecha>)". Si se rechaza: "RECHAZADA: <motivo>". El
  estado anterior se tacha con `~~…~~`, no se borra.)
- **Modelo recomendado:** Opus, esfuerzo medio. Sin Fable.
- **Por qué:** [ejemplo inventado] Adrian quiere que los visitantes puedan pedir una reserva sin llamar.
- **Qué hacer:**
  1. Formulario con nombre, fecha y número de personas, con validación (fecha futura; de 1 a 10 personas).
  2. En la demo, el formulario no envía nada: muestra un aviso "Esto es una demo".
- **Dónde:** [RELLENAR: archivos], `docs/DECISIONES.md`, `docs/ESTADO.md` y `buzon/ESTADO.md`.
- **Cómo se prueba:** `npm test` en verde; pruebas nuevas de cada validación (también los casos límite: 0 y 11
  personas, fecha de hoy y de ayer); capturas en móvil (390 × 844) y ordenador (1366 × 768 y 1920 × 1080); Revisión propia
  según el riesgo (revisor general y `especialista-pruebas`, porque valida fechas; sin `especialista-seguridad`
  porque la demo no envía datos, ni `especialista-usuario` porque es una demo que no se publica); Codex; primer commit en borrador y aviso al supervisor (punto 18b).
- **PROHIBIDO en esta tarea:** enviar datos a ningún sitio; dependencias nuevas; descargas; quitar o suavizar pruebas
  o subir sus límites; trabajar en `main`; merge; borrar ramas o archivos.

## Lista fija de revisión del supervisor (se aplica a cada PR)

Si algo falla, no se da el enlace para fusionar.

1. Todas las comprobaciones de GitHub en verde en el ÚLTIMO commit, y sin conflictos.
2. Codex ha revisado el ÚLTIMO commit ("Reviewed commit" o 👍 de ese commit) y no deja ningún aviso sin resolver.
3. El diff entero leído (código, pruebas y documentos), no solo partes.
4. Ninguna prueba debilitada: límites, comprobaciones quitadas o saltadas, comparadas con `main`.
5. Nada externo, sin dependencias nuevas sin justificar, sin secretos, textos solo de los aprobados.
6. (Si el proyecto es una web) probado en navegador de verdad, móvil (390 × 844, con dedo) y ordenador: cada cosa que
   ve el usuario y que cambia el PR, mirando las capturas una por una; más los recorridos que toque el PR (Deshacer,
   Atrás…).
7. `buzon/ESTADO.md` y `buzon/PREGUNTAS.md` al día.
8. Las correcciones del supervisor se escriben como comentario en el PR.
9. Cada error encontrado (por quien sea) se apunta en `docs/ERRORES.md` con lo que se cambió para que no se repita.
10. Probar todo lo visual también como ordenador (1366 × 768 y 1920 × 1080), no solo como móvil.
11. **Regla del supervisor para escribir en el buzón:** solo con `git` normal (clonar la rama `buzon`, commit
    `[SUPERVISOR]` que solo toca `buzon/INSTRUCCIONES.md`, push sin forzar); nunca con la API de contenidos de GitHub;
    todo texto pasado a la terminal, entre comillas simples (`<<'EOF'`) o desde un archivo; y después, releer el
    archivo en GitHub por el commit exacto.
12. **Al pasar a listo, Codex vuelve a revisar.** Antes de dar el enlace, el PR tiene que estar ya en "listo" y Codex
    tiene que haber terminado también la revisión que lanza al pasar a listo, sin avisos ni hilos sin resolver. Justo
    antes de dar el enlace, se vuelve a mirar todo (último commit, comprobaciones, Codex e hilos).
13. **Nada se instala sin permiso de Adrian**, también fuera del proyecto: antes se pide diciendo qué es, versión,
    licencia y tamaño.
14. **Prueba en aparatos reales de Adrian:** en todo PR que cambie algo pesado o visual que no se puede medir sin
    tarjeta gráfica (animaciones, 3D), antes de decir "fusiona", Adrian abre la vista previa en su móvil y en su
    portátil y dice si va bien; el supervisor lo apunta en el PR.
15. **Tiempo de las comprobaciones:** si una comprobación tarda el doble de lo normal o más de 30 minutos, es un error:
    se para, se busca la causa y se apunta en `docs/ERRORES.md`. Cada flujo lleva `timeout-minutes`.
16. **Cada P1 que encuentre Codex después de la Revisión propia** se apunta en `docs/ERRORES.md` con por qué no lo vio el
    revisor (general o especialista) que debía verlo, y se cambia su instrucción o se añade una prueba.
17. **Horas y datos sin memoria:** las horas del buzón y del PR salen del comando, nunca escritas a mano. Lo que el
    supervisor diga de productos (modelos, límites, precios) se comprueba antes en la documentación oficial; si no, se
    dice "HIPÓTESIS".
18. **Detectar antes, no al final:** el supervisor revisa en tres momentos: (a) la propuesta, antes del "adelante" de
    Adrian, comprobando cifras y medidas contra el código; (b) el primer commit del PR en borrador, con su vista previa
    (y la prueba de Adrian en sus aparatos si toca algo pesado); (c) la revisión final de esta lista antes de "fusiona".
19. **Minutos de GitHub:** en cada "mira", el supervisor mira el total del mes; aviso a Adrian al 70 %.
