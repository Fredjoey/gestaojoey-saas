// TESTE — quadro da fila (/fila?p=<nº>): o que o painel publica e o que a página mostra.
//   node testes/fila.js      (hermético)
//
// Pedido do Fred (10/11/2026): o cliente acompanhar pelo link do WhatsApp um quadro com os pedidos,
// "sem mostrar os nomes e o que é", atualizado em tempo real. O que mais importa:
//   · só número e estado saem para o doc público (nada de cliente, item ou motoboy);
//   · mesa, agendado, cancelado e pedido velho ficam fora;
//   · painel fechado / automático desligado: a página diz que está pausada, nunca mostra fila velha.

const fs = require('fs'), path = require('path'), vm = require('vm');
let falhas = 0, total = 0;
function ok(nome, real, esperado) {
  total++;
  const bate = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bate) falhas++;
  console.log(`  ${bate ? 'OK   ' : 'FALHA'} ${String(nome).padEnd(56)} ${JSON.stringify(real).slice(0, 140)}${bate ? '' : `  ← esperado ${JSON.stringify(esperado)}`}`);
}
const fonte = (a) => fs.readFileSync(path.join(__dirname, '..', a), 'utf8');
function funcao(SRC, nome) { const i = SRC.indexOf('function ' + nome + '('); if (i < 0) throw new Error('não achei ' + nome); let d = 0;
  for (let k = SRC.indexOf('{', i); k < SRC.length; k++) { if (SRC[k] === '{') d++; else if (SRC[k] === '}') { d--; if (!d) return SRC.slice(i, k + 1); } } }
const SP = (iso) => Date.parse(iso + '-03:00');
const T = SP('2026-11-11T21:00:00');

console.log('\n=== 1) painel: estado de cada pedido no quadro ===');
const PN = fonte('painel.html');
const P = { console }; vm.createContext(P);
vm.runInContext('var' + PN.slice(PN.indexOf('const QUADRO_FILA = {') + 5, PN.indexOf('};', PN.indexOf('const QUADRO_FILA = {')) + 2), P);
['_msDe', 'estadoNoQuadro'].forEach(n => vm.runInContext(funcao(PN, n), P));
const ped = (o) => Object.assign({ id: '1', entrega: 'delivery', status: 'producao', ts: T - 20 * 60000 }, o);
ok('novo → R', P.estadoNoQuadro(ped({ status: 'novo' }), T), 'R');
ok('produção → C', P.estadoNoQuadro(ped(), T), 'C');
ok('pronto → P', P.estadoNoQuadro(ped({ status: 'pronto', prontoEm: T - 60000 }), T), 'P');
ok('saiu há 10 min → S', P.estadoNoQuadro(ped({ status: 'entregue', saiuParaEntregaEm: { toMillis: () => T - 10 * 60000 } }), T), 'S');
ok('saiu há 25 min → fora', P.estadoNoQuadro(ped({ status: 'entregue', saiuParaEntregaEm: T - 25 * 60000 }), T), null);
ok('retirada em produção → C', P.estadoNoQuadro(ped({ entrega: 'retirada' }), T), 'C');
ok('retirada pronta há 30 min → P', P.estadoNoQuadro(ped({ entrega: 'retirada', status: 'pronto', prontoEm: T - 30 * 60000 }), T), 'P');
ok('retirada pronta há 70 min → fora', P.estadoNoQuadro(ped({ entrega: 'retirada', status: 'pronto', prontoEm: T - 70 * 60000 }), T), null);
ok('retirada entregue → fora', P.estadoNoQuadro(ped({ entrega: 'retirada', status: 'entregue' }), T), null);
ok('cancelado → fora', P.estadoNoQuadro(ped({ status: 'cancelado' }), T), null);
ok('mesa → fora', P.estadoNoQuadro(ped({ mesa: 'mesa-2' }), T), null);
ok('no local → fora', P.estadoNoQuadro(ped({ entrega: 'local' }), T), null);
ok('agendado → fora', P.estadoNoQuadro(ped({ agendado: true }), T), null);
ok('pedido de 5 h atrás → fora', P.estadoNoQuadro(ped({ ts: T - 5 * 3600000 }), T), null);
ok('o que vai para o doc público não leva cliente', /cliente|entregador|itens/.test(PN.slice(PN.indexOf('function _tempoAutoPublicar'), PN.indexOf('function _tempoAutoPublicar') + 2600).split('const porPedido')[1].split('const chavePed')[0].replace(/\/\/.*$/gm, '')), false);

