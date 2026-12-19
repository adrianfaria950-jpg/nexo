// Arranca Nexo. Variables de entorno (todas opcionales; ninguna es secreta):
//   PORT                  puerto (por defecto 3000)
//   NEXO_BD               archivo de la base de datos (por defecto datos/nexo.db)
//   NEXO_COOKIE_SEGURA    "1" para que la cookie de sesión solo viaje por HTTPS (poner en producción)
//   NEXO_DETRAS_DE_PROXY  cuántos proxies de confianza hay delante que añaden X-Forwarded-For (por defecto 0)
import { fileURLToPath } from 'node:url';
import { abrirBd } from './bd.mjs';
import { crearServidor } from './servidor.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const puerto = Number(process.env.PORT ?? 3000);
const rutaBd = process.env.NEXO_BD ?? `${raiz}datos/nexo.db`;

const bd = abrirBd(rutaBd);
const servidor = crearServidor({
  bd,
  publico: `${raiz}public`,
  cookieSegura: process.env.NEXO_COOKIE_SEGURA === '1',
  detrasDeProxy: Math.max(0, Number.parseInt(process.env.NEXO_DETRAS_DE_PROXY ?? '0', 10) || 0),
});

servidor.listen(puerto, () => {
  console.log(`Nexo funcionando en http://localhost:${puerto} (base de datos: ${rutaBd})`);
});

// Al parar (Ctrl+C o el servicio de despliegue), se cierra la base de datos con cuidado.
for (const senal of ['SIGINT', 'SIGTERM']) {
  process.on(senal, () => {
    servidor.close(() => {
      bd.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
