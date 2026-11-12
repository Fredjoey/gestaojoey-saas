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
const pubTxt = PN.slice(PN.indexOf('function _tempoAutoPublicar'));
const trechoMapa = pubTxt.split('const porPedido')[1].split('const chavePed')[0].replace(/\/\/.*$/gm, '');
ok('mapa por pedido não leva cliente, item nem motoboy', /cliente|entregador|itens/.test(trechoMapa), false);
const pubPublico = pubTxt.split('const pub = r')[1].split(';')[0];
ok('doc PÚBLICO (config/loja) não leva fila nem pedidos', /pedidos|fila|porPedido/.test(pubPublico), false);
ok('quadro vai para filaAoVivo/{chave do dia}', /filaAoVivo\/\$\{ch\}/.test(pubTxt.slice(0, 4000)), true);

console.log('\n=== 2) página: o que o cliente vê ===');
const FL = fonte('fila.html');
const F = { console, Intl }; vm.createContext(F);
vm.runInContext('var VALIDADE_MIN = 10;', F);
['hhmmSP', 'montarQuadro', 'linkValido'].forEach(n => vm.runInContext(funcao(FL, n), F));
const LOJA = { tempoAutoCfg: { ativo: true } };
const QD = (pedidos, extra) => Object.assign({ calculadoEm: T - 60000, pedidos }, extra || {});
const mapa = {
  '36803': { st: 'S' }, '36805': { st: 'P' }, '36806': { st: 'C', naFrente: 0, chegaEm: SP('2026-11-11T21:20:00') },
  '36808': { st: 'C', naFrente: 1, chegaEm: SP('2026-11-11T21:28:00') }, '36810': { st: 'C', naFrente: 2, chegaEm: SP('2026-11-11T21:40:00') },
  '36811': { st: 'R' }, '36812': { st: 'P', ret: true }, '36800': { st: 'S' },
};
let q = F.montarQuadro(LOJA, QD(mapa), '36810', T);
ok('colunas', [q.cols.C.map(c => c.n), q.cols.P.map(c => c.n), q.cols.S.map(c => c.n)], [['36806', '36808', '36810', '36811'], ['36805', '36812'], ['36803', '36800']]);
ok('recebido aparece na cozinha marcado', q.cols.C.find(c => c.n === '36811').r, true);
ok('meu pedido em preparo', [q.meu.titulo, q.meu.passo, q.meu.linhas], ['👨‍🍳 Em preparo', 2, ['<b>2 pedidos na frente do seu</b>', 'Chegada prevista: por volta de 21h40']]);
ok('próximo da fila', F.montarQuadro(LOJA, QD(mapa), '36806', T).meu.linhas[0], '<b>O seu é o próximo da fila!</b>');
ok('retirada pronta: pode buscar, sem hora de chegada', F.montarQuadro(LOJA, QD(mapa), '36812', T).meu.linhas, ['<b>Pode vir buscar!</b>']);
ok('saiu', F.montarQuadro(LOJA, QD(mapa), '36803', T).meu.titulo, '🛵 Saiu para entrega');
ok('recebido', F.montarQuadro(LOJA, QD(mapa), '36811', T).meu.passo, 1);
ok('fresco e sem aviso', [q.fresco, q.aviso], [true, null]);
q = F.montarQuadro(LOJA, QD(mapa), '99999', T);
ok('pedido fora do quadro: avisa', [q.meu.achou, /não está na fila agora/.test(q.aviso)], [false, true]);
q = F.montarQuadro(LOJA, QD(mapa, { calculadoEm: T - 15 * 60000 }), '36810', T);
ok('publicação de 15 min: pausado, sem dados do pedido', [q.fresco, q.meu.achou, /Atualização pausada \(última às 20h45\)/.test(q.aviso)], [false, false, true]);
q = F.montarQuadro({ tempoAutoCfg: { ativo: false } }, QD(mapa), '36810', T);
ok('automático desligado: avisa', [q.fresco, /desligado/.test(q.aviso)], [false, true]);
ok('sem ?p=: só o quadro', F.montarQuadro(LOJA, QD(mapa), null, T).meu, null);
ok('?p= com lixo é limpo', F.montarQuadro(LOJA, QD(mapa), '36810"><script>', T).meu.n, '36810script');
ok('doc vazio não quebra', F.montarQuadro({}, null, '1', T).fresco, false);
ok('quadro ainda não publicado: pausado', F.montarQuadro(LOJA, null, '36810', T).fresco, false);

