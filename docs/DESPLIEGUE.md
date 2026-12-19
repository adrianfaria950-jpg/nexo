# Cómo arrancar y desplegar Nexo

## En un ordenador (para probarla)

1. Node.js 22.13 o más nuevo (`node -v`). Nexo no tiene dependencias: no hace falta `npm install`.
2. `npm start` y abrir <http://localhost:3000>.
3. Los datos se guardan en `datos/nexo.db` (SQLite, un solo archivo; la carpeta `datos/` no se sube a GitHub).
4. Para verla en el móvil desde el mismo wifi: abrir `http://<IP del ordenador>:3000` en el móvil. Sin HTTPS, así que
   solo para pruebas en casa.

Variables (ninguna es secreta; todas opcionales): `PORT`, `NEXO_BD` (archivo de la base de datos),
`NEXO_COOKIE_SEGURA=1` (cookie de sesión solo por HTTPS: ponerla siempre que haya HTTPS) y `NEXO_DETRAS_DE_PROXY=N`
(cuántos proxies de confianza hay delante que añaden un valor a `X-Forwarded-For`; la IP del cliente es el valor N
contando desde el final; por defecto 0, que usa la IP de la conexión).

## En Render (gratis), preparado pero NO publicado

`render.yaml` deja todo listo. Lo que tiene que hacer Adrian (nadie más puede, porque es su cuenta):

1. Crear una cuenta gratuita en Render (sin tarjeta para el plan gratuito, según <https://render.com/free>; HIPÓTESIS:
   comprobarlo al registrarse).
2. En Render: "New" → "Blueprint" → conectar GitHub y elegir el repositorio `nexo` y la rama que se quiera publicar.
3. Aprobar el Blueprint. Render da una dirección `https://nexo-xxxx.onrender.com` que se abre en el móvil.

**Límites del plan gratuito (HECHO, docs de Render consultadas el 19-12-2026, <https://render.com/docs/free> y
<https://render.com/docs/disks>):** no admite disco persistente; se apaga tras 15 minutos sin visitas y tarda en
despertar; cada vez que se apaga, reinicia o vuelve a desplegar, **se borra la base de datos**. Sirve para enseñarla, no
para guardar datos de verdad.

**Para guardar datos de verdad (RECOMENDACIÓN, cuesta dinero o pide otra tarea):** un plan de pago de Render con disco
(`NEXO_BD` dentro del disco), o cambiar la base de datos a un servicio que guarde los datos (otra tarea).

**IP del cliente en Render (HIPÓTESIS, sin documentación oficial):** según usuarios de la comunidad de Render
(<https://community.render.com/t/accessing-client-ips-in-a-node-express-app/36282>), su proxy conserva lo que manda el
cliente en `X-Forwarded-For` y añade un valor al final. `render.yaml` usa `NEXO_DETRAS_DE_PROXY=1` (el último valor).
Antes de usarla de verdad hay que comprobar, con dos móviles distintos, que el límite de intentos no cuenta a todos
como la misma IP; si así fuera, poner `2`.

**Publicar es decisión de Adrian:** el repositorio es público y la app pide correo y contraseña a quien la use.
