// Crea (o habilita) un usuario administrador para entrar al panel.
// Uso: npm run crear-admin   → te pide correo y contraseña en la terminal.
import { createClient } from '@supabase/supabase-js';
import { createInterface } from 'node:readline';

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); else rl.output.write('*'); };
    rl.question(question, (a) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(a.trim()); });
  });
}

const email = (await ask('Correo del administrador: ')).toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { console.error('Correo inválido.'); process.exit(1); }
const password = await ask('Contraseña (mínimo 10 caracteres): ', true);
if (password.length < 10) { console.error('La contraseña es muy corta.'); process.exit(1); }

// ¿Ya existe?
let userId;
for (let page = 1; !userId; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
  if (error) { console.error(error.message); process.exit(1); }
  userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
  if (data.users.length < 200) break;
}
if (userId) {
  const { error } = await db.auth.admin.updateUserById(userId, { password, email_confirm: true });
  if (error) { console.error(error.message); process.exit(1); }
  console.log('Usuario existente: contraseña actualizada.');
} else {
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) { console.error(error.message); process.exit(1); }
  userId = data.user.id;
  console.log('Usuario creado.');
}
const { error } = await db.from('admin_users').upsert({ user_id: userId });
if (error) { console.error(error.message); process.exit(1); }
console.log('Listo: ya puedes entrar al panel en http://localhost:4321/panel/');
