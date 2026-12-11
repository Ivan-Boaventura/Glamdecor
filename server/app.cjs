// Ficheiro de arranque para alojamento com Passenger ("Setup Node.js App" do cPanel/DirectAdmin).
// O Passenger não corre "npm start", por isso o .env é lido aqui, antes de carregar o servidor.
const fs = require('node:fs');
const path = require('node:path');

const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

import('./src/index.js').catch(err => {
  console.error(err);
  process.exit(1);
});
