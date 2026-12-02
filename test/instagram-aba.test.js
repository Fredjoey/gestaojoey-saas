// TESTE — aba Instagram do painel (painel.html, <script id="instagram-auto-js">).
//   node test/instagram-aba.test.js  (também roda no npm test)    (hermético: roda o bloco num vm com DOM e Firestore falsos, sem navegador)
//
// O que importa travar: a aba só existe para o joey com a flag; texto que vem de fora (comentário do
// cliente, legenda, nome) entra escapado; aprovar grava status 'aprovado' JUNTO com aprovado:true (a regra
// do Firestore recusa o resto); "publicar de verdade" só liga depois da confirmação na tela; o horário
// vai e volta em horário de Brasília.
const fs = require('fs'), path = require('path'), vm = require('vm');

let falhas = 0, total = 0;
function ok(nome, cond, extra) {
  total++;
  if (!cond) falhas++;
  console.log(`  ${cond ? 'OK   ' : 'FALHA'} ${nome}${cond ? '' : '  ← ' + (extra === undefined ? '' : JSON.stringify(extra).slice(0, 300))}`);
}

const SRC = fs.readFileSync(path.join(__dirname, '../painel.html'), 'utf8');
const ini = SRC.indexOf('<script id="instagram-auto-js">');
const fim = SRC.indexOf('</script>', ini);
if (ini < 0) throw new Error('bloco instagram-auto-js não encontrado');
const BLOCO = SRC.slice(SRC.indexOf('>', ini) + 1, fim);
const escI = SRC.indexOf('function _esc(');
let d = 0, ESC = '';
for (let k = SRC.indexOf('{', escI); k < SRC.length; k++) { if (SRC[k] === '{') d++; else if (SRC[k] === '}') { d--; if (!d) { ESC = SRC.slice(escI, k + 1); break; } } }

