// 🔒 Senha da aba Relatórios (04/12/2026): opcional por loja (config/painel.relatoriosComSenha). Ligado, a aba pede a
// SENHA DO LOGIN do painel (reauthenticate no Firebase Auth — nada de senha gravado; trocou a senha do login, trocou
// aqui) e fica liberada por 5 min depois de sair dela. Roda com `npm test`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar } = require('./sandbox');

// Auth falso: a "senha do login" é `senhaLogin` (mudar a variável = trocar a senha do painel).
function painel(senhaLogin = 'joey2026') {
  const a = carregar('painel.html');
  a.rodar("slug = 'teste'");
  const estado = { senha: senhaLogin, tentativas: 0 };
  const auth = () => ({
    currentUser: {
      email: 'dono@joey.app.br',
      reauthenticateWithCredential: async (cred) => {
        estado.tentativas++;
        if (cred.senha !== estado.senha) { const e = new Error('x'); e.code = 'auth/invalid-credential'; throw e; }
        return {};
      },
    },
  });
  auth.EmailAuthProvider = { credential: (email, senha) => ({ email, senha }) };
  a.ctx.firebase.auth = auth;
  a.estado = estado;
  return a;
}
const val = (a, id, v) => { a.ctx.document.getElementById(id).value = v; };
const aberto = (a) => a.ctx.document.getElementById('panel-relatorios').style.display === 'flex';
const modal = (a) => a.ctx.document.getElementById('relSenhaModal').style.display === 'flex';

test('trava desligada (padrão): Relatórios abre direto — nada muda para quem não usa', () => {
  const a = painel();
  a.rodar('_relTrava = false');
  a.rodar("showPanel('relatorios', null)");
  assert.equal(aberto(a), true);
  assert.equal(modal(a), false);
});

test('ligar exige a senha do login; depois pede a senha, recusa a errada, abre com a certa e não pede por 5 min', async () => {
  const a = painel();
  a.rodar('_relTrava = false');

  val(a, 'relSenhaLogin', 'errada');
  await a.rodar('relSenhaAlternar()');
  assert.equal(a.fs.escritas.filter((e) => e.path === 'clientes/teste/config/painel').length, 0, 'senha errada não liga');

  val(a, 'relSenhaLogin', 'joey2026');
  await a.rodar('relSenhaAlternar()');
  const w = a.fs.escritas.find((e) => e.path === 'clientes/teste/config/painel');
  assert.equal(w.data.relatoriosComSenha, true);
  assert.equal(w.opts && w.opts.merge, true, 'merge: não apaga o autoAceitar');
  assert.ok(!JSON.stringify(w.data).includes('joey2026'), 'nenhuma senha é gravada');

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
  assert.equal(aberto(a), true, 'abriu com a senha do login');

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

test('trocou a senha do login → a dos relatórios troca junto; Bloquear fecha na hora; desligar exige a senha', async () => {
  const a = painel('antiga1');
  a.rodar('_relTrava = true');
  a.estado.senha = 'nova2026';                                // dono trocou a senha do painel

  a.rodar("showPanel('relatorios', null)");
  val(a, 'relSenhaInput', 'antiga1');
  await a.rodar('relSenhaEntrar()');
  assert.equal(aberto(a), false, 'a senha antiga não abre mais');
  val(a, 'relSenhaInput', 'nova2026');
  await a.rodar('relSenhaEntrar()');
  assert.equal(aberto(a), true, 'a nova abre, sem configurar nada');

  a.rodar('relBloquearAgora()');
  assert.equal(aberto(a), false);
  a.rodar("showPanel('relatorios', null)");
  assert.equal(modal(a), true, 'bloqueado: pede senha');

  const antes = a.fs.escritas.length;
  val(a, 'relSenhaLogin', 'antiga1');
  await a.rodar('relSenhaAlternar()');
  assert.equal(a.fs.escritas.length, antes, 'sem a senha certa não desliga');
  val(a, 'relSenhaLogin', 'nova2026');
  await a.rodar('relSenhaAlternar()');
  assert.equal(a.fs.escritas.at(-1).data.relatoriosComSenha, false, 'desligou');
});
