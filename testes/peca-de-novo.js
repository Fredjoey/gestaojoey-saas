// TESTE — "🔄 Peça de novo" do cardápio lê os pedidos DA SESSÃO (authUid), não por telefone.
//   node testes/peca-de-novo.js    (hermético: extrai a função do cardapio.html, sem navegador)
//
// 06/12/2026 (fila da madrugada, tarefa 02 — regras do Firestore): a busca antiga era
// `pedidos.where('tel','==',…).orderBy('criadoEm')`. As regras só deixam o cliente anônimo listar pedidos com
// `authUid == uid` (LGPD), então a consulta era NEGADA — e o pedido do cardápio nem tem `tel`/`criadoEm` no topo.
// Resultado: o "Peça de novo" nunca aparecia. O teste trava a consulta nova e a conta dos itens.
const fs = require('fs'), path = require('path'), vm = require('vm');

let falhas = 0, total = 0;
function ok(nome, real, esperado) {
  total++;
  const bate = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bate) falhas++;
  console.log(`  ${bate ? 'OK   ' : 'FALHA'} ${String(nome).padEnd(60)} ${JSON.stringify(real)}${bate ? '' : `  ← esperado ${JSON.stringify(esperado)}`}`);
}

const SRC = fs.readFileSync(path.join(__dirname, '../cardapio.html'), 'utf8');
function trecho(nome) {
  const i = SRC.indexOf('function ' + nome + '(');
  if (i < 0) throw new Error('não achei ' + nome);
  let d = 0;
  for (let k = SRC.indexOf('{', i); k < SRC.length; k++) {
    if (SRC[k] === '{') d++; else if (SRC[k] === '}') { d--; if (!d) return SRC.slice(i, k + 1); }
  }
}

function montar({ usuario, pedidos }) {
  const consultas = [];
  const ouvintes = [];
  let renders = 0;
  const auth = {
    currentUser: usuario,
    onAuthStateChanged(cb) { ouvintes.push(cb); return () => { const i = ouvintes.indexOf(cb); if (i >= 0) ouvintes.splice(i, 1); }; },
  };
  const consulta = (col) => {
    const q = { col, where: [], orderBy: [], limit: null };
    const api = {
      where(c, op, v) { q.where.push([c, op, v]); return api; },
      orderBy(c, d) { q.orderBy.push([c, d]); return api; },
      limit(n) { q.limit = n; return api; },
      get() {
        consultas.push(q);
        const docs = pedidos.filter((p) => q.where.every(([c, , v]) => p[c] === v)).slice(0, q.limit || 1e9);
        return Promise.resolve({ docs: docs.map((p) => ({ data: () => p })) });
      },
    };
    return api;
  };
  const ctx = {
    console, slug: 'joey', clienteData: { tel: '21999990000' }, _pecaDeNovoIds: [],
    firebase: { auth: () => auth }, db: { collection: consulta },
    renderPecaDeNovo() { renders++; },
  };
  vm.createContext(ctx);
  vm.runInContext(trecho('carregarPecaDeNovo'), ctx);
  return { ctx, auth, consultas, ouvintes, renders: () => renders };
}
const espera = () => new Promise((r) => setTimeout(r, 0));

(async () => {
  console.log('Peça de novo — consulta');
  {
    const m = montar({ usuario: { uid: 'anon1' }, pedidos: [] });
    m.ctx.carregarPecaDeNovo(); await espera();
    ok('consulta pelos pedidos da sessão (authUid == uid)', m.consultas[0].where, [['authUid', '==', 'anon1']]);
    ok('sem filtro de telefone e sem orderBy (sem índice)', [m.consultas[0].orderBy.length, m.consultas[0].where.some(([c]) => c === 'tel')], [0, false]);
    ok('coleção do tenant', m.consultas[0].col, 'clientes/joey/pedidos');
  }
  {
    const m = montar({ usuario: { uid: 'anon1' }, pedidos: [] });
    m.ctx.clienteData = null;
    m.ctx.carregarPecaDeNovo(); await espera();
    ok('sem cliente salvo (primeira visita): não consulta', m.consultas.length, 0);
  }
  {
    const m = montar({ usuario: null, pedidos: [{ authUid: 'anon9', ts: 1, status: 'finalizado', itens: [{ id: 'r1', qty: 1 }] }] });
    m.ctx.carregarPecaDeNovo(); await espera();
    ok('sessão anônima ainda não pronta: espera o login', [m.consultas.length, m.ouvintes.length], [0, 1]);
    m.auth.currentUser = { uid: 'anon9' };
    m.ouvintes[0]({ uid: 'anon9' }); await espera();
    ok('quando a sessão fica pronta, consulta uma vez e para de ouvir', [m.consultas.length, m.ouvintes.length, m.consultas[0].where[0][2]], [1, 0, 'anon9']);
    ok('e mostra o item', m.ctx._pecaDeNovoIds, ['r1']);
  }

  console.log('Peça de novo — conta dos itens');
  {
    const P = (ts, status, itens) => ({ authUid: 'anon1', ts, status, itens });
    const pedidos = [
      P(10, 'finalizado', [{ id: 'burger', qty: 2 }, { id: 'coca', qty: 1 }]),
      P(20, 'finalizado', [{ id: 'burger', qty: 1 }, { id: 'batata' }]),
      P(30, 'cancelado', [{ id: 'pizza', qty: 9 }]),
      P(40, 'entregue', [{ id: 7, qty: 1 }, { nome: 'sem id', qty: 3 }]),
      { authUid: 'outro', ts: 50, status: 'finalizado', itens: [{ id: 'nao-meu', qty: 50 }] },
    ];
    const m = montar({ usuario: { uid: 'anon1' }, pedidos });
    m.ctx.carregarPecaDeNovo(); await espera();
    ok('mais pedido primeiro; empate: o do pedido mais recente; cancelado e de outra sessão fora', m.ctx._pecaDeNovoIds, ['burger', '7', 'batata', 'coca']);
    ok('desenha a seção', m.renders(), 1);
  }
  {
    const pedidos = [];
    for (let i = 0; i < 40; i++) pedidos.push({ authUid: 'anon1', ts: i, status: 'finalizado', itens: [{ id: i < 10 ? 'velho' : 'novo', qty: 1 }] });
    const m = montar({ usuario: { uid: 'anon1' }, pedidos });
    m.ctx.carregarPecaDeNovo(); await espera();
    ok('só os 30 pedidos mais recentes contam', m.ctx._pecaDeNovoIds, ['novo']);
  }
  {
    const m = montar({ usuario: { uid: 'anon1' }, pedidos: [] });
    m.ctx.db.collection = () => ({ where() { return this; }, limit() { return this; }, get: () => Promise.reject(Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' })) });
    let erro = null;
    try { m.ctx.carregarPecaDeNovo(); await espera(); await espera(); } catch (e) { erro = e; }
    ok('regra negando: some em silêncio, sem quebrar o cardápio', [erro, m.renders()], [null, 0]);
  }

  console.log(`\npeca-de-novo: ${total - falhas}/${total} ${falhas ? 'FALHOU' : 'ok'}`);
  process.exit(falhas ? 1 : 0);
})();
