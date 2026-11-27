import { randomBytes, scryptSync } from 'node:crypto';

const password = randomBytes(24).toString('base64url');
const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64);

console.log('Studio password (save in your password manager)\n' + password);
console.log('\nVercel environment variable value for ARTPROFILE_OWNER_PASSWORD_HASH\n' + salt.toString('hex') + ':' + hash.toString('hex'));
