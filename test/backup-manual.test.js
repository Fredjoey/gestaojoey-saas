// Botão "Fazer backup agora" do painel: vai com o login (ID token), sem valor fixo no HTML, e só aparece para super admin.
// Roda o bloco da seção de backup do painel.html num vm com DOM, Firebase e fetch falsos.
//   node --test test/backup-manual.test.js          (PAINEL=<caminho> testa outro painel.html, ex.: o do pacote)
const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ARQ = process.env.PAINEL || path.join(__dirname, '..', 'painel.html');
const html = fs.readFileSync(ARQ, 'utf8').replace(/\r\n/g, '\n');
const ini = html.indexOf('// ── BACKUP ─');
const fim = html.indexOf('async function trocarSenha()', ini);
const bloco = html.slice(ini, fim);

function montar({ claims = { superAdmin: true }, logado = true, resposta = { status: 200, body: { ok: true, totalDocs: 7 } } } = {}) {
  const els = { backupBtn: { style: {}, disabled: false, textContent: '' }, backupStatus: { innerHTML: '' } };
  const chamadas = [];
  const avisos = [];
  const user = logado ? { getIdToken: async () => 'ID-TOKEN-DE-TESTE', getIdTokenResult: async () => ({ claims }) } : null;
  const ctx = {
    document: { getElementById: (id) => els[id] || null },
    firebase: { auth: () => ({ currentUser: user }) },
    fetch: async (url, opts) => { chamadas.push({ url, opts }); return { ok: resposta.status < 400, status: resposta.status, json: async () => resposta.body }; },
    notify: (m, tipo) => avisos.push([m, tipo || 'ok']),
    db: { collection: () => ({ orderBy: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }) }) }) },
    slug: 'joey', setTimeout: () => 0, console, Date, Promise, String, Number, Object, JSON, Error,
  };
  vm.createContext(ctx);
  vm.runInContext(bloco + '\n;globalThis.__t = { dispararBackup, carregarHistoricoBackup, _backupAjustarBotao, BACKUP_URL };', ctx);
  return { t: ctx.__t, els, chamadas, avisos };
}
const espera = () => new Promise((r) => setImmediate(r));

test('o painel não tem mais valor fixo para o backup', () => {
  assert.ok(ini > 0 && fim > ini, 'achei a seção de backup');
  assert.ok(!/BACKUP_TOKEN|x-backup-token/.test(html));
});

test('o disparo vai com o ID token do login (Authorization: Bearer) e mostra o resultado', async () => {
  const m = montar();
  await m.t.dispararBackup();
  assert.equal(m.chamadas.length, 1);
  assert.equal(m.chamadas[0].url, m.t.BACKUP_URL);
  assert.equal(m.chamadas[0].opts.method, 'POST');
  assert.deepEqual(Object.keys(m.chamadas[0].opts.headers).sort(), ['Authorization', 'Content-Type']);
  assert.equal(m.chamadas[0].opts.headers.Authorization, 'Bearer ID-TOKEN-DE-TESTE');
  assert.deepEqual(m.avisos, [['Backup concluído! 7 docs salvos.', 'ok']]);
  assert.equal(m.els.backupBtn.disabled, false);
});

test('recusado pela function (403): mostra o motivo e o botão volta', async () => {
  const m = montar({ resposta: { status: 403, body: { ok: false, erro: 'Só o suporte do Gestão Joey faz backup manual.' } } });
  await m.t.dispararBackup();
  assert.deepEqual(m.avisos, [['Erro no backup: Só o suporte do Gestão Joey faz backup manual.', 'error']]);
  assert.match(m.els.backupStatus.innerHTML, /Só o suporte/);
  assert.equal(m.els.backupBtn.disabled, false);
  assert.equal(m.els.backupBtn.textContent, '▶ Fazer backup agora');
});

test('sem login: não chama a function', async () => {
  const m = montar({ logado: false });
  await m.t.dispararBackup();
  assert.equal(m.chamadas.length, 0);
  assert.match(m.avisos[0][0], /faça login de novo/);
});

test('o botão só aparece para super admin', async () => {
  let m = montar({ claims: {} });
  await m.t.carregarHistoricoBackup(); await espera();
  assert.equal(m.els.backupBtn.style.display, 'none');
  m = montar({ claims: { superAdmin: 'true' } });
  await m.t._backupAjustarBotao();
  assert.equal(m.els.backupBtn.style.display, 'none', 'só o claim booleano true vale');
  m = montar({ claims: { superAdmin: true } });
  await m.t.carregarHistoricoBackup(); await espera();
  assert.equal(m.els.backupBtn.style.display, '');
  assert.match(m.els.backupStatus.innerHTML, /Nenhum backup realizado ainda/);
});
