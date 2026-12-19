---
name: propuesta
description: Formato fijo de la propuesta de una tarea antes de empezarla (qué se hace, archivos, pruebas, tiempo estimado, hora). Úsala siempre que vayas a proponer una tarea de docs/PLAN.md o una CHAT-NNN del buzón, y antes de tocar ningún archivo.
---

# Propuesta de una tarea

> Copia de `plantillas/.claude/skills/propuesta/SKILL.md` de sistema-agentes. Sale de "Flujo de cada tarea" y "Cómo
> trabajamos" de `CLAUDE.md`.

Una propuesta es **solo texto**: mientras no haya "adelante", no se crea ninguna rama ni se cambia ningún
archivo. El "adelante" lo da Adrian; dentro de una **orden grande** suya, lo da el coordinador si la propuesta se
queda dentro de la orden (ver `docs/sistema/ORDENES-GRANDES.md` de sistema-agentes).

## Antes de escribirla

1. Saca la hora con el comando `TZ=Europe/Madrid date` (nunca de memoria) y cópiala tal cual sale.
2. Lee lo que pide la tarea (su línea de `docs/PLAN.md` o su CHAT-NNN) y los archivos que vas a tocar, para no
   inventar nada.
3. Si falta información o algo no está claro, no lo supongas: dilo en la propuesta y para.

## Formato fijo

Con palabras sencillas (Adrian está aprendiendo), en este orden:

```
**Propuesta <TAREA>** (<hora de TZ=Europe/Madrid date>)

**Qué se hace:** 2 o 3 frases sencillas.
**Archivos:** cada archivo nuevo o cambiado, con una línea de qué lleva.
**Pruebas:** las pruebas nuevas (archivo y qué comprueban) y `npm test` antes del PR.
**Dependencias:** "Sin dependencias nuevas", o cuál, versión, licencia, tamaño y por qué hace falta (necesita permiso).
**Riesgos y dudas:** lo que no se ha podido comprobar.
**Tiempo estimado:** <cuánto> — HIPÓTESIS, y de dónde sale la cuenta.

PROPUESTA LISTA — esperando el 'adelante'
```

## Reglas

- Distingue siempre **HECHO** (comprobado, y cómo), **HIPÓTESIS** y **RECOMENDACIÓN**.
- **Cifras (regla A):** todo número sale del código del proyecto o de una prueba del repositorio, y se dice de cuál. Si
  no, se escribe al lado "cálculo provisional".
- **Tiempo estimado:** siempre, como HIPÓTESIS, diciendo de dónde sale la cuenta (por ejemplo, cuántos archivos y
  cuántas rondas de Codex).
- Una sola tarea por propuesta. Si sale muy grande, propón partirla en varios PR seguidos.
- La última línea es exactamente: `PROPUESTA LISTA — esperando el 'adelante'`. Después se para hasta que Adrian
  escribe "adelante" (o "Aprobado CHAT-NNN"), o hasta que el coordinador lo da dentro de una orden grande de Adrian.
