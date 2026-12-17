// node test/loja-cliente-abre.test.js — a loja do cliente não pode depender de terceiro para abrir, nem mostrar a Joey,
// nem dizer "Aberto agora" e "Loja fechada" ao mesmo tempo (Cantinho do Zé, 17/12/2026).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'cardapio.html'), 'utf8').replace(/\r\n/g, '\n');
let n = 0; const ok = (nome, f) => { f(); n++; console.log('OK', nome); };
const cabeca = html.slice(0, html.indexOf('</head>'));
ok('nenhum script de terceiro na cabeça', () => assert(!/<script[^>]+src=/.test(cabeca)));
ok('fontes não seguram a tela', () => { assert(!/@import/.test(cabeca)); for (const l of cabeca.match(/<link[^>]+stylesheet[^>]*>/g)) assert(/media="print"/.test(l), l); });
ok('YouTube só por código, com playlist', () => assert(!/<script[^>]+youtube/.test(html)));
const corpo = html.slice(html.indexOf('<body>'), html.indexOf('// =================== FIREBASE'));
ok('estado inicial neutro', () => { assert(!/Aberto agora|Loja fechada|>Joey</.test(corpo)); assert(/Carregando o cardápio/.test(corpo)); });
const fn = (nome) => { const i = html.indexOf('function ' + nome + '('); let d = 0; for (let k = html.indexOf('{', i); ; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1); } };
const linha = (ini) => { const i = html.indexOf(ini); return html.slice(i, html.indexOf('\n', i)); };
const fmt = html.slice(html.indexOf('const _fmtH = '), html.indexOf('};', html.indexOf('const _fmtH = ')) + 2);
function tela(iso, cfg) {
  const els = {}; const el = (id) => (els[id] = els[id] || { style: {}, textContent: '', innerHTML: '' });
  const RealDate = Date; class D extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } }
  const ctx = { Date: D, document: { getElementById: el }, CONFIG: { aberto: true, pedidoMinimo: 0, ...cfg } }; vm.createContext(ctx);
  vm.runInContext([fn('_agoraBRT'), fn('_turnosDoDia'), linha('const _hhmm = '), fn('_dentroDoTurno'), fn('estaAberto'), fmt, fn('horarioHoje'), fn('proximoAbertura'), fn('atualizarStatusLoja'), 'atualizarStatusLoja()'].join('\n'), ctx);
  return { selo: els.heroBadge.textContent || els.heroBadge.innerHTML.replace(/<[^>]+>/g, '').trim(), faixa: els.bannerFechado.style.display };
}
const t = [{ abre: '11:00', fecha: '18:00' }]; const dia = { ativo: true, abre: '11:00', fecha: '18:00', turnos: t };
const ZE = { horarios: { 0: { ativo: false, turnos: [] }, 1: dia, 2: dia, 3: dia, 4: dia, 5: dia, 6: dia } };
ok('quinta 19h: fechado, abre amanhã às 11h', () => assert.deepEqual(tela('2026-12-17T19:00:00-03:00', ZE), { selo: '⛔ Fechado agora · abre amanhã às 11h', faixa: 'flex' }));
ok('quinta 9h: abre hoje', () => assert.equal(tela('2026-12-17T09:00:00-03:00', ZE).selo, '⛔ Fechado agora · abre hoje às 11h'));
ok('sábado 20h: pula o domingo', () => assert.equal(tela('2026-12-19T20:00:00-03:00', ZE).selo, '⛔ Fechado agora · abre Seg às 11h'));
ok('sexta 12h: aberto, sem faixa', () => { const r = tela('2026-12-18T12:00:00-03:00', ZE); assert(/^Aberto agora/.test(r.selo)); assert.equal(r.faixa, 'none'); });
ok('18h em ponto já é fechado', () => assert(/^⛔/.test(tela('2026-12-17T18:00:00-03:00', ZE).selo)));
for (const m of html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(m[1]);
ok('scripts sem erro de sintaxe', () => {});
console.log(`${n} verificações`);
