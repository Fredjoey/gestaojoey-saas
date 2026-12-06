// Testes do disparo manual do backup (functions/backupManual.js). O backup em si é FALSO (nada é lido nem gravado).
//   node functions/teste-backup-manual.js                       → com um verificador de login falso
//   firebase emulators:exec --only auth --project demo-backup "node functions/teste-backup-manual.js"
//                                                               → também com login de verdade no emulador do Auth
const assert = require('assert');
const { criarHandlerBackupManual } = require('./backupManual');

let ok = 0, falhou = 0;
async function t(nome, fn) {
  try { await fn(); ok++; console.log('  ✓', nome); } catch (e) { falhou++; console.log('  ✗', nome, '\n     ', e.stack.split('\n').slice(0, 3).join('\n      ')); }
}
function chamar(handler, { method = 'POST', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { resolve({ code: this.code, body: b }); return this; } };
    Promise.resolve(handler({ method, headers }, res)).catch(reject);
  });
}
function backupFalso() {
  const chamadas = [];
  const fn = async (origem) => { chamadas.push(origem); return { ok: true, totalDocs: 42, gcsPath: 'gs://falso/x' }; };
  fn.chamadas = chamadas;
  return fn;
}
const silencioso = { log() {} };

(async () => {
  console.log('── verificador de login falso');
  const contas = { 'tok-super': { uid: 'u-super', superAdmin: true }, 'tok-dono': { uid: 'u-dono' }, 'tok-claim-string': { uid: 'u-x', superAdmin: 'true' } };
  const verificar = async (tok) => { if (contas[tok]) return contas[tok]; throw new Error('token inválido'); };
  const mk = () => { const b = backupFalso(); return { b, h: criarHandlerBackupManual({ verificarToken: verificar, executarBackup: b, log: silencioso }) }; };

  await t('sem login → 401 e nada é gerado', async () => {
    const { b, h } = mk();
    const r = await chamar(h);
    assert.equal(r.code, 401); assert.equal(r.body.ok, false); assert.equal(b.chamadas.length, 0);
  });
  await t('o jeito antigo (cabeçalho x-backup-token, qualquer valor) → 401', async () => {
    const { b, h } = mk();
    const r = await chamar(h, { headers: { 'x-backup-token': 'qualquer-valor-antigo' } });
    assert.equal(r.code, 401); assert.equal(b.chamadas.length, 0);
  });
  await t('um valor fixo no lugar do login (Bearer <não é ID token>) → 401', async () => {
    const { b, h } = mk();
    const r = await chamar(h, { headers: { authorization: 'Bearer um-valor-fixo-qualquer' } });
    assert.equal(r.code, 401); assert.match(r.body.erro, /Sessão inválida/); assert.equal(b.chamadas.length, 0);
  });
  await t('dono de restaurante sem o claim → 403', async () => {
    const { b, h } = mk();
    const r = await chamar(h, { headers: { authorization: 'Bearer tok-dono' } });
    assert.equal(r.code, 403); assert.match(r.body.erro, /Só o suporte/); assert.equal(b.chamadas.length, 0);
  });
  await t('claim que não é exatamente true ("true" em texto) → 403', async () => {
    const { b, h } = mk();
    const r = await chamar(h, { headers: { authorization: 'Bearer tok-claim-string' } });
    assert.equal(r.code, 403); assert.equal(b.chamadas.length, 0);
  });
  await t('super admin → faz o backup (origem manual) e devolve o resultado', async () => {
    const { b, h } = mk();
    const r = await chamar(h, { headers: { authorization: 'Bearer tok-super' } });
    assert.equal(r.code, 200); assert.deepEqual(r.body, { ok: true, totalDocs: 42, gcsPath: 'gs://falso/x' }); assert.deepEqual(b.chamadas, ['manual']);
  });
  await t('GET → 405 (nem olha o login)', async () => {
    const { b, h } = mk();
    const r = await chamar(h, { method: 'GET', headers: { authorization: 'Bearer tok-super' } });
    assert.equal(r.code, 405); assert.equal(b.chamadas.length, 0);
  });
  await t('backup quebrou → 500 com o erro', async () => {
    const h = criarHandlerBackupManual({ verificarToken: verificar, executarBackup: async () => { throw new Error('bucket fora'); }, log: silencioso });
    const r = await chamar(h, { headers: { authorization: 'Bearer tok-super' } });
    assert.equal(r.code, 500); assert.equal(r.body.erro, 'bucket fora');
  });
  await t('o login não vai para o log (só o uid)', async () => {
    const linhas = [];
    const h = criarHandlerBackupManual({ verificarToken: verificar, executarBackup: backupFalso(), log: { log: (x) => linhas.push(String(x)) } });
    await chamar(h, { headers: { authorization: 'Bearer tok-super' } });
    assert.deepEqual(linhas, ['[BACKUP] manual pedido pelo usuário u-super']);
  });
  await t('index.js usa o handler novo e não lê mais o token fixo', async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, 'index.js'), 'utf8');
    assert.ok(/exports\.backupFirestoreManual = onRequest\([\s\S]{0,200}criarHandlerBackupManual\(\{ verificarToken: \(t\) => gestaoApp\.auth\(\)\.verifyIdToken\(t\), executarBackup \}\)/.test(src));
    assert.ok(!/BACKUP_TRIGGER_TOKEN|x-backup-token/.test(src));
  });

  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!host) { console.log(`${ok} ok${falhou ? `, ${falhou} FALHOU` : ''} (sem o emulador do Auth: só o verificador falso)`); process.exit(falhou ? 1 : 0); }

  console.log('── login de verdade (emulador do Auth)');
  const admin = require('firebase-admin');
  const app = admin.initializeApp({ projectId: 'demo-backup' }, 'teste-backup');
  const auth = app.auth();
  for (const [uid, email] of [['super1', 'super@teste.dev'], ['dono1', 'dono@teste.dev']]) {
    await auth.deleteUser(uid).catch(() => {});
    await auth.createUser({ uid, email, password: 'senha-de-teste-1' });
  }
  await auth.setCustomUserClaims('super1', { superAdmin: true });
  const entrar = async (email) => {
    const r = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=chave-falsa`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'senha-de-teste-1', returnSecureToken: true }) });
    const j = await r.json();
    if (!j.idToken) throw new Error('não entrou: ' + JSON.stringify(j).slice(0, 200));
    return j.idToken;
  };
  const real = () => { const b = backupFalso(); return { b, h: criarHandlerBackupManual({ verificarToken: (tok) => auth.verifyIdToken(tok), executarBackup: b, log: silencioso }) }; };

  await t('emulador: super admin logado → backup', async () => {
    const { b, h } = real();
    const r = await chamar(h, { headers: { authorization: 'Bearer ' + await entrar('super@teste.dev') } });
    assert.equal(r.code, 200); assert.deepEqual(b.chamadas, ['manual']);
  });
  await t('emulador: usuário logado sem o claim → 403', async () => {
    const { b, h } = real();
    const r = await chamar(h, { headers: { authorization: 'Bearer ' + await entrar('dono@teste.dev') } });
    assert.equal(r.code, 403); assert.equal(b.chamadas.length, 0);
  });
  await t('emulador: token adulterado → 401', async () => {
    const { b, h } = real();
    const tok = await entrar('dono@teste.dev');
    const [hd, , sig] = tok.split('.');
    const corpo = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString()), superAdmin: true, aud: 'outro-projeto' })).toString('base64url');
    const r = await chamar(h, { headers: { authorization: `Bearer ${hd}.${corpo}.${sig}` } });
    assert.equal(r.code, 401); assert.equal(b.chamadas.length, 0);
  });
  await t('emulador: valor fixo qualquer → 401', async () => {
    const { b, h } = real();
    const r = await chamar(h, { headers: { authorization: 'Bearer 0123456789abcdef0123456789abcdef' } });
    assert.equal(r.code, 401); assert.equal(b.chamadas.length, 0);
  });

  console.log(`${ok} ok${falhou ? `, ${falhou} FALHOU` : ''}`);
  await app.delete();
  process.exitCode = falhou ? 1 : 0; // sem process.exit: no Windows ele derruba o node com conexões ainda abertas
})().catch((e) => { console.error(e); process.exit(1); });
