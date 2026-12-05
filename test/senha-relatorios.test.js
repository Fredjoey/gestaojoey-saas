// 🔒 Senha da aba Relatórios (04/12/2026): config/painel.senhaRelatorios = { hash, salt, em }. Sem senha nada muda;
// com senha a aba pede a senha e fica liberada por 5 min depois de sair dela. Roda com `npm test`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar } = require('./sandbox');

function painel() {
  const a = carregar('painel.html');
  a.rodar("slug = 'teste'");
  return a;
}
const val = (a, id, v) => { a.elementos[id] = a.elementos[id] || a.ctx.document.getElementById(id); a.ctx.document.getElementById(id).value = v; };
const aberto = (a) => a.ctx.document.getElementById('panel-relatorios').style.display === 'flex';
const modal = (a) => a.ctx.document.getElementById('relSenhaModal').style.display === 'flex';

test('sem senha configurada: Relatórios abre direto (nada muda para quem não usa)', () => {
  const a = painel();
  a.rodar('_relSenhaCfg = null');
  a.rodar("showPanel('relatorios', null)");
  assert.equal(aberto(a), true);
  assert.equal(modal(a), false);
});

test('com senha: pede a senha, recusa a errada, abre com a certa e não pede de novo por 5 min', async () => {
  const a = painel();
  a.rodar('_relSenhaCfg = null');
  val(a, 'relSenhaNova', 'joey2026'); val(a, 'relSenhaNova2', 'joey2026');
  await a.rodar('relSenhaSalvar()');
  const w = a.fs.escritas.find((e) => e.path === 'clientes/teste/config/painel' && e.data.senhaRelatorios);
  assert.ok(w, 'gravou a senha em config/painel');
  assert.ok(!JSON.stringify(w.data).includes('joey2026'), 'a senha em texto NÃO é gravada');
  assert.equal(w.opts && w.opts.merge, true, 'merge: não apaga o autoAceitar');
  a.ctx.__sr = w.data.senhaRelatorios;
  a.rodar('_relSenhaCfg = __sr');

  a.rodar("showPanel('pedidos', null)");
  a.rodar("showPanel('relatorios', null)");
  assert.equal(modal(a), true, 'abriu o pedido de senha');
  assert.equal(aberto(a), false, 'relatórios NÃO abriu');

  val(a, 'relSenhaInput', 'errada');
  await a.rodar('relSenhaEntrar()');
  assert.equal(aberto(a), false);
  assert.match(a.ctx.document.getElementById('relSenhaErro').textContent, /incorreta/);

  val(a, 'relSenhaInput', 'joey2026');
  await a.rodar('relSenhaEntrar()');
  assert.equal(aberto(a), true, 'abriu com a senha certa');

  a.rodar("showPanel('pedidos', null)");
  a.ctx.document.getElementById('relSenhaModal').style.display = 'none';
  a.rodar("showPanel('relatorios', null)");
  assert.equal(aberto(a), true, 'voltou dentro dos 5 min sem pedir senha');
  assert.equal(modal(a), false);

  a.rodar("showPanel('pedidos', null)");
  a.rodar('_relSetLiberado(Date.now() - 1)');                // passaram os 5 min
  a.rodar("showPanel('relatorios', null)");
  assert.equal(aberto(a), false, 'depois dos 5 min pede de novo');
  assert.equal(modal(a), true);
});

test('🔒 Bloquear fecha na hora; trocar e remover a senha exigem a senha atual', async () => {
  const a = painel();
  a.ctx.__sr = { salt: 'ab', hash: await (async () => { const b = await require('crypto').webcrypto.subtle.digest('SHA-256', new TextEncoder().encode('ab:1234')); return Buffer.from(b).toString('hex'); })() };
  a.rodar('_relSenhaCfg = __sr; _relSetLiberado(Date.now() + 60000)');
  a.rodar("showPanel('relatorios', null)");
  assert.equal(aberto(a), true);
  a.rodar('relBloquearAgora()');
  assert.equal(aberto(a), false);
  a.rodar("showPanel('relatorios', null)");
  assert.equal(modal(a), true, 'bloqueado: pede senha');

  const antes = a.fs.escritas.length;
  val(a, 'relSenhaAtual', 'errada'); val(a, 'relSenhaNova', '9999'); val(a, 'relSenhaNova2', '9999');
  await a.rodar('relSenhaSalvar()');
  await a.rodar('relSenhaRemover()');
  assert.equal(a.fs.escritas.length, antes, 'sem a senha atual não troca nem remove');

  val(a, 'relSenhaAtual', '1234');
  await a.rodar('relSenhaRemover()');
  const w = a.fs.escritas.at(-1);
  assert.equal(w.path, 'clientes/teste/config/painel');
  assert.ok('senhaRelatorios' in w.data, 'removeu o campo');
});
