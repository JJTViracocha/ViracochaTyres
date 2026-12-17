// Verificar el artefacto final con el usuario de ejecución, sin conexión de red ni secretos de despliegue.
const { randomBytes } = require('node:crypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

let step = 'DIST';
function passed(next) {
  console.log('VT_CHECK_' + step + '_OK');
  step = next;
}

async function check() {
  const dist = path.resolve(__dirname, '../dist');
  for (const file of ['main.js', 'app.module.js', 'generated/prisma/client.js']) {
    fs.accessSync(path.join(dist, file), fs.constants.R_OK);
  }
  passed('JWT');
  process.env.JWT_ACCESS_SECRET = randomBytes(48).toString('hex');
  passed('ARGON2');
  const argon = require('argon2');
  const sample = randomBytes(32);
  const digest = await argon.hash(sample, {type: argon.argon2id, memoryCost: 8192, parallelism: 1});
  assert(await argon.verify(digest, sample));
  passed('PRISMA');
  const { PrismaPg } = require('@prisma/adapter-pg');
  assert.equal(typeof PrismaPg, 'function');
  passed('CLIENT');
  const clientFile = path.join(dist, 'generated/prisma/client.js');
  const clientRequire = require('node:module').createRequire(clientFile);
  assert.equal(clientRequire.resolve('./internal/class'), path.join(dist, 'generated/prisma/internal/class.js'));
  const { PrismaClient } = clientRequire(clientFile);
  assert.equal(typeof PrismaClient, 'function');
  passed('APP');
  require('reflect-metadata');
  assert.equal(typeof require(path.join(dist, 'app.module.js')).AppModule, 'function');
  passed('RUNTIME');
  console.log('VT_CHECK_RUNTIME_OK');
}

check().catch(error => {
  console.error('VT_CHECK_' + step + '_FAIL');
  const code = String(error.code || error.name);
  if (/^(?:[A-Z_]{2,40}|[A-Za-z]{1,20}Error)$/.test(code)) console.error(code);
  const missing = String(error.message).match(/Cannot find (?:module|package) '([@./\w-]{1,120})'/);
  if (missing) console.error("Cannot find module '" + missing[1] + "'");
  for (const line of String(error.stack).split('\n').slice(1)) {
    const location = line.match(/\/app\/(?:node_modules|dist|scripts)\/[\w@./-]+:\d+:\d+/);
    if (location) console.error(location[0]);
  }
  process.exitCode = 1;
});
