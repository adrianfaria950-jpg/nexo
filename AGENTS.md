# Instrucciones para agentes (Codex y otros) — nexo

nexo es un proyecto de prueba del sistema de trabajo de sistema-agentes, hecho con Node.js. Todavía no es una web.
El repositorio es **público**.
Todo el proyecto va en español, también las revisiones.
Las reglas completas del proyecto están en `CLAUDE.md` y el plan en `docs/PLAN.md`.

## Code Review Rules

Escribe la revisión en español y con palabras sencillas: el dueño del proyecto es principiante.

### Revisión general

- **Contratos:** que lo que el código promete (funciones, componentes, datos, el comentario de documentación de cada
  función) se cumpla, aunque las pruebas pasen, y que no rompa lo que ya existe.
- **Casos límite:** valores vacíos, entradas no válidas, divisiones entre cero, textos largos, pantallas muy pequeñas o
  muy grandes, datos `[PENDIENTE]`.
- **Pruebas que faltan:** cambios sin pruebas que los comprueben, o pruebas que no fallarían si el código estuviera mal.
- **Secretos:** contraseñas, claves, tokens o datos personales en el código, los commits o los documentos. [R-SECRETOS]

### Marcar como grave (P0/P1)

- Cualquier nombre de empresa, dato personal (nombres, teléfonos, correos) o clave en el código, los documentos o los
  commits: el repositorio es público. [R-PUBLICO]
- Datos, plazos o promesas inventados. [R-NADA-INVENTADO]
- Material de terceros (texturas, modelos, imágenes, tipografías) sin su licencia comprobada y apuntada, o una skill o
  programa de terceros instalado o ejecutado sin "APROBADO EJECUCIÓN" de Adrian. [R-TERCEROS]

### Marcar también como grave (P1): revisiones exigentes

- **Una prueba debilitada:** un límite subido, una comprobación quitada o cambiada para que pase, o una prueba saltada
  (`skip`, `todo`, o una condición que la salta), comparada con `main`.
- **Un cambio de comportamiento sin una prueba que lo compruebe** (una prueba que fallaría sin el cambio).
- **Código que solo sirve para las pruebas y se ejecuta en el programa real.** Lo que pidan las pruebas se calcula solo
  cuando lo piden.
- **Trabajo pesado que se puede evitar y se repite muchas veces** (en cada imagen de una animación, en cada movimiento
  del dedo o del ratón, en cada petición): crear objetos, recorrer listas enteras o medir la página cada vez.
- **Estados que se quedan mal** tras Deshacer, Atrás del móvil o del navegador, Esc, girar la pantalla o cambiar de
  tamaño: botones que no corresponden, pasos de más en el historial, vistas con el tamaño anterior.
- **El dedo que mueve lo que no debe:** que mueva la página cuando debía mover una zona que se arrastra (un plano, un
  mapa, una maqueta), o al revés, o que un segundo dedo cambie lo que mueve el primero.
- **Accesibilidad de los controles:** botones sin nombre para lectores de pantalla o que no se pueden usar con el
  teclado.
- **Una acción del usuario sin respuesta que se vea:** un botón que no cambia nada en la pantalla ni da un aviso que se
  lea sin bajar la página, o cuya respuesta no se entiende.
- **Una vista que no enseña lo que promete:** una vista inicial tapada, cortada, vacía o demasiado cerca, en el móvil
  o en el ordenador.
- **Un aviso que nombra la medida o la causa equivocada** (por ejemplo, "falta largo" cuando lo que falta es fondo).

### Informar también de los avisos P2

Además de los P0 y P1, informa también de los **P2** (fallos menos graves pero reales: un caso límite roto, un
recorrido poco habitual que deja mal la pantalla, una prueba que no comprueba lo que dice). Adrian prefiere
corregirlos antes de fusionar.

### Reglas de trabajo graves

- Trabajar directamente en `main` o hacer merge: nunca. Solo Adrian fusiona, salvo un hilo de fusión con su permiso
  expreso para esos PR (script de fusión con sus condiciones, ver "Órdenes grandes y varios hilos" en `CLAUDE.md`). Los
  hilos de tarea nunca fusionan. [R-MAIN]

### Otras reglas que deben cumplirse

- Una tarea por PR, con cambios pequeños; nada fuera de lo que pide la tarea.
- Dependencias nuevas solo con permiso de Adrian y explicadas en el PR (versión, licencia, tamaño y por qué).
- `docs/ESTADO.md` actualizado y, si hubo una decisión técnica, `docs/DECISIONES.md`.
- `npm test` debe pasar y su resumen debe estar en el PR.
- Cada error que corrige el PR, apuntado en `docs/ERRORES.md` (qué pasó, quién lo encontró, por qué no se vio antes,
  arreglo, qué lo evita y cómo se detecta antes), y la "Revisión propia" de Claude Code en un comentario del PR.

## Comandos

- `npm ci` — instala las dependencias exactas.
- `npm test` — ejecuta las pruebas.
