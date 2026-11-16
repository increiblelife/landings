// Elimina el usuario del modo prueba (qa-panel@ejemplo.cl) de la base y de los administradores.
// Hazlo antes de poner el panel en línea. Uso: npm run qa:borrar
import { createClient } from '@supabase/supabase-js';
import { rm } from 'node:fs/promises';

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 200 });
if (error) { console.error(error.message); process.exit(1); }
const user = data.users.find((u) => u.email?.toLowerCase() === 'qa-panel@ejemplo.cl');
if (user) {
  const { error: e } = await db.auth.admin.deleteUser(user.id); // también lo quita de admin_users
  if (e) { console.error(e.message); process.exit(1); }
  console.log('Usuario del modo prueba eliminado.');
} else console.log('No había usuario del modo prueba.');
await rm(new URL('../.qa/', import.meta.url), { recursive: true, force: true });
const { count } = await db.from('admin_users').select('user_id', { count: 'exact', head: true });
console.log(`Administradores que quedan: ${count}`);
