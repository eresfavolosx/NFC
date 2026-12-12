import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';

test('Firebase Auth registers with the same app instance used at startup', () => {
  const require = createRequire(import.meta.url);
  const app = createRequire(require.resolve('firebase/app'));
  const auth = createRequire(require.resolve('firebase/auth'));
  const authSdk = createRequire(auth.resolve('@firebase/auth'));
  assert.equal(realpathSync(app.resolve('@firebase/app')), realpathSync(authSdk.resolve('@firebase/app')));
});
