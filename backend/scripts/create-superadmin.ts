/* Inicialización segura del primer SUPERADMIN.
 * Uso:
 *   npm run admin:create
 *   o con variables de entorno:
 *   SUPERADMIN_EMAIL=... SUPERADMIN_FULLNAME=... SUPERADMIN_PASSWORD=... npm run admin:create
 */
import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config({ path: ['.env', '../.env'] });
import * as readline from 'readline';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { hashPassword, validatePasswordStrength } from '../src/common/security';
import { ensureRbacSeeded } from '../src/modules/auth/auth.types';

function ask(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise((resolve) => rl.question(prompt, (ans) => resolve(ans.trim())));
}

function askHidden(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(prompt);
    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin });
      rl.question('', (v) => {
        rl.close();
        resolve(v.trim());
      });
      return;
    }
    let input = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (ch: string) => {
      if (ch === '\r' || ch === '\n' || ch === '\u0004') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        stdout.write('\n');
        resolve(input);
      } else if (ch === '\u0003') {
        stdout.write('\nCancelado.\n');
        process.exit(1);
      } else if (ch === '\u007f' || ch === '\b') {
        if (input.length > 0) {
          input = input.slice(0, -1);
          stdout.write('\b \b');
        }
      } else {
        input += ch;
        stdout.write('*');
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('ERROR: DATABASE_URL no está definido.');
    process.exit(1);
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  await prisma.$connect();

  try {
    await ensureRbacSeeded(prisma as any);

    const existingSuper = await prisma.user.findFirst({
      where: { roles: { some: { role: { code: 'SUPERADMIN' } } } },
    });
    if (existingSuper && !process.argv.includes('--allow-additional')) {
      console.error(
        `Ya existe un SUPERADMIN registrado (${existingSuper.email}). Por seguridad no se crean duplicados automáticamente.\nSi realmente necesita crear otro, ejecute con --allow-additional.`,
      );
      process.exit(1);
    }

    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let email = (process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
    let fullName = (process.env.SUPERADMIN_FULLNAME || '').trim();
    let username = (process.env.SUPERADMIN_USERNAME || '').trim().toLowerCase() || null;
    let password = process.env.SUPERADMIN_PASSWORD || '';

    try {
      if (!email) email = (await ask(rl, 'Correo electrónico del SUPERADMIN: ')).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('Correo electrónico inválido.');
      }
      if (!fullName) fullName = await ask(rl, 'Nombre completo del SUPERADMIN: ');
      if (fullName.length < 3) {
        throw new Error('El nombre completo debe tener al menos 3 caracteres.');
      }
      if (!username && !process.env.SUPERADMIN_EMAIL) {
        const u = await ask(rl, 'Nombre de usuario corto (opcional, Enter para omitir): ');
        username = u.toLowerCase() || null;
      }
    } finally {
      rl.close();
    }

    if (!password) {
      password = await askHidden('Contraseña (mín. 10 caracteres, mayús, minús, número y símbolo): ');
      const confirm = await askHidden('Confirme la contraseña: ');
      if (password !== confirm) {
        throw new Error('Las contraseñas no coinciden.');
      }
    }

    validatePasswordStrength(password, { email, username: username || undefined, fullName });

    if (await prisma.user.findUnique({ where: { email } })) {
      throw new Error(`Ya existe un usuario con el correo ${email}.`);
    }
    if (username && (await prisma.user.findUnique({ where: { username } }))) {
      throw new Error(`Ya existe un usuario con el username ${username}.`);
    }

    const role = await prisma.role.findUniqueOrThrow({ where: { code: 'SUPERADMIN' } });
    const passwordHash = await hashPassword(password);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          username,
          fullName,
          passwordHash,
          isActive: true,
          roles: { create: { roleId: role.id } },
        },
      });
      await tx.auditLog.create({
        data: {
          userId: created.id,
          userEmail: created.email,
          userName: created.fullName,
          action: 'SUPERADMIN_BOOTSTRAP',
          module: 'users',
          entityId: created.id,
          summary: `SUPERADMIN inicial creado mediante script seguro (${created.email})`,
          outcome: 'SUCCESS',
        },
      });
      return created;
    });

    console.log(`\n✔ SUPERADMIN creado correctamente: ${user.fullName} <${user.email}>`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error('\n✘ Error:', e?.message || e);
  process.exit(1);
});
