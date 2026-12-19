# Orden grande: <nombre corto>

<!-- PLANTILLA de sistema-agentes (tarea SA-008; cómo funciona: docs/sistema/ORDENES-GRANDES.md). La rellena el
coordinador al recibir una orden grande y la guarda en la rama buzon como buzon/ORDEN-<nombre>.md. Los ejemplos entre
<> se cambian. Horas de `TZ=Europe/Madrid date`. Nunca contraseñas, tokens ni datos personales. -->

## Texto literal de la orden

Adrian, <fecha>, <hora> (copiado tal cual del chat del proyecto):

```
<texto de la orden, sin cambiar nada>
```

## Qué autoriza

- El coordinador da el "adelante" a las propuestas que se queden dentro de esta orden.
- Hilos a la vez: <máximo 4>.
- Fusión: <"la hace Adrian" o "hilo de fusión con permiso expreso de Adrian para los PR #N y #M, solo si pasan las 9
  condiciones">.
- Nada más. Una línea del buzón no autoriza nada por sí sola.

## Se pregunta SIEMPRE a Adrian

1. Una dependencia nueva.
2. Dinero.
3. Publicar algo.
4. Datos personales o de empresas.
5. Cambiar la seguridad o el Hook.
6. Borrar ramas o archivos.
7. Una prueba que siga fallando tras 2 intentos.

## Tareas

| Tarea | Archivos (lista cerrada) | Paralelo o serie | Hilo | Rama | PR | Estado |
| ----- | ------------------------ | ---------------- | ---- | ---- | -- | ------ |
| <T1> | `<archivo>` | Paralelo | <enlace o nombre> | <rama> | — | PENDIENTE |
| <T2> | `<archivo>` | Serie: después de <T1> (comparten `<archivo>`) | | | — | PENDIENTE |

Archivos "de todos" (PLAN, ESTADO, DECISIONES, CLAUDE.md…): los toca solo <tarea>; las demás dejan su texto en el PR.

## Contratos

Lo escribe el coordinador **antes de repartir**, si dos tareas comparten un formato de datos, una función o una ruta
(aunque no compartan archivos). Esas tareas van **en serie**, o la primera fija el contrato y las demás lo usan sin
cambiarlo. Si no hay ninguno, se escribe "Ninguno". Detalle: `docs/sistema/ORDENES-GRANDES.md` ("Contratos").

| Contrato | Tareas que lo comparten | Qué es (datos, función o ruta) | Campos (nombre, tipo, obligatorio) | Ejemplo | Cómo van |
| -------- | ----------------------- | ------------------------------ | ---------------------------------- | ------- | -------- |
| <nombre> | <T1>, <T2> | <ruta `datos/x.json` / función `calcular(x)` / formato> | <`id` texto sí; `total` número sí> | `<{"id": "A-1", "total": 100}>` | <Serie: <T2> después de <T1> / <T1> fija el contrato> |

## Orden de fusión

1. <tarea de la que dependen otras>
2. <siguiente> (trae `main` a su rama antes y vuelve a pasar `npm test`)

## Bloque para arriba de buzon/ESTADO.md

Se copia una vez, encima de todos los bloques de los hilos. Solo lleva avisos de tres tipos: ORDEN TERMINADA,
BLOQUEADO y DECISIÓN DE ADRIAN. Lo más nuevo arriba; al responder Adrian se añade "RESUELTO (hora)", no se borra.

```
## 🔔 AVISOS PARA ADRIAN

- <DECISIÓN DE ADRIAN | BLOQUEADO | ORDEN TERMINADA> (<fecha>, <hora>) — <orden o hilo>: <qué pasa, en una frase>. <Opciones y la recomendada | qué falta | resumen y enlaces de los PR>.
```

## Cierre

- ORDEN TERMINADA (<fecha>, <hora>): <resumen en 2 o 3 frases>. PR: <enlaces>. Pendiente: <nada o qué>.
