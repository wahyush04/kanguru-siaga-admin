import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--key' && argv[i + 1]) {
      args.key = argv[++i];
    } else if (token === '--email' && argv[i + 1]) {
      args.email = argv[++i];
    } else if (token === '--uid' && argv[i + 1]) {
      args.uid = argv[++i];
    } else if (token === '--revoke') {
      args.revoke = true;
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const keyPath = args.key || process.env.GOOGLE_APPLICATION_CREDENTIALS;

if (!keyPath) {
  console.error(
    'Error: Path file Service Account JSON diperlukan (--key <path> atau env GOOGLE_APPLICATION_CREDENTIALS).',
  );
  process.exit(1);
}

if (!args.email && !args.uid) {
  console.error('Error: Tentukan target user dengan --email <email> atau --uid <uid>.');
  process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(resolve(keyPath), 'utf8'));

initializeApp({
  credential: cert(serviceAccount),
});

const auth = getAuth();

const user = args.uid
  ? await auth.getUser(args.uid)
  : await auth.getUserByEmail(args.email);

const nextClaims = {
  ...(user.customClaims ?? {}),
  admin: !args.revoke,
};

await auth.setCustomUserClaims(user.uid, nextClaims);

const updatedUser = await auth.getUser(user.uid);
console.log('Custom claims berhasil diperbarui:');
console.log(
  JSON.stringify(
    {
      uid: updatedUser.uid,
      email: updatedUser.email,
      customClaims: updatedUser.customClaims,
    },
    null,
    2,
  ),
);
