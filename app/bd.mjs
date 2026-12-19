// Base de datos de Nexo: SQLite incluido en Node.js (módulo node:sqlite), sin dependencias externas.
// Un solo archivo (por defecto datos/nexo.db). Todas las tablas con datos de un usuario llevan usuario_id, y todas las
// consultas del servidor filtran por él: así cada usuario solo ve y cambia lo suyo.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { textoPlano } from './dinero.mjs';

const ESQUEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  clave_hash TEXT NOT NULL,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sesiones (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  caduca INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sesiones_usuario ON sesiones(usuario_id);
CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('ingreso', 'gasto')),
  color TEXT NOT NULL,
  UNIQUE (usuario_id, tipo, nombre)
);
CREATE TABLE IF NOT EXISTS transacciones (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL CHECK (tipo IN ('ingreso', 'gasto')),
  importe_cent INTEGER NOT NULL CHECK (importe_cent > 0),
  categoria_id INTEGER REFERENCES categorias(id) ON DELETE SET NULL,
  fecha TEXT NOT NULL,
  descripcion TEXT NOT NULL DEFAULT '',
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS transacciones_usuario_fecha ON transacciones(usuario_id, fecha);
CREATE TABLE IF NOT EXISTS presupuestos (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id) ON DELETE CASCADE,
  mes TEXT NOT NULL,
  limite_cent INTEGER NOT NULL CHECK (limite_cent > 0),
  UNIQUE (usuario_id, categoria_id, mes)
);
CREATE TABLE IF NOT EXISTS objetivos (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  meta_cent INTEGER NOT NULL CHECK (meta_cent > 0),
  ahorrado_cent INTEGER NOT NULL DEFAULT 0 CHECK (ahorrado_cent >= 0),
  fecha_limite TEXT,
  color TEXT NOT NULL,
  creado TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS intentos_entrada (
  clave TEXT PRIMARY KEY,
  fallos INTEGER NOT NULL,
  desde INTEGER NOT NULL
);
`;

/** Categorías con las que empieza cada usuario nuevo (las puede cambiar o borrar). */
export const CATEGORIAS_INICIALES = [
  ['Nómina', 'ingreso', '#16a34a'],
  ['Trabajos extra', 'ingreso', '#0d9488'],
  ['Otros ingresos', 'ingreso', '#65a30d'],
  ['Vivienda', 'gasto', '#6366f1'],
  ['Alimentación', 'gasto', '#f59e0b'],
  ['Transporte', 'gasto', '#0ea5e9'],
  ['Ocio', 'gasto', '#ec4899'],
  ['Salud', 'gasto', '#ef4444'],
  ['Suministros', 'gasto', '#8b5cf6'],
  ['Otros gastos', 'gasto', '#64748b'],
];

/**
 * Abre (o crea) la base de datos y prepara las tablas.
 * @param {string} ruta ruta del archivo, o ':memory:' para una base de datos en memoria (pruebas)
 * @returns {DatabaseSync}
 */
export function abrirBd(ruta) {
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true });
  const bd = new DatabaseSync(ruta);
  if (ruta !== ':memory:') bd.exec('PRAGMA journal_mode = WAL;');
  bd.exec(ESQUEMA);
  // plano(texto): sin tildes y en minúsculas, también con Ñ y vocales con tilde (el lower() de SQLite solo sabe ASCII).
  bd.function('plano', { deterministic: true }, (t) => textoPlano(t));
  return bd;
}

/**
 * Ejecuta `fn` dentro de una transacción: o se guarda todo o nada.
 * @template T
 * @param {DatabaseSync} bd
 * @param {() => T} fn
 * @returns {T}
 */
export function enTransaccion(bd, fn) {
  bd.exec('BEGIN');
  try {
    const r = fn();
    bd.exec('COMMIT');
    return r;
  } catch (e) {
    bd.exec('ROLLBACK');
    throw e;
  }
}
