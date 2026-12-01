// Запуск: npm run check-users
// Показывает всех зарегистрированных пользователей из БД

const db = require('./db');

const users = db.prepare(`
  SELECT UserId, Login, Email, DisplayName, IsVerified, CreatedAt
  FROM Users ORDER BY UserId
`).all();

console.log('\n📋 Registered users:\n');
if (users.length === 0) {
  console.log('  (no users yet)');
} else {
  console.table(users.map(u => ({
    ID: u.UserId,
    Login: u.Login,
    Email: u.Email,
    Name: u.DisplayName,
    Verified: u.IsVerified ? '✓' : '✗',
    Created: u.CreatedAt
  })));
}
console.log(`\nTotal: ${users.length} user(s)`);