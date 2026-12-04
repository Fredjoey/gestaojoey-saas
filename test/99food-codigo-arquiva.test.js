// 99Food: entrega PRÓPRIA concluída pelo CÓDIGO de entrega no painel sai do quadro como no "✓ Finalizar pedido".
// Bug visto em 04/12/2026 no clienteteste (Gestão #24 / 99 5764705111200825618): o painel avisava "✅ 99Food confirmou a
// entrega do pedido 24 — concluído", a 99 marcava Completed, mas o card ficava em "Entregues hoje" com o "✓ Finalizar
// pedido" — o serviço (joey-ifood) grava finalizado + entregueEm, que é exatamente o que mantém o card na coluna.
// Agora o painel arquiva (o mesmo _arquivarPedido do Finalizar) sem chamar 'entregue' (delivered) de novo; o orderFinish
// que chega depois só registra (o serviço não mexe em status nem em 'arquivado' — teste no joey-ifood).
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar, snapshot, esperar } = require('./sandbox');

const hoje = () => new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const agora = () => ({ toMillis: () => Date.now() });
const pedido99 = (extra) => ({
  id: '24', data: hoje(), hora: '19:00', ts: Date.now(), itens: [{ qty: 1, nome: 'X-Burger', preco: 30 }], subtotal: 30, taxaEntrega: 5, total: 35,
  cliente: { nome: 'Ana', tel: '', rua: 'Rua A', numero: '10', bairro: 'Centro' }, entrega: 'delivery', pagamento: 'dinheiro',
  origem: '99food', food99OrderId: '5764705111200825618', food99OrderIndex: 12, food99TipoEntrega: 2, food99AppShopId: 'gj-teste-sp',
  ...extra,
});

// Painel com o listener de pedidos e um fetch falso que registra as chamadas ao serviço.
function painel(resposta = () => ({ ok: true, concluido: true })) {
  const a = carregar('painel.html');
  a.rodar("slug = 'teste'");
  a.rodar('iniciarListenersFirestore()');
  const chamadas = [];
  a.ctx.fetch = async (url, opts) => {
    chamadas.push({ url: String(url), metodo: opts && opts.method, corpo: opts && opts.body });
    const r = resposta(String(url));
    return { ok: r.ok !== false && !r.status, status: r.status || 200, json: async () => r };
  };
  const lis = a.fs.listeners.find((l) => l.path === 'clientes/teste/pedidos');
  return { a, lis, chamadas };
}
// Colunas do Kanban renderizado: { 'col-novo': html, 'col-prod': …, 'col-pronto': …, 'col-entregue': … }.
function colunas(a) {
  const html = String(a.elementos.kanbanBoard.innerHTML || '');
  const out = {};
  html.split('<div class="kanban-col ').slice(1).forEach((pedaco) => { out[pedaco.slice(0, pedaco.indexOf('"'))] = pedaco; });
  return out;
}
const temCard = (col, id) => new RegExp(`openOrderModal\\('${id}'\\)|arquivarPedido\\('${id}'\\)`).test(col || '');
const escritasDoPedido = (a, id) => a.fs.escritas.filter((e) => e.path === `clientes/teste/pedidos/${id}`);
const notas = (a, id) => a.fs.escritas.filter((e) => e.path === `clientes/teste/notasFiscais/${id}`);

for (const de of ['entregue', 'pronto']) {
  test(`99: código de entrega aceito no painel (card em "${de}") arquiva como o Finalizar, sem chamar delivered; orderFinish depois não reabre nem duplica`, async () => {
    const { a, lis, chamadas } = painel();
    const antes = pedido99({ status: de, prontoEm: Date.now() - 120000, ...(de === 'entregue' ? { saiuParaEntregaEm: agora() } : {}) });
    lis.cb(snapshot([antes]));
    await esperar();
    const colAntes = de === 'entregue' ? 'col-entregue' : 'col-pronto';
    assert.ok(temCard(colunas(a)[colAntes], '24'), `antes: o card está em ${colAntes}`);

    a.rodar("_ifoodCod.valor['24'] = '0173'");
    await a.rodar("validarCodigo99('24')");
    await esperar();

    // só UMA chamada ao serviço: o código de entrega (o serviço chama o verifyDeliveryCode); nada de /entregue (delivered)
    assert.deepEqual(chamadas.map((c) => c.url.replace(/^https:\/\/[^/]+/, '')), ['/99food/pedidos/teste/24/codigo-entrega']);
    assert.deepEqual(JSON.parse(chamadas[0].corpo), { codigo: '0173' });
    // gravou o MESMO que o Finalizar (_arquivarPedido)
    const arq = escritasDoPedido(a, '24').filter((e) => e.op === 'update');
    assert.equal(arq.length, 1, 'uma escrita só no pedido');
    assert.equal(arq[0].data.status, 'finalizado');
    assert.equal(arq[0].data.arquivado, true);
    assert.deepEqual(arq[0].data.arquivadoEm, { _sentinela: 'serverTimestamp' });
    assert.ok(a.notificacoes.some((n) => /99Food confirmou a entrega do pedido 24 — concluído/.test(n.m)));
    // o card saiu do quadro já no re-render do clique (otimista, como o Finalizar)
    let cols = colunas(a);
    for (const c of ['col-novo', 'col-prod', 'col-pronto', 'col-entregue']) assert.ok(!temCard(cols[c], '24'), `depois do clique: fora de ${c}`);

    // snapshot com o que o serviço gravou (finalizado + entregueEm + food99CodigoEntregaValidado) + o arquivado do painel
    const validado = { ...antes, status: 'finalizado', entregueEm: agora(), food99CodigoEntregaValidado: { em: agora(), por: 'fred@joey.app.br', papel: null }, arquivado: true, arquivadoEm: agora() };
    lis.cb(snapshot([validado]));
    await esperar(); await esperar();
    cols = colunas(a);
    assert.ok(!temCard(cols['col-entregue'], '24'), 'não volta para "Entregues hoje"');
    assert.equal(notas(a, '24').filter((e) => e.op === 'set').length, 1, 'a nota pendente da entrega pelo código continua saindo (uma)');

    // o orderFinish da 99 chega depois (o serviço só registra food99UltimoEvento) — duas vezes, como num reenvio
    const escritasAntes = a.fs.escritas.length;
    for (let i = 0; i < 2; i++) {
      lis.cb(snapshot([{ ...validado, food99UltimoEvento: { tipo: 'orderFinish', em: agora() } }]));
      await esperar(); await esperar();
    }
    cols = colunas(a);
    for (const c of ['col-novo', 'col-prod', 'col-pronto', 'col-entregue']) assert.ok(!temCard(cols[c], '24'), `depois do orderFinish: fora de ${c}`);
    assert.equal(a.fs.escritas.length, escritasAntes, 'o orderFinish não faz o painel gravar nada (nem nota nova, nem pedido)');
    assert.equal(chamadas.length, 1, 'e não chama o serviço de novo');
  });
}

