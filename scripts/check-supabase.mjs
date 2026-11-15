// Comprueba la conexión a Supabase sin mostrar ninguna clave.
// Uso: node --env-file=.env.local scripts/check-supabase.mjs
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SUPABASE_DB_PASSWORD } = process.env;

const filled = (v) => (v && v.trim().length > 0 ? 'ok' : 'FALTA');
console.log('URL               :', filled(SUPABASE_URL));
console.log('Clave pública     :', filled(SUPABASE_PUBLISHABLE_KEY));
console.log('Clave secreta     :', filled(SUPABASE_SECRET_KEY), SUPABASE_SECRET_KEY?.startsWith('sb_secret_') ? '(formato correcto)' : '(formato inesperado)');
console.log('Contraseña de BD  :', filled(SUPABASE_DB_PASSWORD));

async function probe(label, key) {
  if (!key) return;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: key } });
  console.log(`${label.padEnd(18)}: HTTP ${r.status}`);
}
await probe('Prueba pública', SUPABASE_PUBLISHABLE_KEY);
await probe('Prueba secreta', SUPABASE_SECRET_KEY);
