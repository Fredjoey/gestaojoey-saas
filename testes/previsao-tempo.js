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
  if (SRC.indexOf('const RITMO_NOITE = {') >= 0) vm.runInContext(constante(SRC, 'RITMO_NOITE'), ctx);
  if (SRC.indexOf('const AVISO_ATRASO = {') >= 0) vm.runInContext(constante(SRC, 'AVISO_ATRASO'), ctx);
  nomes.forEach(n => vm.runInContext(funcao(SRC, n), ctx));
  return ctx;
}

const SP = (iso) => Date.parse(iso + '-03:00');
const NOITE = SP('2026-11-07T21:00:00');

const P = montar('painel.html', ['_hhmmParaMin', 'tempoAutoCfg', '_minDoDiaSP', '_hhmmDeMs', '_passosFila', '_msDe', 'ritmoDaNoite', 'previsaoDelivery',
  'tempoDeliveryAgora', 'filaCozinha', 'previsaoDoPedido', 'linhasPrevisaoMsg', 'situacaoDoPedido', 'fimDaPromessa', 'decidirAvisoAtraso', 'mensagemAvisoAtraso']);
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

console.log('\n=== 2) a conta (faixa termina na conta + 5 min de margem) ===');
const pd = (fila, iso, km, fator) => { const r = P.previsaoDelivery(fila, P._minDoDiaSP(SP(iso)), cfgPadrao, km, fator); return [r.total, r.de, r.ate]; };
ok('cozinha vazia, 21h, sem distância', pd(0, '2026-11-07T21:00:00'), [37, 30, 40]);
ok('6 na cozinha, 21h', pd(6, '2026-11-07T21:00:00'), [62, 55, 65]);
ok('10 na cozinha (joelho)', pd(10, '2026-11-07T21:00:00'), [79, 70, 80]);
ok('11 na cozinha: passo pela metade', pd(11, '2026-11-07T21:00:00'), [81, 75, 85]);
ok('Sergio 07/11: 18 na fila, 470 m (saiu em 84)', pd(18, '2026-11-07T21:25:00', 0.47), [93, 85, 95]);
ok('Ana Beatriz 07/11: 15 na fila, 750 m (saiu em 90)', pd(15, '2026-11-07T20:55:00', 0.75), [87, 80, 90]);
ok('18h40, cozinha vazia: espera até 19h', pd(0, '2026-11-07T18:40:00'), [57, 50, 60]);
ok('cliente a 3 km soma 7 min', pd(0, '2026-11-07T21:00:00', 3), [39, 30, 40]);
ok('fila negativa vira 0', pd(-3, '2026-11-07T21:00:00'), [37, 30, 40]);
ok('acima do teto de 90', P.previsaoDelivery(20, 1260, cfgPadrao).acimaDoTeto, true);
ok('abaixo do teto', P.previsaoDelivery(6, 1260, cfgPadrao).acimaDoTeto, false);
ok('Dani 08/11: 7 na fila, 1,59 km, noite 25% mais rápida (chegou em 39)', pd(7, '2026-11-08T20:00:00', 1.59, 0.75), [51, 45, 55]);
ok('ritmo só baixa: fator 1,3 é tratado como 1', pd(6, '2026-11-07T21:00:00', null, 1.3), [62, 55, 65]);
ok('fator inválido é tratado como 1', pd(6, '2026-11-07T21:00:00', null, 'x'), [62, 55, 65]);
ok('espera até 19h não é acelerada pelo ritmo', pd(0, '2026-11-07T18:40:00', null, 0.6), [46, 40, 50]);

console.log('\n=== 2b) ritmo da noite ===');
const ag = SP('2026-11-08T20:30:00');
// sai(min depois de entrar) com fila 2 na hora: conta base = 27 + 8,4 = 35,4
const saiuEm = (id, entrouMin, saiuDepois) => ({ id, entrega: 'delivery', status: 'entregue',
  ts: ag - entrouMin * 60000, prontoEm: ag - (entrouMin - saiuDepois) * 60000, saiuParaEntregaEm: { toMillis: () => ag - (entrouMin - saiuDepois) * 60000 } });
