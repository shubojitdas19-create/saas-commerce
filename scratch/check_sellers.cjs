const mysql = require('./node_modules/.pnpm/node_modules/mysql2/promise');
const fs = require('fs');
const env = fs.readFileSync('apps/admin/.env', 'utf8');
const dbUrl = env.match(/DATABASE_URL="?([^"\n\r]+)"?/)[1];

async function check() {
  const conn = await mysql.createConnection(dbUrl);
  const [store] = await conn.query('SELECT id, slug, name FROM stores WHERE slug = "abhays-roof-garden"');
  console.log('STORE:', store);
  if (store.length > 0) {
    const storeId = store[0].id;
    const [sellers] = await conn.query('SELECT id, name, slug, email, user_id FROM sellers WHERE store_id = ?', [storeId]);
    console.log('SELLERS:', sellers);
    const [users] = await conn.query('SELECT id, email, role FROM users WHERE store_id = ?', [storeId]);
    console.log('USERS:', users);
  }
  await conn.end();
}
check().catch(console.error);
