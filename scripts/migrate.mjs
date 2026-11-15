// Aplica en orden los archivos de supabase/migrations que aún no se han aplicado.
// Uso: npm run migrate
// Lleva la cuenta en private.migrations. Nunca muestra la contraseña.
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

const ref = process.env.SUPABASE_PROJECT_REF;
const password = process.env.SUPABASE_DB_PASSWORD;
if (!ref || !password) { console.error('Faltan SUPABASE_PROJECT_REF o SUPABASE_DB_PASSWORD en .env.local'); process.exit(1); }

// Pooler de sesión de Supabase (IPv4). Si se conoce el host exacto, se puede fijar en SUPABASE_DB_HOST.
const hosts = process.env.SUPABASE_DB_HOST
  ? [process.env.SUPABASE_DB_HOST]
  : ['aws-0-sa-east-1.pooler.supabase.com', 'aws-1-sa-east-1.pooler.supabase.com'];

async function connect() {
  for (const host of hosts) {
    const client = new pg.Client({ host, port: 5432, user: `postgres.${ref}`, password, database: 'postgres', ssl: { rejectUnauthorized: false } });
    try { await client.connect(); console.log(`Conectado (${host})`); return client; }
    catch (e) { console.log(`No conectó por ${host}: ${e.message}`); }
  }
  process.exit(1);
}

const db = await connect();
await db.query(`create schema if not exists private;
  create table if not exists private.migrations (name text primary key, applied_at timestamptz not null default now());`);
const done = new Set((await db.query('select name from private.migrations')).rows.map(r => r.name));

const dir = new URL('../supabase/migrations/', import.meta.url);
const files = (await readdir(dir)).filter(f => f.endsWith('.sql')).sort();
let applied = 0;
for (const f of files) {
  if (done.has(f)) continue;
  const sql = await readFile(new URL(f, dir), 'utf8');
  process.stdout.write(`Aplicando ${f}… `);
  try {
    await db.query('begin');
    await db.query(sql);
    await db.query('insert into private.migrations (name) values ($1)', [f]);
    await db.query('commit');
    console.log('ok'); applied++;
  } catch (e) {
    await db.query('rollback');
    console.log('ERROR'); console.error(e.message); await db.end(); process.exit(1);
  }
}
console.log(applied ? `${applied} migración(es) aplicadas.` : 'Todo al día, nada que aplicar.');
await db.end();