const doisNaFrente = (antesMin) => [1, 2].map(i => ({ id: 'f' + antesMin + i, entrega: 'retirada', status: 'pronto', ts: ag - (antesMin + i) * 60000, prontoEm: ag + 3600000 }));
const rapida = [saiuEm('a', 70, 30), saiuEm('b', 60, 30), saiuEm('c', 50, 30), saiuEm('d', 40, 30)];
const listaRapida = rapida.concat(doisNaFrente(70), doisNaFrente(60), doisNaFrente(50), doisNaFrente(40));
const r1 = P.ritmoDaNoite(listaRapida, ag, cfgPadrao);
ok('sem nada saindo: fator 1', P.ritmoDaNoite([], ag, cfgPadrao), { fator: 1, amostras: 0 });
ok('4 saíram em ~30 com fila na frente: noite rápida', [r1.amostras, r1.fator < 0.95], [4, true]);
const r2 = P.ritmoDaNoite(rapida.slice(0, 2).concat(doisNaFrente(70), doisNaFrente(60)), ag, cfgPadrao);
ok('só 2 amostras: ajuste pela metade (fator maior)', r2.fator > r1.fator && r2.fator < 1, true);
ok('saída há mais de 1 h não conta', P.ritmoDaNoite([saiuEm('v', 150, 30)], ag, cfgPadrao).amostras, 0);
ok('retirada não vira amostra', P.ritmoDaNoite([Object.assign(saiuEm('r', 50, 20), { entrega: 'retirada' })], ag, cfgPadrao).amostras, 0);
ok('mesa não vira amostra', P.ritmoDaNoite([Object.assign(saiuEm('m', 50, 20), { mesa: 'mesa-1' })], ag, cfgPadrao).amostras, 0);
ok('cancelado não vira amostra', P.ritmoDaNoite([Object.assign(saiuEm('x', 50, 20), { status: 'cancelado' })], ag, cfgPadrao).amostras, 0);
const lenta = [saiuEm('l1', 100, 95), saiuEm('l2', 98, 95), saiuEm('l3', 97, 95), saiuEm('l4', 96, 95)];
ok('noite lentíssima: fator limitado a 1,4', P.ritmoDaNoite(lenta, ag, cfgPadrao).fator, 1.4);
const voando = [saiuEm('v1', 40, 2), saiuEm('v2', 39, 2), saiuEm('v3', 38, 2), saiuEm('v4', 37, 2)];
ok('saídas absurdas de rápidas: piso 0,55', P.ritmoDaNoite(voando, ag, cfgPadrao).fator, 0.55);
ok('Timestamp do Firestore e número dão o mesmo', P._msDe({ toMillis: () => 5 }) === P._msDe(5), true);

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
// 800 m = 2 min de trajeto (menos que os 5 genéricos): 27 + 6×4,2 + 2 + 5 de margem = 59 → 50-60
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

console.log('\n=== 9) situação de um pedido agora (o que o robô vai saber) ===');
{
  const t0 = SP('2026-11-08T20:00:00');
  const meu = { id: 'm', entrega: 'delivery', status: 'producao', ts: t0, geoDistLojaKm: 0.8, cliente: { nome: 'Maria Silva', tel: '21999990000' } };
  const s0 = P.situacaoDoPedido(meu, [meu], t0, cfgPadrao, 1);
  ok('entrou agora, cozinha vazia: sai em 27 + 2 de trajeto', [s0.naFrente, (s0.chegaEm - t0) / 60000], [0, 29]);
  const frente = [1, 2, 3].map(i => ({ id: 'a' + i, entrega: 'delivery', status: 'producao', ts: t0 - i * 60000 }));
  const s3 = P.situacaoDoPedido(meu, frente.concat([meu]), t0, cfgPadrao, 1);
  ok('3 na frente: 27 + 12,6 + 2', [s3.naFrente, Math.round((s3.chegaEm - t0) / 60000)], [3, 42]);
  const atras = P.situacaoDoPedido(meu, frente.concat([meu]), t0 + 50 * 60000, cfgPadrao, 1);
  ok('passou da hora e segue na cozinha: agora + 4,2×3 + 5 + trajeto', Math.round((atras.chegaEm - (t0 + 50 * 60000)) / 60000), 20);
  const pronto = Object.assign({}, meu, { status: 'pronto', prontoEm: t0 + 40 * 60000 });
  ok('pronto esperando motoboy: agora + 3 + trajeto', Math.round((P.situacaoDoPedido(pronto, [pronto], t0 + 45 * 60000, cfgPadrao, 1).chegaEm - (t0 + 45 * 60000)) / 60000), 5);
  ok('já saiu: fora', P.situacaoDoPedido(Object.assign({}, meu, { status: 'entregue', saiuParaEntregaEm: t0 + 30 * 60000 }), [], t0 + 40 * 60000, cfgPadrao, 1), null);
  ok('retirada: fora', P.situacaoDoPedido(Object.assign({}, meu, { entrega: 'retirada' }), [], t0, cfgPadrao, 1), null);
  ok('cancelado: fora', P.situacaoDoPedido(Object.assign({}, meu, { status: 'cancelado' }), [], t0, cfgPadrao, 1), null);
  ok('mesa: fora', P.situacaoDoPedido(Object.assign({}, meu, { mesa: 'mesa-2' }), [], t0, cfgPadrao, 1), null);

  console.log('\n=== 10) aviso de atraso ===');
  const comPromessa = Object.assign({}, meu, { previsao: { de: 30, ate: 40, base: t0, auto: true } });
  ok('fim da promessa', (P.fimDaPromessa(comPromessa) - t0) / 60000, 40);
  ok('depois do aviso vale o horário novo', P.fimDaPromessa(Object.assign({}, comPromessa, { avisoAtraso: { ate: t0 + 55 * 60000 } })) - t0, 55 * 60000);
  const sit = (chegaMin, extra) => Object.assign({ naFrente: 2, pronto: false, chegaEm: t0 + chegaMin * 60000 }, extra || {});
  ok('chega 4 min depois: dentro da tolerância, sem aviso', P.decidirAvisoAtraso(comPromessa, sit(44), t0 + 30 * 60000), null);
  const av = P.decidirAvisoAtraso(comPromessa, sit(47), t0 + 30 * 60000);
  ok('chega 7 min depois: avisa, novo horário = 47 + 5 → 55', [(av.ate - t0) / 60000, av.atrasoMin], [55, 15]);
  ok('já avisado: não avisa de novo', P.decidirAvisoAtraso(Object.assign({}, comPromessa, { avisoAtraso: { ate: t0 } }), sit(70), t0), null);
  ok('pedido ainda não confirmado: não avisa', P.decidirAvisoAtraso(Object.assign({}, comPromessa, { status: 'novo' }), sit(70), t0), null);
  ok('sem promessa gravada: não avisa', P.decidirAvisoAtraso(meu, sit(70), t0), null);
  ok('sem situação (já saiu): não avisa', P.decidirAvisoAtraso(comPromessa, null, t0), null);
  const msgC = P.mensagemAvisoAtraso({ id: '36843', cliente: { nome: 'Caio Souza' } }, { ate: SP('2026-11-08T21:40:00'), pronto: false });
  ok('mensagem: cozinha cheia', msgC, '⏰ Oi, Caio! A cozinha encheu e seu pedido *36843* vai atrasar um pouquinho.\nNova previsão de entrega: até 21h40.\nDesculpa pela espera! 🙏');
  const msgP = P.mensagemAvisoAtraso({ id: '1', cliente: {} }, { ate: SP('2026-11-08T21:40:00'), pronto: true });
  ok('mensagem: pronto esperando entregador, sem nome', msgP.split('\n')[0], '⏰ Oi! Seu pedido *1* já está pronto e vai sair com o próximo entregador.');
}

