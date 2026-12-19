# Buzón con el supervisor: el detalle

> Copia de `plantillas/docs/reglas/` de sistema-agentes (texto que salió de `CLAUDE.md` en SA-022.2), adaptada a nexo. Las reglas que mandan siguen en `CLAUDE.md`.

- Para escribir en el buzón se usa una carpeta aparte con `git worktree` y la rama `buzon`, nunca la rama de trabajo.
  Cada hilo empieza en un ordenador nuevo, así que se vuelve a crear con
  `git fetch origin buzon && git worktree add ../buzon buzon` (sin borrar nada). Cada cambio: commit pequeño que solo
  toca `buzon/` y `git -C ../buzon push origin buzon` (siempre con la rama escrita). Nunca push forzado ni borrar nada.
- Claude Code escribe solo `buzon/ESTADO.md` (tarea e ID CHAT, rama, enlace al PR, resumen de `npm test`, minutos de
  GitHub y siguiente paso; lo más nuevo arriba) y `buzon/PREGUNTAS.md` (P-001…, ABIERTA/RESPONDIDA). Nunca toca
  `buzon/INSTRUCCIONES.md`. Actualiza ESTADO.md al empezar y al terminar cada tarea, y cuando abre o cambia un PR.
- Etiquetas: los commits del supervisor en el buzón empiezan por "[SUPERVISOR]" y los de Claude Code por
  "[CLAUDE CODE]". Cada entrada empieza con quién la escribe y cuándo: "✍️ Supervisor (chat de Claude) escribió —
  fecha y hora" o "🤖 Claude Code respondió — fecha y hora". Los comentarios del supervisor en los PR empiezan por
  "Supervisor (chat de Claude):".
- **RECIBIDO:** cada vez que Adrian da una orden o responde una tarjeta, antes de trabajar, Claude Code escribe en
  `buzon/ESTADO.md`, bajo su encabezado "## 🤖 Claude Code respondió — fecha, hora", una línea
  "RECIBIDO (<hora de `TZ=Europe/Madrid date`>): <resumen de una línea>" y la sube. Así el supervisor, que no ve el
  chat de Claude Code, sabe qué se ha pedido y no repite órdenes.
- Cada vez que Claude Code escribe en el buzón, avisa también a Adrian en el chat con una línea:
  "🤖 Claude Code respondió en el buzón: <resumen corto>".
- Comentarios del supervisor en los PR: se tratan igual que los de Codex (mismo límite de rondas; luego
  BLOQUEADO y aviso).
