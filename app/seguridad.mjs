// Contraseñas y sesiones de Nexo, solo con el módulo crypto de Node.js.
// - Contraseñas: scrypt con sal aleatoria; nunca se guarda la contraseña.
// - Sesiones: un token aleatorio en una cookie HttpOnly; en la base de datos solo se guarda su huella SHA-256, así
//   que quien leyera la base de datos no podría usar las sesiones.
import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto';

const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const LARGO_CLAVE = 64;

/**
 * Huella de una contraseña: "scrypt$N$r$p$sal$hash" (sal y hash en base64url).
 * @param {string} clave
 */
export function hashClave(clave) {
  const sal = randomBytes(16);
  const hash = scryptSync(clave.normalize('NFC'), sal, LARGO_CLAVE, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${sal.toString('base64url')}$${hash.toString('base64url')}`;
}

/**
 * ¿La contraseña coincide con la huella guardada? Compara en tiempo constante.
 * @param {string} clave
 * @param {string} guardado
 */
export function comprobarClave(clave, guardado) {
  const partes = String(guardado).split('$');
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false;
  const [, N, r, p, sal, hash] = partes;
  const esperado = Buffer.from(hash, 'base64url');
  const calculado = scryptSync(clave.normalize('NFC'), Buffer.from(sal, 'base64url'), esperado.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem,
  });
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

/** Huella de comparación para cuando el correo no existe (así tarda lo mismo y no se sabe si el correo existe). */
export const HASH_FALSO = hashClave('nexo-sin-usuario');

/** Token nuevo de sesión (32 bytes aleatorios). */
export function nuevoToken() {
  return randomBytes(32).toString('base64url');
}

/**
 * Huella SHA-256 de un token (lo que se guarda en la base de datos).
 * @param {string} token
 */
export function huellaToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Lee las cookies de la cabecera Cookie.
 * @param {string|undefined} cabecera
 * @returns {Record<string,string>}
 */
export function leerCookies(cabecera) {
  /** @type {Record<string,string>} */
  const cookies = {};
  if (!cabecera) return cookies;
  for (const trozo of cabecera.split(';')) {
    const i = trozo.indexOf('=');
    if (i < 1) continue;
    const nombre = trozo.slice(0, i).trim();
    const valor = trozo.slice(i + 1).trim();
    if (!(nombre in cookies)) cookies[nombre] = valor;
  }
  return cookies;
}
