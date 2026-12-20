# Auditoría completa de la app Nexo (main 255a36a)

Supervisor, 20-12-2026, 01:25 (hora de Madrid). Todo lo que pone VERIFICADO se ha comprobado de verdad: 91 pruebas del repositorio, ~70 comprobaciones propias contra la API (con 3 usuarios) y un recorrido en Chrome de verdad a 360, 412 y 1366 px, en modo claro y oscuro, con axe-core para la accesibilidad.

## Fallos (por gravedad)
| # | Gravedad | Fallo (VERIFICADO) | Dónde |
|---|---|---|---|
| 1 | Media | Sale la palabra **"null"** debajo de la lista de transacciones siempre que hay una sola página (casi siempre): `replaceChildren(..., null)` convierte el null en texto. | public/app.js, pintarLista (~línea 520) |
| 2 | Media | El **botón "+"** tapa la papelera de la última categoría también al final del todo (un 32 % a 360 px), así que no se puede pulsar bien. Durante el scroll tapa otras filas. | estilos.css `.flotante` + falta espacio abajo en `main` |
| 3 | Media | El **anillo de "Gastos por categoría"** sale como un círculo lleno con una sola categoría: al 99,999 % el principio y el final del arco, redondeados con toFixed(2), quedan en el mismo punto y el arco desaparece. | public/graficos.js, donut() |
| 4 | Baja | El **globo del gráfico** se queda fijo en el móvil después de tocar una barra y hacer scroll (solo se cierra al tocar fuera); tapa el gráfico. | public/graficos.js, solo `pointerleave` con ratón |
| 5 | Baja | **Contraste insuficiente (WCAG AA)** en modo claro: importes en verde (`.positivo`), `.etiqueta`, textos `p` de las tarjetas; y "Total gastado" sobre el anillo. | estilos.css |
| 6 | Baja | Se pueden crear categorías repetidas cambiando mayúsculas ("Mascotas" y "mascotas"). | servidor, categoriaNueva |
| 7 | Muy baja | El registro dice "Ya hay una cuenta con ese correo" y así revela qué correos existen (está limitado a 10 por IP en 15 min). | servidor, registro |
| 8 | Muy baja | axe: `nested-interactive` en los gráficos (rectángulos con role=button dentro del svg con role=img). | graficos.js |

## Lo que está bien (VERIFICADO)
- **Seguridad:** contraseñas con scrypt y sal; sesión con token aleatorio guardado como huella SHA-256 y cookie HttpOnly, SameSite=Lax y Secure en Render; protección CSRF (cabecera X-Nexo y Origin) con 403 comprobado; CSP estricta sin scripts en línea; sin innerHTML (no hay XSS: una descripción con `<img onerror>` se guarda y se exporta como texto); consultas SQL preparadas; límite de intentos por IP y por correo; cerrar sesión invalida la cookie en el servidor.
- **Separación de usuarios:** en categorías, transacciones, presupuestos, objetivos, resumen y CSV, el otro usuario recibe 404 o datos vacíos. No se puede usar la categoría de otro usuario.
- **Cálculos:** importes en céntimos enteros (0,10 + 0,20 = 0,30 exacto); el saldo acumulado, el ahorro del mes, el mes anterior, los presupuestos (99,50 de 100 = no agotado) y el rechazo a retirar más de lo ahorrado son correctos.
- **Validaciones:** rechaza importes 0, negativos, con 3 decimales, de más de 999.999.999,99 € y con texto; fechas imposibles (30-02, mes 13, antes de 1900); descripciones de más de 32 KB; tipos inventados.
- **Funciones:** las 12 que pedía Adrian están y funcionan: registro/entrada/salida, panel, crear/editar/borrar, categorías, gráficos, presupuestos (también copiar del mes anterior), objetivos con aportar/retirar, historial con buscador (sin tildes, con "%" escapado) y filtros, CSV (BOM, punto y coma y fórmulas neutralizadas) y modo claro/oscuro.

## Límites (no son fallos del código)
- En Render gratis, los datos se borran cuando la app se duerme (15 min sin uso).
- `node:sqlite` sigue marcado como experimental por Node.js.
- No probado: Safari/iPhone ni un lector de pantalla real.
