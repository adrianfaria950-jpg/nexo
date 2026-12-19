# Registro de errores y lecciones

<!-- Lecciones de proyectos anteriores, contadas de forma general: docs/sistema/LECCIONES.md de sistema-agentes. -->

Cada error debe mejorar el sistema, no solo el programa.

**Regla (también en `CLAUDE.md`):** cada error nuevo, lo encuentre quien lo encuentre (Codex, GitHub, el supervisor,
Adrian o Claude Code), se apunta aquí **en el mismo PR que lo corrige**. Una fila por error, lo más nuevo arriba. Nada
inventado: si no se sabe por qué no se encontró antes, se escribe "no se sabe". Una prueba que falla y pasa al
relanzarla sin cambios (prueba inestable) también se apunta aquí y se arregla, sin debilitarla, en la tarea siguiente.

Columnas:
- **Qué pasó:** el error, con palabras sencillas.
- **Quién:** quién lo encontró (y, si es un P1 que se escapó a los especialistas, cuál lo tenía que ver).
- **Por qué no se vio antes:** la razón comprobada (o "no se sabe").
- **Arreglo:** lo que se cambió (con el commit).
- **Qué lo evita:** la regla, prueba o herramienta nueva para que no se repita.
- **Cómo se detecta antes:** en qué momento y con qué se vería la próxima vez, antes de llegar a Codex o a Adrian.

| Fecha | PR | Qué pasó | Quién | Por qué no se vio antes | Arreglo | Qué lo evita | Cómo se detecta antes |
| ----- | -- | -------- | ----- | ----------------------- | ------- | ------------ | --------------------- |
| 19-12-2026 | #3 | `cierre-notas.mjs` y `despertares.mjs`, ejecutados por una ruta con un enlace simbólico, salían 0 sin comprobar nada (podían dar por bueno un cierre o un despertar). Viene de las plantillas de sistema-agentes. | Codex (P2, ronda 2) | Los guiones se copiaron tal cual y sus pruebas no los ejecutaban por un enlace. | Comparan las rutas reales con `realpathSync`, como `resumen-pruebas.mjs` (commit 2a002e3). | Prueba nueva: los dos guiones, ejecutados por un enlace, siguen saliendo 2 con un registro raro (falla sin el arreglo, comprobado). | Al copiar un guion de control, probarlo también por un enlace simbólico. |
| 19-12-2026 | #3 | La skill `cerrar-tarea` copiada pedía `scripts/cierre-notas.mjs`, `scripts/despertares.mjs` y `docs/LIMPIEZA.md`, que no se habían copiado: ningún PR de nexo se habría podido cerrar como manda la skill. | revisor-general (P1, Revisión propia) | La guía (paso 7) solo nombra `CLAUDE.md`, `AGENTS.md`, `docs/` y `.claude/`; nadie miró qué archivos piden las skills copiadas. | Copiados los dos guiones y `docs/LIMPIEZA.md`, con pruebas en `tests/guiones-cierre.test.mjs` (decisión de Adrian, D2; commits 7b33d2f y d996a09). | Pruebas de los dos guiones (salidas 0, 1, 2 y 3 y cada límite de despertares). | Al instalar, buscar en las reglas y skills copiadas cada `scripts/` y `docs/` que nombran y comprobar que existe. |