console.log('\n=== 2) página: o que o cliente vê ===');
const FL = fonte('fila.html');
const F = { console, Intl }; vm.createContext(F);
vm.runInContext('var VALIDADE_MIN = 10;', F);
['hhmmSP', 'montarQuadro'].forEach(n => vm.runInContext(funcao(FL, n), F));
const loja = (pedidos, extra) => Object.assign({ tempoAutoCfg: { ativo: true }, tempoAuto: { calculadoEm: T - 60000, pedidos } }, extra || {});
const mapa = {
  '36803': { st: 'S' }, '36805': { st: 'P' }, '36806': { st: 'C', naFrente: 0, chegaEm: SP('2026-11-11T21:20:00') },
  '36808': { st: 'C', naFrente: 1, chegaEm: SP('2026-11-11T21:28:00') }, '36810': { st: 'C', naFrente: 2, chegaEm: SP('2026-11-11T21:40:00') },
  '36811': { st: 'R' }, '36812': { st: 'P', ret: true }, '36800': { st: 'S' },
};
let q = F.montarQuadro(loja(mapa), '36810', T);
ok('colunas', [q.cols.C.map(c => c.n), q.cols.P.map(c => c.n), q.cols.S.map(c => c.n)], [['36806', '36808', '36810', '36811'], ['36805', '36812'], ['36803', '36800']]);
ok('recebido aparece na cozinha marcado', q.cols.C.find(c => c.n === '36811').r, true);
ok('meu pedido em preparo', [q.meu.titulo, q.meu.passo, q.meu.linhas], ['👨‍🍳 Em preparo', 2, ['<b>2 pedidos na frente do seu</b>', 'Chegada prevista: por volta de 21h40']]);
ok('próximo da fila', F.montarQuadro(loja(mapa), '36806', T).meu.linhas[0], '<b>O seu é o próximo da fila!</b>');
ok('retirada pronta: pode buscar, sem hora de chegada', F.montarQuadro(loja(mapa), '36812', T).meu.linhas, ['<b>Pode vir buscar!</b>']);
ok('saiu', F.montarQuadro(loja(mapa), '36803', T).meu.titulo, '🛵 Saiu para entrega');
ok('recebido', F.montarQuadro(loja(mapa), '36811', T).meu.passo, 1);
ok('fresco e sem aviso', [q.fresco, q.aviso], [true, null]);
q = F.montarQuadro(loja(mapa), '99999', T);
ok('pedido fora do quadro: avisa', [q.meu.achou, /não está na fila agora/.test(q.aviso)], [false, true]);
q = F.montarQuadro(loja(mapa, { tempoAuto: { calculadoEm: T - 15 * 60000, pedidos: mapa } }), '36810', T);
ok('publicação de 15 min: pausado, sem dados do pedido', [q.fresco, q.meu.achou, /Atualização pausada \(última às 20h45\)/.test(q.aviso)], [false, false, true]);
q = F.montarQuadro(loja(mapa, { tempoAutoCfg: { ativo: false } }), '36810', T);
ok('automático desligado: avisa', [q.fresco, /desligado/.test(q.aviso)], [false, true]);
ok('sem ?p=: só o quadro', F.montarQuadro(loja(mapa), null, T).meu, null);
ok('?p= com lixo é limpo', F.montarQuadro(loja(mapa), '36810"><script>', T).meu.n, '36810script');
ok('doc vazio não quebra', F.montarQuadro({}, '1', T).fresco, false);

console.log(`\n${total - falhas}/${total} ok${falhas ? ` — ${falhas} FALHA(S)` : ''}`);
process.exit(falhas ? 1 : 0);