test('99: código de entrega RECUSADO não arquiva — o card fica, com o erro', async () => {
  const { a, lis, chamadas } = painel(() => ({ ok: false, status: 409, erro: 'código de entrega incorreto — confira com o cliente' }));
  lis.cb(snapshot([pedido99({ status: 'entregue', prontoEm: Date.now() - 120000, saiuParaEntregaEm: agora() })]));
  await esperar();
  a.rodar("_ifoodCod.valor['24'] = '1234'");
  await a.rodar("validarCodigo99('24')");
  await esperar();
  assert.equal(chamadas.length, 1);
  assert.equal(escritasDoPedido(a, '24').length, 0, 'nada gravado no pedido');
  assert.equal(a.rodar("pedidos.find(p => p.id === '24').arquivado"), undefined);
  assert.ok(temCard(colunas(a)['col-entregue'], '24'), 'continua em "Entregues hoje"');
  assert.match(a.rodar("_ifoodCod.erro['24']"), /código de entrega incorreto/);
});

test('99: validado pelo APP DO MOTOBOY (snapshot) segue em "Entregues hoje"; o Finalizar arquiva sem chamar delivered', async () => {
  const { a, lis, chamadas } = painel();
  const v = pedido99({ status: 'finalizado', prontoEm: Date.now() - 600000, saiuParaEntregaEm: agora(), entregueEm: agora(),
    entregadorId: 'm1', food99CodigoEntregaValidado: { em: agora(), por: 'entregador_m1', papel: 'entregador' } });
  lis.cb(snapshot([v]));
  await esperar(); await esperar();
  assert.ok(temCard(colunas(a)['col-entregue'], '24'), 'como toda entrega do motoboy: verde em "Entregues hoje"');
  a.rodar("arquivarPedido('24')");
  await esperar();
  assert.equal(chamadas.length, 0, 'o Finalizar de pedido já finalizado na 99 não chama o serviço (nada de delivered)');
  const arq = escritasDoPedido(a, '24').filter((e) => e.op === 'update');
  assert.equal(arq.length, 1);
  assert.equal(arq[0].data.arquivado, true);
  assert.ok(!temCard(colunas(a)['col-entregue'], '24'));
});

test('99 (controle): o Finalizar de entrega própria que SAIU sem código continua avisando a 99 (entregue) antes de arquivar', async () => {
  const { a, lis, chamadas } = painel();
  lis.cb(snapshot([pedido99({ status: 'entregue', prontoEm: Date.now() - 120000, saiuParaEntregaEm: agora() })]));
  await esperar();
  a.rodar("arquivarPedido('24')");
  await esperar(); await esperar();
  assert.deepEqual(chamadas.map((c) => c.url.replace(/^https:\/\/[^/]+/, '')), ['/99food/pedidos/teste/24/entregue']);
  assert.equal(escritasDoPedido(a, '24').filter((e) => e.op === 'update' && e.data.arquivado === true).length, 1);
});

test('iFood (controle, sem mudança): código de entrega aceito continua deixando o card em "Entregues hoje" pelo snapshot', async () => {
  const { a, lis, chamadas } = painel(() => ({ ok: true, concluido: true }));
  lis.cb(snapshot([{ ...pedido99({ status: 'entregue', saiuParaEntregaEm: agora() }), origem: 'ifood', ifoodOrderId: 'o-24', food99OrderId: undefined,
    food99TipoEntrega: undefined, pagamento: 'ifood', ifoodTipo: 'DELIVERY', ifoodEntregaPor: 'MERCHANT' }]));
  await esperar();
  a.rodar("_ifoodCod.valor['24'] = '9999'");
  await a.rodar("validarCodigoIfood('24')");
  await esperar();
  assert.deepEqual(chamadas.map((c) => c.url.replace(/^https:\/\/[^/]+/, '')), ['/pedidos/teste/24/codigo-entrega']);
  assert.equal(escritasDoPedido(a, '24').length, 0, 'o iFood não arquiva pelo painel (fora do escopo desta correção)');
});
