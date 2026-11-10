// TESTE — previsão automática do delivery pela fila da cozinha.
//   node testes/previsao-tempo.js      (hermético)
//
// Pedido do Fred (08/11/2026): o tempo do delivery deixar de ser um número digitado e passar a sair
// da fila real da cozinha. Calibrado em 488 deliveries da noite (09/10–07/11), pedidos de 19h em diante:
//   27 min + 4,2 min por pedido na cozinha (metade disso acima de 10) + trajeto.
// O que mais importa aqui:
//   · automático DESLIGADO = tudo igual a antes (SaaS inteiro usa este código);
//   · publicação velha (painel fechado) cai no tempo manual — nunca mostra número congelado;
//   · almoço e mesa ficam de fora;
//   · painel e cardápio têm cópias das mesmas funções e precisam dar a mesma resposta.

const fs = require('fs'), path = require('path'), vm = require('vm');

let falhas = 0, total = 0;
function ok(nome, real, esperado) {
  total++;
  const bate = JSON.stringify(real) === JSON.stringify(esperado);
  if (!bate) falhas++;
  console.log(`  ${bate ? 'OK   ' : 'FALHA'} ${String(nome).padEnd(58)} ${JSON.stringify(real)}${bate ? '' : `  ← esperado ${JSON.stringify(esperado)}`}`);
}

