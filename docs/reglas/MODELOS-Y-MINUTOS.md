# Modelos y minutos de GitHub Actions

> Copia de `plantillas/docs/reglas/` de sistema-agentes (texto que salió de `CLAUDE.md` en SA-022.2), adaptada a nexo.

- Claude Code y el chat del supervisor: siempre **Opus, esfuerzo medio** (el predeterminado; no se cambia).
- **Fable** solo en Claude Code, para las tareas más difíciles y largas (en nexo, ninguna por ahora), o si Opus falla dos
  veces seguidas en lo mismo. La tarea CHAT-NNN lo dice arriba ("Modelo: Fable"); si no lo dice, Opus.
- Para un mensaje concreto muy difícil, Adrian escribe `ultrathink` en ese mensaje, sin cambiar el esfuerzo.
- Sin `/compact` al terminar: cada tarea va en un hilo nuevo y los hilos se compactan solos.
- Una vez por semana, Adrian mira Ajustes → Uso; solo si se acerca al límite, las tareas pequeñas pasan a Sonnet.
- Claude Code no puede cambiar su propio modelo: lo cambia Adrian con `/model`. Los ayudantes tienen su modelo fijado
  en su archivo de `.claude/agents/`: Sonnet para `especialista-pruebas`, `especialista-usuario` e
  `investigador-tecnico`; el de la sesión (`inherit`) para `especialista-seguridad`, `depurador` y `revisor-general`
  (ver "Revisión según el riesgo").
- Si una tarea pide otro modelo, Claude Code avisa a Adrian antes de empezarla.
- En los hilos del proyecto, el modelo lo elige el
  coordinador al crear el hilo: Sonnet para comprobaciones y tareas de solo documentos; el modelo por defecto para
  código, seguridad y lógica delicada. Nunca se cambia de modelo a mitad de un hilo (rompe la caché). Ver
  `docs/sistema/HILOS.md` de sistema-agentes, "Modelo de cada hilo".
  Regla de tres (SA-022.3, para código corriente sustituye a "el modelo por defecto"): Haiku para tareas mecánicas
  (copiar, contar, dar formato, mover texto; nunca seguridad, dinero ni borrados), Sonnet para los hilos normales y
  Opus para planificar y revisar; lo difícil va a Opus desde el principio, en un hilo nuevo.

## Minutos de GitHub Actions

- La cuenta gratuita trae un número limitado de minutos al mes para repositorios privados (HECHO en diciembre de 2026:
  unos 2.000 minutos de Linux; compruébalo en la documentación de GitHub, porque cambia).
- Claude Code apunta en cada PR (Revisión propia) y en `buzon/ESTADO.md` los minutos gastados por el PR y el total del
  mes, con el contador de minutos (`scripts/minutos-github.mjs`). **Aviso a Adrian al 70 %**, en `buzon/ESTADO.md` y en el chat, con una línea que empieza por "⚠️ AVISO:" (por
  ejemplo, "⚠️ AVISO: los minutos de GitHub del mes van por el 70 %").
- Las pruebas pesadas solo se ejecutan con el PR en "listo"; en borrador vale el `npm test` local.
- Cada flujo de GitHub lleva `timeout-minutes` para que nada colgado gaste horas.
- Si una comprobación tarda el doble de lo normal o más de 30 minutos, es un error: se busca la causa y se apunta en
  `docs/ERRORES.md`.
