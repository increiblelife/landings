// Guardia: nada secreto ni privado puede quedar guardado en git (ni subir a GitHub).
// Uso: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
const archivos = git('ls-files', '-z').split('\0').filter(Boolean);

const PROHIBIDOS = [
  [/(^|\/)\.env(\.|$)(?!example$)/, 'archivo de claves (.env)'],
  [/^config\/ia\.local\.json/, 'claves de la IA'],
  [/^\.outbox\//, 'correos con datos de compradores'],
  [/^landings\/.*\/privado\//, 'entregables de pago'],
  [/^landings\/.*\/historial\//, 'versiones anteriores'],
  [/^node_modules\//, 'dependencias'],
];

// Formas de claves reales. Los textos de ejemplo ("TEST-...", "sb_secret_" a secas) no calzan.
const CLAVES = [
  [/sb_secret_[A-Za-z0-9_-]{12,}/, 'clave secreta de Supabase'],
  [/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, 'token JWT (clave antigua de Supabase)'],
  [/\b(APP_USR|TEST)-[0-9]{10,}-[0-9]{6}-[a-f0-9]{32}/, 'Access Token de Mercado Pago'],
  [/\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}/, 'clave de Resend'],
  [/\bsk-[A-Za-z0-9_-]{24,}/, 'clave de un proveedor de IA'],
  [/postgres(ql)?:\/\/[^\s"'<>]+:[^\s"'<>@]{6,}@/, 'conexión a la base con contraseña'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'llave privada'],
];

test('git no guarda archivos secretos ni privados', () => {
  const malos = archivos.flatMap((f) => PROHIBIDOS.filter(([re]) => re.test(f)).map(([, que]) => `${f} (${que})`));
  assert.deepEqual(malos, [], `Estos archivos no deben estar en git:\n${malos.join('\n')}`);
});

test('.gitignore sigue protegiendo lo que corresponde', () => {
  for (const ruta of ['.env.local', '.env', '.env.production', 'config/ia.local.json', '.outbox/correo.html', 'landings/x/privado/guia.zip', 'landings/x/historial/v1.json', 'landings/_archivo/x/privado/guia.zip', 'node_modules/x/index.js']) {
    let ignorado = true;
    try { git('check-ignore', '-q', '--no-index', ruta); } catch { ignorado = false; }
    assert.ok(ignorado, `${ruta} debería estar en .gitignore`);
  }
});

test('ningún archivo guardado en git contiene una clave', () => {
  const hallazgos = [];
  for (const f of archivos) {
    const ruta = join(ROOT, f);
    let texto;
    try { if (statSync(ruta).size > 2 * 1024 * 1024) continue; texto = readFileSync(ruta, 'latin1'); } catch { continue; }
    if (texto.includes('\0')) continue; // binario
    for (const [re, que] of CLAVES) if (re.test(texto)) hallazgos.push(`${f}: parece ${que}`);
  }
  assert.deepEqual(hallazgos, [], `Hay claves dentro de archivos de git:\n${hallazgos.join('\n')}`);
});
