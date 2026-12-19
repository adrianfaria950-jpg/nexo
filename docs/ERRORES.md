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
| 19-12-2026 | tarea 4 | En el móvil, la pantalla Transacciones medía 394 px en un móvil de 390 px: la página se movía de lado y el navegador la achicaba. Las rejillas `1fr` crecían con el texto largo de los desplegables. | Claude Code (recorrido con navegador, antes del PR) | Se vio al tocar el menú de abajo, que dejó de responder en el guion. | Rejillas con `minmax(0, 1fr)` y campos con `min-width: 0` (primer commit del PR). | `scripts/capturas-navegador.mjs` comprueba el ancho de cada sección en el móvil. | Ejecutar ese guion antes de cada PR que toque pantallas. |
| 19-12-2026 | tarea 4 | La barra de presupuesto "Cerca del límite" salía negra y gruesa: la clase `aviso` de la barra chocaba con la de los avisos de abajo de la pantalla. | Claude Code (mirando las capturas, antes del PR) | Dos estilos con el mismo nombre de clase. | Clases propias `nivel-ok`, `nivel-alerta` y `nivel-pasado` (primer commit del PR). | Nombres de clase distintos por componente. | Mirar las capturas de cada estado (bien, cerca, pasado) antes del PR. |
| 19-12-2026 | tarea 4 | Algunos mensajes de error salían con el género mal ("La descripción es demasiado largo"). | Pruebas nuevas (antes del PR) | Un mismo mensaje para palabras masculinas y femeninas. | Mensajes neutros ("tiene demasiados caracteres", "Falta …") (primer commit del PR). | `tests/app-servidor.test.mjs` comprueba el texto. | Las pruebas de validación miran el mensaje, no solo el código. |
| 19-12-2026 | #4 | El error de `minutos-github.mjs` se corrigió en a51585e sin apuntarlo aquí en el mismo commit (solo en D3). | Codex (P1, ronda 2) | Se trató como decisión y no como error. | Esta fila y la de arriba (commit de la ronda 3). | La regla de `AGENTS.md` ("Cada error que corrige el PR, apuntado en `docs/ERRORES.md`"). | Antes de cada commit que corrige un aviso de Codex o de un revisor, añadir su fila aquí. |
| 19-12-2026 | #4 | `scripts/minutos-github.mjs` solo buscaba reintentos en las ejecuciones creadas el mes anterior. GitHub deja relanzar hasta 30 días después, así que una ejecución del 31 de enero relanzada el 1 de marzo no contaba en marzo: el total salía corto y podía esconder el aviso del 70 %. Viene de las plantillas de sistema-agentes. | Codex (P2, ronda 1) | El guion se copió tal cual, y sus pruebas solo cubrían el salto de un mes. | Mira las ejecuciones creadas los dos meses anteriores, con el mismo filtro de `updated_at` (commit a51585e; D3). | Prueba nueva en `tests/minutos-github.test.mjs`: creada el 31 de enero y relanzada el 1 de marzo, cuenta 10 minutos en marzo (falla sin el arreglo, comprobado). | Al copiar un guion que cuenta por fechas, comprobar sus límites contra la documentación oficial (aquí, los 30 días de reintento). |
| 19-12-2026 | #3 | `cierre-notas.mjs` y `despertares.mjs`, ejecutados por una ruta con un enlace simbólico, salían 0 sin comprobar nada (podían dar por bueno un cierre o un despertar). Viene de las plantillas de sistema-agentes. | Codex (P2, ronda 2) | Los guiones se copiaron tal cual y sus pruebas no los ejecutaban por un enlace. | Comparan las rutas reales con `realpathSync`, como `resumen-pruebas.mjs` (commit 2a002e3). | Prueba nueva: los dos guiones, ejecutados por un enlace, siguen saliendo 2 con un registro raro (falla sin el arreglo, comprobado). | Al copiar un guion de control, probarlo también por un enlace simbólico. |
| 19-12-2026 | #3 | La skill `cerrar-tarea` copiada pedía `scripts/cierre-notas.mjs`, `scripts/despertares.mjs` y `docs/LIMPIEZA.md`, que no se habían copiado: ningún PR de nexo se habría podido cerrar como manda la skill. | revisor-general (P1, Revisión propia) | La guía (paso 7) solo nombra `CLAUDE.md`, `AGENTS.md`, `docs/` y `.claude/`; nadie miró qué archivos piden las skills copiadas. | Copiados los dos guiones y `docs/LIMPIEZA.md`, con pruebas en `tests/guiones-cierre.test.mjs` (decisión de Adrian, D2; commits 7b33d2f y d996a09). | Pruebas de los dos guiones (salidas 0, 1, 2 y 3 y cada límite de despertares). | Al instalar, buscar en las reglas y skills copiadas cada `scripts/` y `docs/` que nombran y comprobar que existe. |