function montar(slugAtual, features) {
  const els = {};
  const el = (id) => els[id] || (els[id] = { id, style: {}, innerHTML: '', textContent: '', value: '', checked: false, blur() {} });
  const escritas = [], listeners = {}, docs = {};
  const docRef = (p) => ({
    _p: p,
    onSnapshot(fn) { listeners[p] = fn; return () => {}; },
    update: async (dados) => { escritas.push(['update', p, dados]); },
    set: async (dados, o) => { escritas.push(['set', p, dados, o]); },
  });
  const colRef = (p) => ({ onSnapshot(fn) { listeners[p] = fn; return () => {}; }, orderBy() { return this; }, limit() { return this; } });
  const notas = [];
  const ctx = {
    console, Date, Number, JSON, Math, String, Object, Array, Set, Map, setTimeout, Intl,
    slug: slugAtual, _iaFeatures: features, location: { hash: '' },
    document: { getElementById: el, activeElement: null },
    db: { collection: colRef, doc: docRef,
      runTransaction: async (fn) => fn({ get: async (r) => ({ exists: !!docs[r._p], data: () => docs[r._p] }), update: (r, d) => { escritas.push(['tx.update', r._p, d]); } }) },
    firebase: {
      firestore: { Timestamp: { fromMillis: (ms) => ({ toMillis: () => ms, _ms: ms }) }, FieldValue: { serverTimestamp: () => '<ts>' } },
      auth: () => ({ currentUser: { email: 'fred@joey.app.br' } }),
      app: () => ({ functions: () => ({ httpsCallable: () => async () => ({ data: { ok: true } }) }) }),
    },
    notify: (m, t) => notas.push([t || 'success', m]),
    showPanel: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(ESC + '\n' + BLOCO.replace(/^let |^const /gm, 'var '), ctx);
  return { ctx, els, escritas, listeners, notas, el, docs };
}
const snapCol = (docs) => ({ docs: docs.map((x) => ({ id: x._id, data: () => { const { _id, ...r } = x; return r; } })), empty: !docs.length });
const snapDoc = (d) => ({ exists: !!d, data: () => d });
const T = (ms) => ({ toMillis: () => ms });

console.log('\n=== 1) Gate: só joey + config/features.instagramAuto ===');
{
  const a = montar('joey', { instagramAuto: true }); a.ctx._igAplicarGate();
  ok('joey com a flag → item do menu aparece e liga os listeners', a.els['nav-instagram'].style.display === '' && Object.keys(a.listeners).length === 6, Object.keys(a.listeners));
  const b = montar('joey', { instagramAuto: false }); b.ctx._igAplicarGate();
  ok('joey sem a flag → escondido, nenhum listener', b.els['nav-instagram'].style.display === 'none' && !Object.keys(b.listeners).length);
  const c = montar('clienteteste', { instagramAuto: true }); c.ctx._igAplicarGate();
  ok('outro tenant com a flag → escondido', c.els['nav-instagram'].style.display === 'none' && !Object.keys(c.listeners).length);
}

const agora = Date.now();
const POSTS = [
  { _id: 'p-aguarda', tipo: 'REELS', status: 'aguardando_ok', aprovado: false, legenda: 'Pizza <img src=x onerror=alert(1)>', agendarPara: T(agora + 3600e3), arquivos: [{ nome: 'v.mp4', contentType: 'video/mp4', url: 'https://x/v.mp4?a=1&b="2"' }] },
  { _id: 'p-pub', tipo: 'FEED', status: 'publicado', aprovado: true, legenda: 'ok', publicadoEm: T(agora), permalink: 'https://www.instagram.com/p/abc/', metricas: { alcance: 1234, curtidas: 56 }, arquivos: [{ nome: 'a.jpg', contentType: 'image/jpeg', url: 'https://x/a.jpg' }] },
  { _id: 'p-erro', tipo: 'REELS', status: 'erro', aprovado: true, erro: 'container ERROR <b>', agendarPara: T(agora - 60e3), arquivos: [] },
];
const INTER = [
  { _id: 'c_1', tipo: 'comentario', autorNome: 'ana"><script>x</script>', texto: '<script>alert(1)</script> que horas abre?', status: 'respondida', respondidaPor: 'auto', resposta: 'Quarta a domingo', categoria: 'horario', recebidoEm: T(agora) },
  { _id: 'm_2', tipo: 'dm', autorId: 'u2', texto: 'minha pizza veio fria', status: 'encaminhada', motivo: 'reclamação', categoria: 'reclamacao', recebidoEm: T(agora - 25 * 3600e3) },
];
function comDados(cfg) {
  const a = montar('joey', { instagramAuto: true }); a.ctx._igAplicarGate();
  a.listeners['clientes/joey/config/instagram'](snapDoc(cfg || { publicarDeVerdade: false, respostas: 'auto' }));
  a.listeners['clientes/joey/config/instagramEstado'](snapDoc({ publicador: { resultado: 'token_pendente' } }));
  a.listeners['clientes/joey/instagram_posts'](snapCol(POSTS));
  a.listeners['clientes/joey/instagram_interacoes'](snapCol(INTER));
  a.listeners['clientes/joey/instagram_metricas'](snapCol([]));
  return a;
}

console.log('\n=== 2) Fila: escape, botões por status, selo de modo teste ===');
{
  const a = comDados();
  const h = a.els.igRaiz.innerHTML;
  ok('legenda hostil escapada', h.includes('Pizza &lt;img src=x onerror=alert(1)&gt;') && !h.includes('<img src=x'));
  ok('url da mídia com aspas escapada', h.includes('b=&quot;2&quot;'));
  ok('erro escapado', h.includes('container ERROR &lt;b&gt;'));
  ok('selo de modo teste', h.includes('Modo teste'));
  ok('aviso de token pendente', h.includes('token do Instagram ainda não está configurado'));
  ok('aguardando tem Aprovar e Recusar', /p-aguarda[\s\S]*Aprovar[\s\S]*Recusar/.test(h));
  ok('publicado não aparece na fila', !h.includes('Abrir no Instagram'));
  ok('erro aprovado tem "Tentar de novo"', h.includes('Tentar de novo'));
  ok('contador da fila = 1 aguardando', a.els.navBadgeIg.textContent === 1 && a.els.navBadgeIg.style.display === '');
}

console.log('\n=== 3) Aprovar / recusar gravam o que a regra do Firestore aceita ===');
(async () => {
  {
    const a = comDados();
    await a.ctx._igAprovar('p-aguarda');
    const [tipo, p, dados] = a.escritas[0] || [];
    ok('aprovar = update no post', tipo === 'update' && p === 'clientes/joey/instagram_posts/p-aguarda', a.escritas);
    ok('status aprovado JUNTO com aprovado true', dados && dados.status === 'aprovado' && dados.aprovado === true, dados);
    ok('só campos que a regra permite', dados && Object.keys(dados).every((k) => ['legenda', 'agendarPara', 'agendarParaIso', 'aprovado', 'aprovadoEm', 'aprovadoPor', 'status', 'recusadoEm', 'recusadoPor', 'motivoRecusa', 'editadoEm', 'editadoPor', 'erro', 'nota'].includes(k)), dados && Object.keys(dados));
    ok('legenda e horário vão juntos (Timestamp)', dados && dados.legenda.startsWith('Pizza') && dados.agendarPara && dados.agendarPara._ms > agora && /-03:00$/.test(dados.agendarParaIso), dados);
    await a.ctx._igRecusar('p-aguarda');
    const r = a.escritas[1][2];
    ok('recusar = status recusado + aprovado false', r.status === 'recusado' && r.aprovado === false, r);
  }
  {
    const a = comDados();
    a.ctx._igRasc['p-aguarda'] = { legenda: 'x'.repeat(2201) };
    await a.ctx._igAprovar('p-aguarda');
    ok('legenda acima de 2200 não grava', !a.escritas.length && a.notas.some(([t]) => t === 'error'));
  }

  console.log('\n=== 4) Publicar de verdade só depois de confirmar ===');
  {
    const a = comDados();
    const chk = { checked: true, blur() {} };
    a.ctx._igReal(chk);
    ok('marcar o interruptor não grava nada', !a.escritas.length && chk.checked === false);
    ok('aparece a confirmação na tela', a.els.igRaiz.innerHTML.includes('Sim, publicar de verdade'));
    a.ctx._igRealConfirmar(false);
    ok('cancelar não grava', !a.escritas.length);
    a.ctx._igReal({ checked: true, blur() {} });
    a.ctx._igRealConfirmar(true);
    await new Promise((r) => setTimeout(r, 0));
    const w = a.escritas[0] || [];
    ok('confirmar grava publicarDeVerdade:true com merge', w[0] === 'set' && w[1] === 'clientes/joey/config/instagram' && w[2].publicarDeVerdade === true && w[3] && w[3].merge === true, w);
    a.ctx._igReal({ checked: false, blur() {} });
    await new Promise((r) => setTimeout(r, 0));
    ok('desligar volta ao teste na hora', a.escritas[1] && a.escritas[1][2].publicarDeVerdade === false);
  }

  console.log('\n=== 5) Interações e publicados ===');
  {
    const a = comDados();
    a.ctx._igIrAba('interacoes');
    const h = a.els.igRaiz.innerHTML;
    ok('comentário hostil escapado', h.includes('&lt;script&gt;alert(1)&lt;/script&gt; que horas abre?') && !h.includes('<script>'));
    ok('nome hostil escapado', h.includes('@ana&quot;&gt;&lt;script&gt;'));
    ok('respondida automática mostra a resposta', h.includes('Respondida automática') && h.includes('Quarta a domingo'));
    ok('direct com mais de 24 h não oferece responder', h.includes('janela de 24 h do direct fechou'));
    a.ctx._igIrAba('publicados');
    const p = a.els.igRaiz.innerHTML;
    ok('publicado com link e métricas', p.includes('https://www.instagram.com/p/abc/') && p.includes('1.234') && p.includes('alcance'));
  }

  console.log('\n=== 6) Horário de Brasília ida e volta ===');
  {
    const a = montar('joey', {});
    const ms = Date.parse('2026-12-02T17:30:00-03:00');
    ok('ms → campo datetime-local', a.ctx._igParaLocal(ms) === '2026-12-02T17:30', a.ctx._igParaLocal(ms));
    ok('campo → ms', a.ctx._igDeLocal('2026-12-02T17:30') === ms);
    ok('campo vazio → null', a.ctx._igDeLocal('') === null);
  }

  console.log('\n=== 7) Semana em colunas (pauta no piloto automático) + aprovar dia ===');
  {
    const a = comDados();
    ok('sem pauta → abre na Fila, como antes', /ig-aba on" data-aba="fila"/.test(a.els.igRaiz.innerHTML));
    const DIA = 86400e3;
    const em = (k, h, m = 0) => { const d = new Date(Date.now() - 3 * 3600e3 + k * DIA); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h + 3, m); };
    const posts = [
      { _id: 'q-reels', codigo: 'A1B2', tipo: 'REELS', status: 'aguardando_ok', aprovado: false, versao: 1, legenda: 'Bacon <b>Duplo</b>', agendarPara: T(em(1, 17, 30)), arquivos: [{ nome: 'v1.mp4', contentType: 'video/mp4', url: 'https://x/v1.mp4' }] },
      { _id: 'q-story', codigo: 'C3D4', tipo: 'STORIES', status: 'aguardando_ok', aprovado: false, versao: 2, agendarPara: T(em(1, 18, 30)), arquivos: [{ nome: 'v1.jpg', contentType: 'image/jpeg', url: 'https://x/v1.jpg' }] },
      { _id: 'q-ok', codigo: 'E5F6', tipo: 'STORIES', status: 'aprovado', aprovado: true, versao: 1, legenda: '', agendarPara: T(em(1, 20)), arquivos: [] },
      { _id: 's-reels', codigo: 'G7H8', tipo: 'REELS', status: 'aguardando_ok', aprovado: false, versao: 1, legenda: 'sexta', agendarPara: T(em(2, 17, 30)), arquivos: [] },
    ];
    a.listeners['clientes/joey/instagram_posts'](snapCol(posts));
    a.listeners['clientes/joey/instagram_pauta/atual'](snapDoc({ itens: [
      { n: 5, id: 'i5', quandoMs: em(1, 17, 30), rotuloDia: 'Quinta do <Duplo>', tipo: 'REELS', oque: 'Bacon Duplo', postId: 'q-reels', codigo: 'A1B2', situacao: 'pedido_ao_editor' },
      { n: 6, id: 'i6', quandoMs: em(1, 18, 30), rotuloDia: 'Quinta do <Duplo>', tipo: 'STORIES', oque: 'tô aberto', postId: 'q-story', codigo: 'C3D4' },
      { n: 7, id: 'i7', quandoMs: em(1, 20), tipo: 'STORIES', oque: 'Crispy Duplo', postId: 'q-ok', codigo: 'E5F6' },
      { n: 9, id: 'i9', quandoMs: em(1, 21), tipo: 'STORIES', oque: 'bastidor', situacao: 'falta_gravar', piloto: { estado: 'falta_gravar', pedido: 'até qua 16h: 10 s <da> broiler' } },
      { n: 8, id: 'i8', quandoMs: em(2, 17, 30), tipo: 'REELS', oque: 'Fritas', postId: 's-reels', codigo: 'G7H8' },
    ] }));
    const h = a.els.igRaiz.innerHTML;
    ok('com pauta → abre na Semana', /ig-aba on" data-aba="semana"/.test(h));
    ok('7 colunas, hoje marcado', (h.match(/class="ig-dia( hoje)?"/g) || []).length === 7 && h.includes('class="ig-dia hoje"'));
    ok('tema do dia escapado', h.includes('Quinta do &lt;Duplo&gt;') && !h.includes('Quinta do <Duplo>'));
    ok('status: esperando OK (com código), aprovado, falta gravar com o pedido', h.includes('👀 pronto · esperando OK · A1B2') && h.includes('✅ aprovado') && h.includes('🎬 falta gravar') && h.includes('até qua 16h: 10 s &lt;da&gt; broiler'));
    ok('miniatura do vídeo e da foto', h.includes('<video class="ig-mini" src="https://x/v1.mp4"') && h.includes('<img class="ig-mini" src="https://x/v1.jpg"'));
    ok('botão "Aprovar dia (2)" na quinta e "(1)" na sexta', h.includes('✓ Aprovar dia (2)') && h.includes('✓ Aprovar dia (1)'));
    const ymdQui = new Date(em(1, 12) - 3 * 3600e3).toISOString().slice(0, 10);
    a.ctx._igSemPedir(ymdQui);
    ok('pede confirmação na tela (sem confirm())', a.els.igRaiz.innerHTML.includes('Aprovar os 2 posts de') && a.els.igRaiz.innerHTML.includes('Sim, aprovar'));
    // o story foi refeito (versão 3) depois que a tela abriu → não aprova; o reels sim
    a.docs['clientes/joey/instagram_posts/q-reels'] = { ...posts[0] };
    a.docs['clientes/joey/instagram_posts/q-story'] = { ...posts[1], versao: 3 };
    return a.ctx._igAprovarDia(ymdQui).then(() => {
      const tx = a.escritas.filter((e) => e[0] === 'tx.update');
      ok('aprova só os da quinta mostrados, na versão mostrada (o refeito fica)', tx.length === 1 && tx[0][1] === 'clientes/joey/instagram_posts/q-reels', tx);
      ok('…status aprovado JUNTO com aprovado:true (a regra exige)', tx[0] && tx[0][2].status === 'aprovado' && tx[0][2].aprovado === true && tx[0][2].aprovadoPor === 'fred@joey.app.br');
      ok('…a sexta não foi tocada', !a.escritas.some((e) => String(e[1]).endsWith('/s-reels')));
      ok('…avisa o que mudou', a.notas.some(([t, m]) => /1 post aprovado/.test(m) && /1 mudou depois/.test(m)), a.notas);
      // story sem legenda: a regra exige legenda string → vai '' junto
      a.docs['clientes/joey/instagram_posts/s-reels'] = { status: 'aguardando_ok', versao: 1 };
      const ymdSex = new Date(em(2, 12) - 3 * 3600e3).toISOString().slice(0, 10);
      return a.ctx._igAprovarDia(ymdSex).then(() => {
        const t2 = a.escritas.filter((e) => e[0] === 'tx.update' && e[1].endsWith('/s-reels'));
        ok('post sem legenda → aprova com legenda "" (a regra do Firestore exige string)', t2.length === 1 && t2[0][2].legenda === '');
        console.log(`\n${total - falhas}/${total} passaram`);
        process.exit(falhas ? 1 : 0);
      });
    });
  }
  console.log(`\n${total - falhas}/${total} passaram`);
  process.exit(falhas ? 1 : 0);
})();