console.log('\n=== 3) link do pedido (só quem pediu vê) ===');
const lk = { pedidoId: '36810', chave: 'abcdefghijklmnopqrstuvwx', expiraEm: T + 3600000 };
ok('link válido', F.linkValido(lk, T), 'ok');
ok('link vencido', F.linkValido(Object.assign({}, lk, { expiraEm: T - 1 }), T), 'expirado');
ok('código inexistente', F.linkValido(null, T), 'invalido');
ok('doc sem chave', F.linkValido({ pedidoId: '1', expiraEm: T + 1 }, T), 'invalido');
ok('chave curta demais', F.linkValido(Object.assign({}, lk, { chave: 'abc' }), T), 'invalido');
ok('página sem ?k= não abre fila (não lê quadro nenhum)', /if \(k\.length < 10\) \{ semLink\(/.test(FL), true);
ok('página não aceita mais ?p=', /get\('p'\)/.test(FL), false);
ok('página escuta o link (encurta na hora)', /acompanhar\/' \+ k\)\.onSnapshot/.test(FL), true);

console.log('\n=== 4) quando o link acaba ===');
vm.runInContext('var' + PN.slice(PN.indexOf('const LINK_FILA = {') + 5, PN.indexOf('};', PN.indexOf('const LINK_FILA = {')) + 2), P);
vm.runInContext(funcao(PN, 'expiraLinkFila'), P);
const t0 = SP('2026-11-11T19:00:00'), min = (x) => x == null ? null : Math.round((x - t0) / 60000);
const pd = (o) => Object.assign({ id: '1', entrega: 'delivery', status: 'producao', ts: t0 }, o);
ok('em preparo: teto de 3 h', min(P.expiraLinkFila(pd(), t0 + 30 * 60000)), 180);
ok('delivery saiu 19h40: acaba 20h00', min(P.expiraLinkFila(pd({ status: 'entregue', saiuParaEntregaEm: { toMillis: () => t0 + 40 * 60000 } }), t0 + 41 * 60000)), 60);
ok('retirada pronta 19h30, sem baixa: acaba 20h30', min(P.expiraLinkFila(pd({ entrega: 'retirada', status: 'pronto', prontoEm: t0 + 30 * 60000 }), t0 + 31 * 60000)), 90);
ok('retirada entregue às 19h45: acaba 19h50', min(P.expiraLinkFila(pd({ entrega: 'retirada', status: 'entregue' }), t0 + 45 * 60000)), 50);
ok('cancelado às 19h10: acaba na hora', min(P.expiraLinkFila(pd({ status: 'cancelado', canceladoEm: t0 + 10 * 60000 }), t0 + 11 * 60000)), 10);
ok('saiu depois do teto: fica no teto', min(P.expiraLinkFila(pd({ saiuParaEntregaEm: t0 + 179 * 60000 }), t0 + 179 * 60000)), 180);

console.log('\n=== 5) contagem regressiva até a chegada prevista (Fred, 11/11/2026) ===');
const C = {}; vm.createContext(C); vm.runInContext(funcao(fonte('fila.html'), 'contagem'), C);
ok('16 min e 2 s', C.contagem(T + (16 * 60 + 2) * 1000, T), '16 min 02 s');
ok('menos de 1 min', C.contagem(T + 9000, T), '9 s');
ok('mais de 1 hora', C.contagem(T + (65 * 60 + 5) * 1000, T), '1 h 05 min');
ok('chegou a hora: nunca negativo', C.contagem(T, T), 'a qualquer momento');
ok('passou da hora', C.contagem(T - 120000, T), 'a qualquer momento');

console.log('\n=== 6) cozinha animada: uma cena por estado (Fred, 12/11/2026) ===');
vm.runInContext(funcao(fonte('fila.html'), 'cenaCozinha'), C);
const rotulo = (p, r) => (C.cenaCozinha(p, r).match(/aria-label="([^"]*)"/) || [])[1];
ok('recebido: comanda', rotulo(1), 'A comanda do seu pedido chegou na cozinha');
ok('em preparo: broiler e forno', rotulo(2), 'Seu pedido está sendo preparado');
ok('pronto', rotulo(3), 'Seu pedido está pronto');
ok('saiu: motoboy', rotulo(4), 'Seu pedido está a caminho');
ok('retirada pronta avisa "pode vir buscar"', C.cenaCozinha(3, true).includes('pode vir buscar'), true);
ok('delivery pronto não diz "pode vir buscar"', C.cenaCozinha(3, false).includes('pode vir buscar'), false);
ok('cena fecha todos os <g>', ['1','2','3','4'].every(p => { const s = C.cenaCozinha(+p); return (s.match(/<g/g) || []).length === (s.match(/<\/g>/g) || []).length; }), true);

console.log(`\n${total - falhas}/${total} ok${falhas ? ` — ${falhas} FALHA(S)` : ''}`);
process.exit(falhas ? 1 : 0);