console.log('\n=== pico / enxurrada (Fred, 13/11/2026: atrasos de 11 e 12/11 entre 20h20 e 20h45) ===');
{
  const PSRC = fonte('painel.html');
  const E = { console }; vm.createContext(E);
  vm.runInContext(constante(PSRC, 'ENXURRADA'), E);
  ['enxurrada', 'ajustePico'].forEach(n => vm.runInContext(funcao(PSRC, n), E));
  const T0 = Date.parse('2026-11-12T20:30:00-03:00'), m = 60000;
  const ped = (minAtras, o) => Object.assign({ entrega: 'delivery', status: 'producao', ts: T0 - minAtras * m }, o || {});
  ok('3 pedidos em 15 min: não é enxurrada', E.enxurrada([ped(2), ped(5), ped(14)], T0), { n: 3, ativa: false });
  ok('4 pedidos em 15 min: enxurrada', E.enxurrada([ped(1), ped(2), ped(5), ped(14)], T0), { n: 4, ativa: true });
  ok('pedido de 16 min atrás não conta', E.enxurrada([ped(1), ped(2), ped(5), ped(16)], T0).n, 3);
  ok('mesa, cancelado e agendado não contam', E.enxurrada([ped(1), ped(2), ped(3, { mesa: 'mesa-2' }), ped(4, { status: 'cancelado' }), ped(5, { agendado: true }), ped(6, { origem: 'salao' })], T0).n, 2);
  ok('retirada conta', E.enxurrada([ped(1, { entrega: 'retirada' })], T0).n, 1);
  ok('cozinha vazia: ritmo rápido continua baixando', E.ajustePico(2, 0.6, { ativa: false }), { fator: 0.6, extra: 0 });
  ok('4 na cozinha: ritmo não baixa', E.ajustePico(4, 0.6, { ativa: false }), { fator: 1, extra: 0 });
  ok('enxurrada com cozinha vazia: trava o ritmo e +5', E.ajustePico(1, 0.7, { ativa: true }), { fator: 1, extra: 5 });
  ok('noite lenta (fator > 1) segue como está', E.ajustePico(5, 1.2, { ativa: false }), { fator: 1.2, extra: 0 });
  ok('fator inválido vira 1', E.ajustePico(0, NaN, null), { fator: 1, extra: 0 });
  // conta completa no pico de 12/11: 6 na cozinha, ritmo do começo da noite 0,6, enxurrada
  const P2 = montar('painel.html', ['_hhmmParaMin', '_passosFila', 'previsaoDelivery'], {});
  vm.runInContext(constante(PSRC, 'TEMPO_AUTO_PADRAO') + constante(PSRC, 'RITMO_NOITE'), P2);
  const antes = vm.runInContext('previsaoDelivery(6, 20*60+30, TEMPO_AUTO_PADRAO, null, 0.6)', P2);
  const depois = vm.runInContext('previsaoDelivery(6, 20*60+30, TEMPO_AUTO_PADRAO, null, 1)', P2);
  ok('pico antes: faixa curta demais', [antes.de, antes.ate], [35, 45]);
  ok('pico depois (sem o +5): ritmo travado', [depois.de, depois.ate], [55, 65]);
}

console.log(`\n${total - falhas}/${total} ok${falhas ? ` — ${falhas} FALHA(S)` : ''}`);
process.exit(falhas ? 1 : 0);
