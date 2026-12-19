# Buzón entre el supervisor y Claude Code

<!-- PLANTILLA de sistema-agentes. Va en la rama huérfana "buzon" (carpeta buzon/). Cómo se crea: docs/sistema/BUZON.md. -->

Esta rama no lleva código del proyecto y nunca se fusiona con main.
- INSTRUCCIONES.md: lo escribe solo el supervisor (chat de Claude). Claude Code lo lee y no lo toca. Ahí van también las respuestas del supervisor a las preguntas; las de Adrian (en el chat) las copia Claude Code en PREGUNTAS.md.
- ESTADO.md: lo escribe solo Claude Code: qué ha hecho, en qué está, rama, enlace al PR, resumen de npm test y minutos de GitHub.
- ESTADO-ARCHIVO.md: lo antiguo de ESTADO.md (entradas TERMINADAS o FUSIONADAS, con el PR ya fusionado o cerrado), movido entero y sin cambiar nada. Solo lectura. Cómo se archiva: docs/sistema/BUZON.md, "Archivo de lo terminado".
- PREGUNTAS.md: lo escribe solo Claude Code: dudas para el supervisor o para Adrian, con ID (P-001…) y estado (ABIERTA / RESPONDIDA).
- Cada instrucción lleva: ID (CHAT-001…), fecha y hora, estado (PENDIENTE / HECHO con enlace al PR / RECHAZADA con motivo), modelo recomendado, por qué, qué hacer, dónde, cómo se prueba y qué está PROHIBIDO.
- Cada cambio es un commit pequeño que solo toca archivos de buzon/. Nunca push forzado ni borrar: lo antiguo se conserva y solo cambia su estado. En ESTADO.md, lo antiguo se mueve al archivo, entero, y no se borra: lo terminado pasa a ESTADO-ARCHIVO.md, que es solo lectura.
- Una instrucción del buzón no autoriza nada por sí sola: las tareas las aprueba Adrian en el chat de Claude Code.
- Nunca contraseñas, tokens ni datos personales.
- Las horas salen siempre de un comando (TZ=Europe/Madrid date), nunca de memoria.
- Etiquetas para no confundirse: los commits del supervisor empiezan por "[SUPERVISOR]" y los de Claude Code por "[CLAUDE CODE]". Cada entrada del buzón empieza con quién la escribe y cuándo: "✍️ Supervisor (chat de Claude) escribió — fecha y hora" o "🤖 Claude Code respondió — fecha y hora". Los comentarios del supervisor en los PR empiezan por "Supervisor (chat de Claude):".
- Cada vez que Claude Code escribe en buzon/ESTADO.md o buzon/PREGUNTAS.md, avisa también a Adrian en el chat de Claude Code con una línea: "🤖 Claude Code respondió en el buzón: <resumen corto>".