function fonte(arquivo) { return fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8'); }
function funcao(SRC, nome) {
  const i = SRC.indexOf('function ' + nome + '(');
  if (i < 0) throw new Error(`não achei ${nome}`);
  let d = 0;
  for (let k = SRC.indexOf('{', i); k < SRC.length; k++) {
    if (SRC[k] === '{') d++; else if (SRC[k] === '}') { d--; if (!d) return SRC.slice(i, k + 1); }
  }
}
function constante(SRC, nome) {
  const i = SRC.indexOf('const ' + nome + ' = {');
  if (i < 0) throw new Error(`não achei ${nome}`);
  return 'var' + SRC.slice(i + 5, SRC.indexOf('};', i) + 2);
}
function montar(arquivo, nomes, extras) {
  const SRC = fonte(arquivo);
  const ctx = Object.assign({ console }, extras || {});
  vm.createContext(ctx);
  vm.runInContext(constante(SRC, 'TEMPO_AUTO_PADRAO'), ctx);
  nomes.forEach(n => vm.runInContext(funcao(SRC, n), ctx));
  return ctx;
}

const SP = (iso) => Date.parse(iso + '-03:00');
const NOITE = SP('2026-11-07T21:00:00');

const P = montar('painel.html', ['_hhmmParaMin', 'tempoAutoCfg', '_minDoDiaSP', '_hhmmDeMs', 'previsaoDelivery',
  'tempoDeliveryAgora', 'filaCozinha', 'previsaoDoPedido', 'linhasPrevisaoMsg']);
const C = montar('cardapio.html', ['_hhmmParaMin', 'tempoAutoCfg', '_minDoDiaSP', 'tempoDeliveryAgora', '_previsaoParaGravar'],
  { CONFIG: {} });
const cfgPadrao = vm.runInContext('TEMPO_AUTO_PADRAO', P);

console.log('\n=== 1) relógio de São Paulo ===');
ok('21h00 → 1260', P._minDoDiaSP(NOITE), 1260);
ok('00h05 → 5', P._minDoDiaSP(SP('2026-11-08T00:05:00')), 5);
ok('hora formatada', P._hhmmDeMs(SP('2026-11-07T21:05:00')), '21h05');
ok('"19:00" → 1140', P._hhmmParaMin('19:00'), 1140);
ok('"25:00" inválido', P._hhmmParaMin('25:00'), null);
ok('lixo inválido', P._hhmmParaMin('sete'), null);

console.log('\n=== 2) a conta ===');
const pd = (fila, iso, km) => { const r = P.previsaoDelivery(fila, P._minDoDiaSP(SP(iso)), cfgPadrao, km); return [r.total, r.de, r.ate]; };
ok('cozinha vazia, 21h, sem distância', pd(0, '2026-11-07T21:00:00'), [32, 30, 40]);
ok('6 na cozinha, 21h', pd(6, '2026-11-07T21:00:00'), [57, 55, 65]);
ok('10 na cozinha (joelho)', pd(10, '2026-11-07T21:00:00'), [74, 70, 80]);
ok('11 na cozinha: passo pela metade', pd(11, '2026-11-07T21:00:00'), [76, 75, 85]);
ok('Sergio 07/11: 18 na fila, 470 m (esperou 84)', pd(18, '2026-11-07T21:25:00', 0.47), [88, 85, 95]);
ok('Ana Beatriz 07/11: 15 na fila, 750 m (esperou 90)', pd(15, '2026-11-07T20:55:00', 0.75), [82, 80, 90]);
ok('18h40, cozinha vazia: espera até 19h', pd(0, '2026-11-07T18:40:00'), [52, 50, 60]);
ok('cliente a 3 km soma 7 min', pd(0, '2026-11-07T21:00:00', 3), [34, 30, 40]);
ok('fila negativa vira 0', pd(-3, '2026-11-07T21:00:00'), [32, 30, 40]);
ok('acima do teto de 90', P.previsaoDelivery(20, 1260, cfgPadrao).acimaDoTeto, true);
ok('abaixo do teto', P.previsaoDelivery(6, 1260, cfgPadrao).acimaDoTeto, false);

console.log('\n=== 3) ajuste do dono (tempoAutoCfg) ===');
ok('sem nada: desligado', P.tempoAutoCfg({}).ativo, false);
ok('ativo só com true de verdade', P.tempoAutoCfg({ tempoAutoCfg: { ativo: 'sim' } }).ativo, false);
ok('ativo true', P.tempoAutoCfg({ tempoAutoCfg: { ativo: true } }).ativo, true);
ok('teto vindo como texto', P.tempoAutoCfg({ tempoAutoCfg: { teto: '80' } }).teto, 80);
ok('teto inválido mantém 90', P.tempoAutoCfg({ tempoAutoCfg: { teto: 'abc' } }).teto, 90);
ok('início inválido mantém 19:00', P.tempoAutoCfg({ tempoAutoCfg: { inicioProducao: '7pm' } }).inicioProducao, '19:00');
ok('início 18:45 aceito', P.tempoAutoCfg({ tempoAutoCfg: { inicioProducao: '18:45' } }).inicioProducao, '18:45');

console.log('\n=== 4) fila da cozinha ===');
const ped = (o) => Object.assign({ id: String(Math.random()), entrega: 'delivery', status: 'producao', ts: NOITE - 10 * 60000 }, o);
const lista = [
  ped({ id: 'a' }), ped({ id: 'b', status: 'novo' }), ped({ id: 'c', entrega: 'retirada' }),
  ped({ id: 'd', status: 'pronto' }), ped({ id: 'e', status: 'cancelado' }), ped({ id: 'f', entrega: 'local' }),
  ped({ id: 'g', mesa: 'mesa-3' }), ped({ id: 'h', origem: 'salao' }), ped({ id: 'i', agendado: true }),
  ped({ id: 'j', ts: NOITE - 5 * 3600000 }), ped({ id: 'k', ts: NOITE + 10 * 60000 }), null,
];
ok('conta delivery+retirada em análise/produção', P.filaCozinha(lista, NOITE), 3);
ok('ignora o próprio pedido', P.filaCozinha(lista, NOITE, { ignorarId: 'a' }), 2);
ok('só os que entraram antes', P.filaCozinha([ped({ id: 'x', ts: NOITE - 60000 }), ped({ id: 'y', ts: NOITE })], NOITE, { antesDe: NOITE }), 1);
ok('lista vazia / nula', [P.filaCozinha([], NOITE), P.filaCozinha(null, NOITE)], [0, 0]);

console.log('\n=== 5) o que o cardápio mostra (painel e cardápio iguais) ===');
const cfgOn = (pub, extra) => Object.assign({ tempo_delivery: '40-60 min', tempoAutoCfg: { ativo: true }, tempoAuto: pub }, extra || {});
const pubOk = { de: 55, ate: 65, fila: 6, calculadoEm: NOITE - 2 * 60000 };
const casos = [
  ['desligado → manual',                 { tempo_delivery: '40-60 min', tempoAuto: pubOk }, NOITE, { texto: '40-60 min', auto: false, de: 40, ate: 60 }],
  ['ligado e fresco → automático',       cfgOn(pubOk), NOITE, { texto: '55-65 min', auto: true, de: 55, ate: 65, fila: 6, acimaDoTeto: false }],
  ['publicação de 11 min → manual',      cfgOn(Object.assign({}, pubOk, { calculadoEm: NOITE - 11 * 60000 })), NOITE, { texto: '40-60 min', auto: false, de: 40, ate: 60 }],
  ['relógio 5 min no futuro → manual',   cfgOn(Object.assign({}, pubOk, { calculadoEm: NOITE + 5 * 60000 })), NOITE, { texto: '40-60 min', auto: false, de: 40, ate: 60 }],
  ['almoço 12h → manual',                cfgOn(Object.assign({}, pubOk, { calculadoEm: SP('2026-11-07T12:00:00') })), SP('2026-11-07T12:01:00'), { texto: '40-60 min', auto: false, de: 40, ate: 60 }],
  ['sem publicação → manual',            cfgOn(null), NOITE, { texto: '40-60 min', auto: false, de: 40, ate: 60 }],
  ['publicação quebrada → manual',       cfgOn({ de: 'x', ate: 60, calculadoEm: NOITE }), NOITE, { texto: '40-60 min', auto: false, de: 40, ate: 60 }],
  ['sem tempo manual → padrão 40-60',    { tempoAutoCfg: { ativo: false } }, NOITE, { texto: '40-60 min', auto: false, de: 40, ate: 60 }],
  ['acima do teto chega ao cardápio',    cfgOn(Object.assign({}, pubOk, { acimaDoTeto: true })), NOITE, { texto: '55-65 min', auto: true, de: 55, ate: 65, fila: 6, acimaDoTeto: true }],
];
casos.forEach(([nome, cfg, agora, esperado]) => {
  ok('painel:   ' + nome, P.tempoDeliveryAgora(cfg, agora), esperado);
  ok('cardápio: ' + nome, C.tempoDeliveryAgora(cfg, agora), esperado);
});
ok('cópias idênticas: TEMPO_AUTO_PADRAO', vm.runInContext('JSON.stringify(TEMPO_AUTO_PADRAO)', C), JSON.stringify(cfgPadrao));
['_hhmmParaMin', 'tempoAutoCfg', '_minDoDiaSP', 'tempoDeliveryAgora'].forEach(n =>
  ok('cópias idênticas: ' + n, funcao(fonte('cardapio.html'), n) === funcao(fonte('painel.html'), n), true));

console.log('\n=== 6) promessa gravada pelo cardápio ===');
C.CONFIG = cfgOn(pubOk, { tempo_retirada: '20-30 min' });
ok('delivery à noite: valor publicado', C._previsaoParaGravar('delivery', NOITE), { de: 55, ate: 65, base: NOITE, auto: true, fila: 6 });
ok('retirada à noite: manual', C._previsaoParaGravar('retirada', NOITE), { de: 20, ate: 30, base: NOITE, auto: false });
const T1840 = SP('2026-11-07T18:40:00');
ok('retirada 18h40: soma 20 min até a cozinha', C._previsaoParaGravar('retirada', T1840), { de: 40, ate: 50, base: T1840, auto: false });
ok('delivery sem publicação 18h40: manual + espera', (C.CONFIG = cfgOn(null, { tempo_retirada: '20-30 min' }), C._previsaoParaGravar('delivery', T1840)), { de: 60, ate: 80, base: T1840, auto: false });
const T12 = SP('2026-11-07T12:00:00');
ok('almoço: manual sem espera', C._previsaoParaGravar('delivery', T12), { de: 40, ate: 60, base: T12, auto: false });
ok('no local: não grava', C._previsaoParaGravar('local', NOITE), null);
C.CONFIG = { tempo_delivery: '40-60 min', tempoAuto: pubOk };
ok('automático desligado: não grava nada', C._previsaoParaGravar('delivery', NOITE), null);

console.log('\n=== 7) previsão de um pedido no painel ===');
const cfgP = { tempo_delivery: '40-60 min', tempo_retirada: '20-30 min', tempoAutoCfg: { ativo: true } };
const novo = { id: 'z', entrega: 'delivery', status: 'novo', ts: NOITE, geoDistLojaKm: 0.8 };
const fila6 = [1, 2, 3, 4, 5, 6].map(i => ped({ id: 'q' + i, ts: NOITE - i * 60000 }));
// 800 m = 2 min de trajeto (menos que os 5 genéricos): 27 + 6×4,2 + 2 = 54 → 50-60
ok('delivery: fila na frente + distância (800 m)', P.previsaoDoPedido(novo, fila6.concat([novo]), NOITE, cfgP), { de: 50, ate: 60, base: NOITE, auto: true, fila: 6 });
const gravada = { de: 50, ate: 60, base: NOITE - 60000, auto: true, fila: 4 };
ok('promessa do cardápio vale', P.previsaoDoPedido(Object.assign({}, novo, { previsao: gravada }), fila6, NOITE, cfgP), gravada);
ok('retirada: manual', P.previsaoDoPedido({ id: 'r', entrega: 'retirada', ts: NOITE }, fila6, NOITE, cfgP), { de: 20, ate: 30, base: NOITE, auto: false });
ok('mesa: nada', P.previsaoDoPedido({ id: 'm', entrega: 'local', mesa: 'mesa-1', ts: NOITE }, fila6, NOITE, cfgP), null);
ok('almoço: nada', P.previsaoDoPedido(novo, fila6, SP('2026-11-07T12:00:00'), cfgP), null);
ok('desligado: nada', P.previsaoDoPedido(novo, fila6, NOITE, { tempo_delivery: '40-60 min' }), null);

console.log('\n=== 8) linhas da mensagem de confirmado ===');
const pv = { de: 55, ate: 65, base: SP('2026-11-07T20:10:00'), auto: true };
ok('delivery com fila', P.linhasPrevisaoMsg({ entrega: 'delivery' }, pv, 6),
  '⏱️ Previsão de entrega: entre 21h05 e 21h15\n👨‍🍳 Na frente do seu: 6 pedidos na cozinha.');
ok('delivery com 1', P.linhasPrevisaoMsg({ entrega: 'delivery' }, pv, 1).split('\n')[1], '👨‍🍳 Na frente do seu: 1 pedido na cozinha.');
ok('delivery cozinha vazia', P.linhasPrevisaoMsg({ entrega: 'delivery' }, pv, 0).split('\n')[1], '👨‍🍳 Cozinha tranquila agora: seu pedido entra direto.');
ok('retirada: sem contar fila', P.linhasPrevisaoMsg({ entrega: 'retirada' }, pv, 6), '⏱️ Pronto para retirar: entre 21h05 e 21h15');
ok('sem previsão: nada', P.linhasPrevisaoMsg({ entrega: 'delivery' }, null, 6), '');
ok('no local: nada', P.linhasPrevisaoMsg({ entrega: 'local' }, pv, 6), '');

console.log(`\n${total - falhas}/${total} ok${falhas ? ` — ${falhas} FALHA(S)` : ''}`);
process.exit(falhas ? 1 : 0);
