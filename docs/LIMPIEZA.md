# Limpieza pendiente

Detalles menores (P3) que se encontraron y que no se corrigen en su PR. Cada uno dice de dónde sale. Cuando una tarea
los arregle, se tachan aquí con el PR.

| Fecha | De dónde sale | Detalle | Por qué se deja |
| ----- | ------------- | ------- | --------------- |
| 19-12-2026 | PR #3, Codex ronda 2 (P2) | `scripts/despertares.mjs` comprueba por separado el límite de cambios y el de rondas: con 2 rondas gastadas y un CAMBIO todavía sin revisar, otro `--cambios --rondas 2` sigue saliendo 0, aunque la regla dice que solo caben 3 − N cambios. | Cambia el significado de un guion de control que viene de las plantillas de sistema-agentes: se decide y se arregla allí, y luego se copia aquí. Aviso al coordinador de sistema-agentes desde el hilo de esta tarea (sin tocar ese repositorio). Mientras tanto lo cubre la regla escrita: antes de tocar archivos se cuentan las rondas de Codex y, si ya van 3, BLOQUEADO. |
