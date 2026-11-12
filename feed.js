/* ─────────────────────────────────────────────────────────────────────────────
   Cardápio em formato FEED (/novo) — camada por cima do cardapio.html.
   Carregado só pelo novo.html (gerado por scripts/gerar-novo.js a partir do cardapio.html).

   O que é do feed: a vitrine (um prato por tela), a abertura, "Ver tudo" com busca,
   o "Combina com" depois de adicionar, e dois extras no carrinho (lixeira e "Faltou a bebida?").
   O que continua sendo do cardápio, sem mudança: dados do Firebase, modal do produto
   (adicionais, grupos obrigatórios, observação), carrinho, checkout, PIX, gravação do pedido,
   "Meus pedidos" e perfil da loja. O feed só CHAMA essas funções.
   ───────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var IC = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5l6 6-6 6"/><path d="M20 11H11a7 7 0 0 0-7 7v1"/></svg>',
    bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14l6-6 6 6"/></svg>',
    lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>',
    grade: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9.5h8M8 12.5h5" stroke-linecap="round"/></svg>',
    lixo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>'
  };
  // "Pergunte ao Joey" e o "Combina com" que aprende: por enquanto só com ?ia=1 (teste do Fred, 12/11/2026).
  // ?ia=1 liga nesta visita (fica na sessão do navegador); ?ia=0 desliga.
  var IA = (function () {
    try {
      var q = new URLSearchParams(location.search).get('ia');
      if (q === '1') sessionStorage.setItem('fd_ia', '1');
      if (q === '0') sessionStorage.removeItem('fd_ia');
      return sessionStorage.getItem('fd_ia') === '1';
    } catch (e) { return false; }
  })();
  var API = slug === 'joey' ? 'https://joeyapi-production.up.railway.app' : 'https://joeyapi-' + slug + '-production.up.railway.app';
  var SUG = null;   // { combinacoes:{porItem}, minhas:{porItem, frequentes} } — vem do joeyapi (/cardapio-sugestoes)
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var brl = function (v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); };

  // Nomes curtos nas pílulas (o nome da categoria no sistema continua o mesmo)
  var CAT_CURTA = { 'Acompanhamento': 'Porções', 'Bebida não-alcoólica': 'Bebidas', 'Bebida Alcoólica': 'Cervejas e drinks' };
  var catNome = function (c) { return CAT_CURTA[c] || c; };
  var ehPorcao = function (c) { return /acompanh|porç|porc/i.test(c || ''); };
  var ehBebida = function (c) { return /bebida|drink|suco|refri/i.test(c || ''); };
  var ehLanche = function (c) { return /burger|hamb|lanche|sandu/i.test(c || ''); };
  var ehPrincipal = function (c) { return !ehPorcao(c) && !ehBebida(c) && !/sobremesa|doce/i.test(c || ''); };

  function produto(id) { return CARDAPIO.find(function (p) { return String(p.id) === String(id); }); }
  function temOpcoes(p) { return (p.adicionais && p.adicionais.length) || (p.adicionaisGrupos && p.adicionaisGrupos.length); }
  function precisaEscolher(p) { return (p.adicionaisGrupos || []).some(function (g) { return Number(g.min || 0) > 0 || g.obrigatorio === true; }); }

  // Categorias que aparecem como UMA tela em lista (lata de refrigerante não precisa de tela cheia)
  var emLista = function (c) { return ehBebida(c); };
  // Ordem do feed: lanches primeiro (é o que mais sai); o resto na ordem do gestor (config/catOrdem)
  function categoriasDoFeed() {
    return CATEGORIAS.filter(ehLanche).concat(CATEGORIAS.filter(function (c) { return !ehLanche(c); }));
  }
  // Dentro de cada categoria, a ordem de produtos do gestor (config/prodOrdem)
  function produtosEmOrdem() {
    var out = [];
    categoriasDoFeed().forEach(function (cat) {
      var prods = CARDAPIO.filter(function (p) { return p.categoria === cat; });
      var ord = _prodOrdem[cat];
      if (ord && ord.length) prods.sort(function (a, b) {
        var ia = ord.indexOf(String(a.id)), ib = ord.indexOf(String(b.id));
        if (ia === -1 && ib === -1) return 0; if (ia === -1) return 1; if (ib === -1) return -1; return ia - ib;
      });
      out = out.concat(prods);
    });
    return out;
  }

  // ── Monta a estrutura fixa ──
  var raiz = document.createElement('div');
  raiz.id = 'fd';
  raiz.className = 'fd-naAbertura';
  raiz.innerHTML =
    '<div class="fd-top"><div class="fd-brand"><div class="fd-logo" id="fdLogo">JOEY</div>' +
    '<button class="fd-tbtn" type="button" id="fdTudo">' + IC.grade + 'Ver tudo</button></div>' +
    '<nav class="fd-pills" id="fdPills" aria-label="Categorias"></nav></div>' +
    '<main class="fd-feed fd-nudge" id="fdFeed"></main>' +
    '<div class="fd-toast" id="fdToast"></div>' +
    '<div class="fd-veil" id="fdVeil" hidden></div>' +
    '<section class="fd-sheet" id="fdSheet" hidden></section>' +
    '<section class="fd-grade" id="fdGrade" hidden></section>';
  document.body.appendChild(raiz);
  var feed = document.getElementById('fdFeed'), pills = document.getElementById('fdPills');
  var sheet = document.getElementById('fdSheet'), veil = document.getElementById('fdVeil'), grade = document.getElementById('fdGrade');

  // controles de música do cardápio vão para o topo do feed (senão ficam por cima dos botões do prato)
  var musica = document.getElementById('musicBar');
  if (musica) document.querySelector('#fd .fd-brand').insertBefore(musica, document.getElementById('fdTudo'));

  var tt;
  function avisar(txt) { var t = document.getElementById('fdToast'); t.textContent = txt; t.classList.add('fd-show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('fd-show'); }, 1500); }

  // ── Abertura ──
  function htmlStatus() {
    var aberto = estaAberto(), m = (typeof _modosAtivos === 'function') ? _modosAtivos() : { delivery: true, retirada: true, local: true };
    var t = tempoDeliveryAgora(CONFIG, Date.now());
    var s = aberto ? '<span class="fd-st fd-aberto">Aberto agora</span>' : '<span class="fd-st fd-fechado">⛔ ' + esc(proximoAbertura()) + '</span>';
    // Cliente na mesa (QR ?mesa=X): nada de entrega, taxa ou horário de chegada
    var mesa = null; try { mesa = sessionStorage.getItem('mesaAtiva'); } catch (e) {}
    if (mesa) return s + '<span class="fd-st">🍽️ Mesa ' + esc(String(mesa).replace(/^mesa-/i, '')) + ' · o pedido vai direto para a cozinha</span>' +
      '<button type="button" class="fd-st fd-st-info" data-fd-loja>ℹ️ Sobre a loja</button>';
    if (m.retirada) s += '<span class="fd-st">🏠 Retirada ' + esc(CONFIG.tempo_retirada) + '</span>';
    if (m.delivery) {
      var jan = aberto ? janelaDelivery(Date.now()) : null;
      s += jan
        ? '<span class="fd-st fd-st-hora">🛵 Pedindo agora, chega entre <b>' + jan.de + '</b> e <b>' + jan.ate + '</b>' + (t.auto ? ' <small>· pela fila da cozinha</small>' : '') + '</span>'
        : '<span class="fd-st">🛵 Delivery ' + esc(t.texto) + '</span>';
      var tx = textoTaxa(); if (tx) s += '<span class="fd-st">' + tx + '</span>';
    }
    s += '<button type="button" class="fd-st fd-st-info" data-fd-loja>ℹ️ Sobre a loja</button>';
    return s;
  }
  // Horário de chegada se pedir AGORA ("20h35" a "20h50"), pela mesma conta da promessa gravada no pedido
  // (_previsaoParaGravar: fila da cozinha no automático; no manual, soma a espera até a cozinha começar).
  function hhmm(ms) {
    var p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
    var v = function (k) { return (p.find(function (x) { return x.type === k; }) || {}).value; };
    return v('hour') + 'h' + v('minute');
  }
  function janelaDelivery(agora) {
    var de, ate, pv = (typeof _previsaoParaGravar === 'function') ? _previsaoParaGravar('delivery', agora) : null;
    if (pv) { de = pv.de; ate = pv.ate; }
    else { var t = tempoDeliveryAgora(CONFIG, agora); de = t.de; ate = t.ate; }
    if (!isFinite(de) || !isFinite(ate) || de == null || ate == null) return null;
    var cinco = 5 * 60000, arred = function (ms) { return Math.ceil(ms / cinco) * cinco; };   // arredonda para cima, de 5 em 5 min
    return { de: hhmm(arred(agora + de * 60000)), ate: hhmm(arred(agora + ate * 60000)) };
  }
  // Taxa de entrega dos bairros: "Entrega de R$ 4 a R$ 9 · grátis no Poço Verde"
  function textoTaxa() {
    var bs = (CONFIG.bairros || []).filter(function (b) { return typeof _bairroOn !== 'function' || _bairroOn(b); });
    if (!bs.length) return CONFIG.taxa > 0 ? 'Entrega ' + brl(CONFIG.taxa) : '';
    var pagos = bs.filter(function (b) { return Number(b.taxa) > 0; }).map(function (b) { return Number(b.taxa); });
    var gratis = bs.filter(function (b) { return !(Number(b.taxa) > 0); }).map(function (b) { return b.nome; });
    var r = function (v) { return 'R$ ' + (v % 1 ? v.toFixed(2).replace('.', ',') : v); };
    var txt = '';
    if (pagos.length) { var mi = Math.min.apply(null, pagos), ma = Math.max.apply(null, pagos); txt = 'Entrega ' + (mi === ma ? r(mi) : 'de ' + r(mi) + ' a ' + r(ma)); }
    if (gratis.length) txt += (txt ? ' · ' : 'Entrega ') + 'grátis ' + (gratis.length <= 2 ? 'no ' + gratis.map(esc).join(' e no ') : 'em ' + gratis.length + ' bairros');
    return txt;
  }
  // a janela de chegada anda com o relógio: refaz a cada minuto
  setInterval(function () { var st = document.getElementById('fdStatus'); if (st) st.innerHTML = htmlStatus(); }, 60000);

  function htmlSub() {
    var p = [], h = horarioHoje();
    if (h) p.push('🕐 Hoje: ' + h);
    if (CONFIG.pedidoMinimo > 0) p.push('Pedido mín. ' + brl(CONFIG.pedidoMinimo));
    return p.join(' · ');
  }
  function miniBotao(p) {
    return '<button type="button" data-fd-ir="' + esc(p.id) + '">' + (p.foto ? '<img src="' + esc(p.foto) + '" alt="">' : '<span class="fd-e">' + esc(p.emoji) + '</span>') + '<span>' + esc(p.nome) + '</span></button>';
  }
  function htmlCartao() {
    var base = (typeof _pecaDeNovoIds !== 'undefined' && _pecaDeNovoIds.length) ? _pecaDeNovoIds : (IA && SUG && SUG.minhas ? SUG.minhas.frequentes || [] : []);
    var repetir = base.map(produto).filter(function (p) { return p && ordem.indexOf(p) >= 0; }).slice(0, 4);
    if (repetir.length) return '<div class="fd-card"><span class="fd-k">🔄 Peça de novo</span><div class="fd-mini">' + repetir.map(miniBotao).join('') + '</div></div>';
    var d = CONFIG.destaque && produto(CONFIG.destaque);
    if (d) return '<div class="fd-card"><span class="fd-k">⭐ Em destaque</span><div class="fd-mini">' + miniBotao(d) + '</div></div>';
    return '';
  }
  function atualizarAbertura() {
    var st = document.getElementById('fdStatus'); if (st) st.innerHTML = htmlStatus();
    var sb = document.getElementById('fdSub'); if (sb) { var t = htmlSub(); sb.textContent = t; sb.hidden = !t; }
    var cd = document.getElementById('fdCartao'); if (cd) cd.innerHTML = htmlCartao();
    var lg = document.getElementById('fdLogo'); if (lg) lg.textContent = CONFIG.nome || 'Joey';
    var h1 = document.getElementById('fdH1'); if (h1) h1.textContent = CONFIG.nome || 'Joey';
  }

  // ── Feed ──
  var ordem = [], atual = null;
  var favoritos = (function () { try { return JSON.parse(localStorage.getItem('fd_favoritos_' + slug) || '[]'); } catch (e) { return []; } })();
  function salvarFavoritos() { try { localStorage.setItem('fd_favoritos_' + slug, JSON.stringify(favoritos)); } catch (e) {} }

  function htmlSlide(p, k) {
    var link = location.origin + location.pathname;
    var foto = p.foto ? '<img src="' + esc(p.foto) + '" alt="' + esc(p.nome) + '"' + (k > 2 ? ' loading="lazy"' : '') + '>' : '<span class="fd-emo">' + esc(p.emoji) + '</span>';
    var salvo = favoritos.indexOf(String(p.id)) >= 0;
    return '<section class="fd-slide' + (k === 0 ? ' fd-primeiro' : '') + '" data-fd-id="' + esc(p.id) + '" data-fd-cat="' + esc(p.categoria) + '">' +
      (k === 0 ? '<div class="fd-peek"><span>' + IC.up + ' Deslize para ver os pratos</span></div>' : '') +
      '<div class="fd-bg"' + (p.foto ? ' style="background-image:url(\'' + esc(p.foto) + '\')"' : '') + '></div>' +
      '<div class="fd-frame">' + foto + '</div>' +
      '<div class="fd-info">' + (String(CONFIG.destaque) === String(p.id) ? '<span class="fd-badge">⭐ Em destaque</span>' : '') +
      '<div class="fd-cat">' + esc(catNome(p.categoria)) + '</div><h2 class="fd-nome">' + esc(p.nome) + '</h2>' +
      (p.desc ? '<p class="fd-desc">' + esc(p.desc) + '</p>' : '') +
      '<div class="fd-buy"><span class="fd-preco">' + brl(p.preco) + '</span><button class="fd-add" type="button" data-fd-add="' + esc(p.id) + '">' + IC.plus + ' Adicionar</button></div></div>' +
      '<div class="fd-rail">' +
      (IA ? '<button class="fd-rb" type="button" data-fd-chat aria-label="Pergunte ao Joey"><span class="fd-ic fd-ic-chat">' + IC.chat + '</span><span>Pergunte</span></button>' : '') +
      '<a class="fd-rb" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Olha esse ' + p.nome + ' do ' + (CONFIG.nome || 'Joey') + ' 😍 ' + brl(p.preco) + ' · ' + link) + '" aria-label="Enviar ' + esc(p.nome) + ' no WhatsApp"><span class="fd-ic">' + IC.share + '</span><span>Enviar</span></a>' +
      '<button class="fd-rb' + (salvo ? ' fd-salvo' : '') + '" type="button" data-fd-salvar="' + esc(p.id) + '" aria-label="Guardar ' + esc(p.nome) + '"><span class="fd-ic">' + IC.heart + '</span><span>Guardar</span></button>' +
      '<button class="fd-rb" type="button" data-fd-sacola aria-label="Abrir sacola"><span class="fd-ic">' + IC.bag + '</span><span>Sacola</span><span class="fd-n" hidden></span></button>' +
      '</div></section>';
  }

  function qtdNoCarrinho(id) { return cart.reduce(function (s, i) { return s + (String(i.id) === String(id) ? i.qty : 0); }, 0); }
  function htmlSlideLista(cat, prods) {
    return '<section class="fd-slide fd-lista" data-fd-cat="' + esc(cat) + '">' +
      '<div class="fd-bg"' + (prods[0] && prods[0].foto ? ' style="background-image:url(\'' + esc(prods[0].foto) + '\')"' : '') + '></div>' +
      '<div class="fd-lista-in"><div class="fd-cat">' + esc(catNome(cat)) + '</div><h2 class="fd-nome">' + (ehBebida(cat) ? 'Para beber' : esc(catNome(cat))) + '</h2>' +
      '<div class="fd-itens">' + prods.map(function (p) {
        var q = qtdNoCarrinho(p.id);
        return '<div class="fd-item" data-fd-item="' + esc(p.id) + '">' +
          (p.foto ? '<img src="' + esc(p.foto) + '" alt="" loading="lazy">' : '<span class="fd-e">' + esc(p.emoji) + '</span>') +
          '<span class="fd-item-t"><b>' + esc(p.nome) + '</b><i>' + brl(p.preco) + '</i></span>' +
          '<button type="button" class="fd-item-add' + (q ? ' fd-tem' : '') + '" data-fd-add="' + esc(p.id) + '" aria-label="Adicionar ' + esc(p.nome) + '">' + (q ? q : '+') + '</button></div>';
      }).join('') + '</div></div></section>';
  }
  function atualizarListas() {
    feed.querySelectorAll('.fd-item').forEach(function (el) {
      var q = qtdNoCarrinho(el.dataset.fdItem), b = el.querySelector('.fd-item-add');
      b.textContent = q ? q : '+'; b.classList.toggle('fd-tem', !!q);
    });
  }

  var io = new IntersectionObserver(function (en) {
    en.forEach(function (x) { if (x.isIntersecting && x.intersectionRatio > .6) definir(x.target); });
  }, { root: feed, threshold: [.6] });

  var ultimaAssinatura = '';
  function montarFeed() {
    // renderProducts() roda a cada item adicionado; só remonta o feed se o CARDÁPIO mudou
    var novaOrdem = produtosEmOrdem();
    var assinatura = JSON.stringify([CATEGORIAS, CONFIG.destaque, CONFIG.bannerUrl, CONFIG.nome,
      novaOrdem.map(function (p) { return [p.id, p.nome, p.preco, p.foto, p.desc, p.categoria]; })]);
    if (assinatura === ultimaAssinatura) { atualizarAbertura(); contarSacola(); return; }
    ultimaAssinatura = assinatura;
    var lembrar = atual && atual.dataset.fdId;
    io.disconnect();
    ordem = novaOrdem;
    var bg = CONFIG.bannerUrl || '/joey_header.jpg';
    feed.innerHTML =
      '<section class="fd-slide fd-intro" data-fd-cat="">' +
      '<div class="fd-bg" style="background-image:url(\'' + esc(bg) + '\')"></div>' +
      '<div class="fd-led"></div>' +
      '<div class="fd-in"><div class="fd-status" id="fdStatus"></div><div class="fd-sub" id="fdSub"></div>' +
      '<h1 class="fd-h1" id="fdH1">JOEY</h1><div id="fdCartao"></div>' +
      (IA
        ? '<div class="fd-acoes"><button type="button" class="fd-buscar fd-perg" data-fd-chat>' + IC.chat + '<span><b>Pergunte ao Joey</b></span></button>' +
          '<button type="button" class="fd-buscar" data-fd-buscar>' + IC.lupa + '<span>Buscar</span></button></div>'
        : '<button type="button" class="fd-buscar" data-fd-buscar>' + IC.lupa + '<span>Buscar um prato ou ver o cardápio em lista</span></button>') +
      '</div></section>' +
      (function () {
        var html = '', k = 0;
        categoriasDoFeed().forEach(function (cat) {
          var prods = ordem.filter(function (p) { return p.categoria === cat; });
          if (!prods.length) return;
          if (emLista(cat)) { html += htmlSlideLista(cat, prods); k++; }
          else prods.forEach(function (p) { html += htmlSlide(p, k++); });
        });
        return html;
      })();
    pills.innerHTML = categoriasDoFeed().map(function (c) { return '<button class="fd-pill" type="button" data-fd-cat-ir="' + esc(c) + '">' + esc(catNome(c)) + '</button>'; }).join('');
    atualizarAbertura();
    contarSacola();
    feed.querySelectorAll('.fd-slide').forEach(function (s) { io.observe(s); });
    if (lembrar) { var v = feed.querySelector('.fd-slide[data-fd-id="' + CSS.escape(lembrar) + '"]'); if (v) v.scrollIntoView(); }
  }
  var agendado = null;
  function agendarFeed() { clearTimeout(agendado); agendado = setTimeout(montarFeed, 120); }

  function definir(s) {
    if (atual) atual.classList.remove('fd-on');
    atual = s; s.classList.add('fd-on');
    raiz.classList.toggle('fd-naAbertura', s.classList.contains('fd-intro'));
    var cat = s.dataset.fdCat;
    pills.querySelectorAll('.fd-pill').forEach(function (p) { p.classList.toggle('fd-ativo', !!cat && p.dataset.fdCatIr === cat); });
    var on = pills.querySelector('.fd-ativo'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
  function irPara(sel) { var t = feed.querySelector(sel); if (t) t.scrollIntoView({ behavior: 'smooth' }); }

  function contarSacola() {
    var n = cart.reduce(function (s, i) { return s + i.qty; }, 0);
    feed.querySelectorAll('[data-fd-sacola] .fd-n').forEach(function (b) { b.textContent = n; b.hidden = !n; });
    atualizarListas();
  }

  // ── "Combina com": oferece só o que falta (lanche → porção e bebida; outros pratos → bebida) ──
  function primeiroDe(teste, preferir) {
    var lista = ordem.filter(function (p) { return teste(p.categoria); });
    return (preferir && lista.find(function (p) { return preferir.test(p.nome); })) || lista[0];
  }
  function temNoCarrinho(teste) { return cart.some(function (i) { var p = produto(i.id); return p && teste(p.categoria); }); }
  function sugestoesPara(p) {
    if (!p || !ehPrincipal(p.categoria)) return [];
    var c = [];
    var aprendido = IA && SUG && SUG.combinacoes && SUG.combinacoes.porItem ? SUG.combinacoes.porItem[String(p.id)] : null;
    var disp = function (id) { var x = id && produto(id); return x && ordem.indexOf(x) >= 0 ? x : null; };
    var porcao = (aprendido && disp(aprendido.porcao)) || primeiroDe(ehPorcao, /fritas/i);
    var bebida = (aprendido && disp(aprendido.bebida)) || primeiroDe(ehBebida, /coca/i);
    if (ehLanche(p.categoria) && porcao && !temNoCarrinho(ehPorcao)) c.push(porcao);
    if (bebida && !temNoCarrinho(ehBebida)) c.push(bebida);
    return c;
  }
  function abrirSheet(html) { sheet.innerHTML = '<div class="fd-grab"></div>' + html; sheet.hidden = false; veil.hidden = false; sheet.scrollTop = 0; }
  function fecharSheet() { sheet.hidden = true; veil.hidden = true; }
  function depoisDeAdicionar(p) {
    contarSacola();
    var c = sugestoesPara(p);
    if (!c.length) { avisar('Adicionado à sacola'); return; }
    var titulo = /pizza/i.test(p.categoria) ? 'a sua pizza ' + p.nome : (/massa/i.test(p.categoria) ? 'a sua ' + p.nome : 'o seu ' + p.nome);
    var aprendeu = IA && SUG && SUG.combinacoes && SUG.combinacoes.porItem && SUG.combinacoes.porItem[String(p.id)];
    var txt = aprendeu ? 'O que mais sai junto com ' + esc(p.nome) + ' aqui no Joey.'
      : (c.length > 1 ? 'Uma porção e uma bebida para acompanhar.' : (ehPorcao(c[0].categoria) ? 'Uma porção para acompanhar.' : 'Uma bebida gelada para acompanhar.'));
    abrirSheet('<h2>Combina com ' + esc(titulo) + '</h2><p>' + txt + '</p>' +
      '<div class="fd-combo' + (c.length === 1 ? ' fd-um' : '') + '">' + c.map(function (i) {
        return '<button class="fd-cb" type="button" data-fd-combo="' + esc(i.id) + '" aria-pressed="false"><span class="fd-mais" aria-hidden="true"></span>' +
          (i.foto ? '<img src="' + esc(i.foto) + '" alt="">' : '<span class="fd-e">' + esc(i.emoji) + '</span>') +
          '<div><b>' + esc(i.nome) + '</b><span>+ ' + brl(i.preco) + '</span></div></button>';
      }).join('') + '</div>' +
      '<p class="fd-dica">Toque para adicionar · toque de novo para tirar</p>' +
      '<div class="fd-fim" id="fdComboFim"><button class="fd-ghost" type="button" data-fd-fechar>Agora não, obrigado</button></div>');
  }
  function addSimples(id) { quickAdd(id); contarSacola(); }
  function tirarUm(id) {
    for (var k = cart.length - 1; k >= 0; k--) {
      var i = cart[k];
      if (String(i.id) === String(id) && !(i.adicionais && i.adicionais.length)) { i.qty -= 1; if (i.qty <= 0) cart.splice(k, 1); break; }
    }
    updateCartBtn(); renderProducts();
  }

  // ── Ver tudo ──
  function desenharGrade(filtro) {
    var f = (filtro || '').trim().toLowerCase();
    var corpo = categoriasDoFeed().map(function (c) {
      var l = ordem.filter(function (p) { return p.categoria === c && (!f || (p.nome + ' ' + (p.desc || '')).toLowerCase().indexOf(f) >= 0); });
      if (!l.length) return '';
      return '<div class="fd-g-cat">' + esc(catNome(c)) + '</div><div class="fd-tiles">' + l.map(function (p) {
        return '<button class="fd-tile" type="button" data-fd-ir="' + esc(p.id) + '">' + (p.foto ? '<img src="' + esc(p.foto) + '" alt="" loading="lazy">' : esc(p.emoji)) +
          '<span>' + esc(p.nome) + '<i>' + brl(p.preco) + '</i></span></button>';
      }).join('') + '</div>';
    }).join('');
    document.getElementById('fdGBody').innerHTML = corpo || '<div class="fd-vazio">Nada com “' + esc(filtro) + '” no cardápio.</div>';
  }
  function abrirGrade(focar) {
    grade.innerHTML = '<div class="fd-g-head"><div class="fd-g-row"><h2>Cardápio</h2><button class="fd-tbtn" type="button" data-fd-fechar-grade>Fechar</button></div>' +
      '<label class="fd-busca">' + IC.lupa + '<input id="fdBusca" type="search" placeholder="Buscar: bacon, pizza, coca…" autocomplete="off"></label></div><div class="fd-g-body" id="fdGBody"></div>';
    desenharGrade(''); grade.hidden = false;
    if (focar) document.getElementById('fdBusca').focus();
  }

  // ── Toques ──
  raiz.addEventListener('click', function (e) {
    var t = e.target;
    // na abertura, tocar no prato que aparece embaixo leva até ele
    var pr = t.closest('.fd-primeiro');
    if (pr && raiz.classList.contains('fd-naAbertura')) { e.preventDefault(); pr.scrollIntoView({ behavior: 'smooth' }); return; }
    var a = t.closest('[data-fd-add]');
    if (a) {
      var p = produto(a.dataset.fdAdd); if (!p) return;
      if (temOpcoes(p)) { openProduct(p.id); return; }      // modal do cardápio: adicionais, grupos, observação
      addSimples(p.id); depoisDeAdicionar(p); return;
    }
    var sv = t.closest('[data-fd-salvar]');
    if (sv) {
      var id = sv.dataset.fdSalvar, k = favoritos.indexOf(id);
      if (k >= 0) favoritos.splice(k, 1); else favoritos.push(id);
      salvarFavoritos(); sv.classList.toggle('fd-salvo', k < 0); avisar(k < 0 ? 'Guardado nos favoritos' : 'Removido dos favoritos'); return;
    }
    if (t.closest('[data-fd-sacola]')) { openCart(); return; }
    if (t.closest('[data-fd-chat]')) { abrirChat(); return; }
    if (t.closest('[data-fd-loja]')) { openInfoLoja(); return; }
    var ci = t.closest('[data-fd-cat-ir]');
    if (ci) { irPara('.fd-slide:not(.fd-intro)[data-fd-cat="' + CSS.escape(ci.dataset.fdCatIr) + '"]'); return; }
    var ir = t.closest('[data-fd-ir]');
    if (ir) {
      grade.hidden = true; fecharSheet();
      var pp = produto(ir.dataset.fdIr);
      if (feed.querySelector('.fd-slide[data-fd-id="' + CSS.escape(ir.dataset.fdIr) + '"]')) irPara('.fd-slide[data-fd-id="' + CSS.escape(ir.dataset.fdIr) + '"]');
      else if (pp) irPara('.fd-slide.fd-lista[data-fd-cat="' + CSS.escape(pp.categoria) + '"]');
      return;
    }
    if (t.closest('#fdTudo')) { abrirGrade(false); return; }
    if (t.closest('[data-fd-buscar]')) { abrirGrade(true); return; }
    if (t.closest('[data-fd-fechar-grade]')) { grade.hidden = true; return; }
    var cb = t.closest('[data-fd-combo]');
    if (cb) {
      var cid = cb.dataset.fdCombo, on = !cb.classList.contains('fd-ok');
      if (on) addSimples(cid); else { tirarUm(cid); contarSacola(); }
      cb.classList.toggle('fd-ok', on); cb.setAttribute('aria-pressed', on);
      var pc = produto(cid);
      cb.querySelector(':scope > div > span').textContent = on ? '✓ na sacola' : '+ ' + brl(pc ? pc.preco : 0);
      document.getElementById('fdComboFim').innerHTML = sheet.querySelector('.fd-cb.fd-ok')
        ? '<button class="fd-big" type="button" data-fd-ver-sacola><span>Pronto, ver minha sacola</span><span>' + brl(cartTotal()) + '</span></button><button class="fd-ghost" type="button" data-fd-fechar>Continuar escolhendo</button>'
        : '<button class="fd-ghost" type="button" data-fd-fechar>Agora não, obrigado</button>';
      return;
    }
    if (t.closest('[data-fd-ver-sacola]')) { fecharSheet(); openCart(); return; }
    if (t.closest('[data-fd-fechar]') || t === veil) { fecharSheet(); return; }
  }, true);
  grade.addEventListener('input', function (e) { if (e.target.id === 'fdBusca') desenharGrade(e.target.value); });
  ['touchstart', 'wheel', 'pointerdown'].forEach(function (ev) { feed.addEventListener(ev, function () { feed.classList.remove('fd-nudge'); }, { once: true, passive: true }); });
  ['gesturestart', 'gesturechange'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false }); });

  // ── Ganchos nas funções do cardápio (o comportamento delas não muda; o feed só acompanha) ──
  var _renderProducts = renderProducts;
  renderProducts = function () { _renderProducts.apply(this, arguments); agendarFeed(); };
  var _atualizarStatusLoja = atualizarStatusLoja;
  atualizarStatusLoja = function () { _atualizarStatusLoja.apply(this, arguments); atualizarAbertura(); };
  var _renderPecaDeNovo = renderPecaDeNovo;
  renderPecaDeNovo = function () { _renderPecaDeNovo.apply(this, arguments); atualizarAbertura(); };
  var _updateCartBtn = updateCartBtn;
  updateCartBtn = function () { _updateCartBtn.apply(this, arguments); contarSacola(); };
  var _bnavIr = bnavIr;
  bnavIr = function (tab) { _bnavIr.apply(this, arguments); if (tab === 'inicio') { grade.hidden = true; fecharSheet(); feed.scrollTo({ top: 0, behavior: 'smooth' }); } };

  // Adicionar pelo modal do produto: se entrou no carrinho, fecha o modal e oferece o "Combina com"
  var _addToCartFromModal = addToCartFromModal;
  addToCartFromModal = function () {
    var antes = JSON.stringify(cart), p = produtorModal;
    _addToCartFromModal.apply(this, arguments);
    if (JSON.stringify(cart) !== antes) { closeProduct(); depoisDeAdicionar(p); }
  };

  // Carrinho: lixeira em cada item e "Faltou a bebida?" (o resto é o carrinho de sempre)
  var _renderStepCart = renderStepCart;
  renderStepCart = function (el) {
    _renderStepCart.apply(this, arguments);
    if (!cart.length) return;
    el.querySelectorAll('.cart-item').forEach(function (linha, idx) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'fd-lixo'; b.setAttribute('aria-label', 'Excluir ' + (cart[idx] ? cart[idx].nome : 'item'));
      b.innerHTML = IC.lixo;
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        cart.splice(idx, 1); updateCartBtn(); renderProducts();
        if (cart.length) renderCartContent(); else closeCart();
      });
      linha.appendChild(b);
    });
    var temPrato = cart.some(function (i) { var p = produto(i.id); return p && ehPrincipal(p.categoria); });
    var bebida = primeiroDe(ehBebida, /coca/i);
    if (temPrato && bebida && !temNoCarrinho(ehBebida)) {
      var box = document.createElement('div');
      box.className = 'fd-faltou';
      box.innerHTML = (bebida.foto ? '<img src="' + esc(bebida.foto) + '" alt="">' : '<span class="fd-e">' + esc(bebida.emoji) + '</span>') +
        '<span><b>Faltou a bebida?</b>' + esc(bebida.nome) + ' · ' + brl(bebida.preco) + '</span><button type="button">+ Adicionar</button>';
      box.querySelector('button').addEventListener('click', function () { addSimples(bebida.id); renderCartContent(); avisar('Adicionado à sacola'); });
      var tot = el.querySelector('.cart-total');
      if (tot) tot.parentNode.insertBefore(box, tot); else el.appendChild(box);
    }
  };

  // PIX: se a tela ficar parada em "Gerando…" (o aviso em tempo real às vezes não chega no iPhone),
  // busca o pedido direto no servidor a cada 3 s e mostra o QR Code / o "pago" com as funções do cardápio.
  // Lê o pedido pela API REST do Firestore (fetch simples, com o token da sessão anônima do cliente).
  // Não depende do canal em tempo real do SDK — que é justamente o que parou no iPhone do teste.
  function lerPedidoREST(id) {
    var u = firebase.auth().currentUser;
    if (!u) return Promise.reject(new Error('sem-auth'));
    return u.getIdToken().then(function (tok) {
      var url = 'https://firestore.googleapis.com/v1/projects/' + firebase.app().options.projectId +
        '/databases/(default)/documents/clientes/' + encodeURIComponent(slug) + '/pedidos/' + encodeURIComponent(id);
      return fetch(url, { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' });
    }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) {
        var f = j.fields || {}, d = {};
        Object.keys(f).forEach(function (k) {
          var v = f[k];
          d[k] = v.stringValue != null ? v.stringValue : v.integerValue != null ? Number(v.integerValue) : v.doubleValue != null ? v.doubleValue : v.booleanValue != null ? v.booleanValue : null;
        });
        return d;
      });
  }
  var _renderStepPix = renderStepPix, pixBusca = null;
  renderStepPix = function (el) {
    _renderStepPix.apply(this, arguments);
    var id = ultimoPedido && ultimoPedido.id, tentativas = 0;
    if (!id) return;
    clearInterval(pixBusca);
    pixBusca = setInterval(function () {
      var area = document.getElementById('pixAreaConteudo');
      if (!area || ++tentativas > 240) { clearInterval(pixBusca); return; }
      var txt = area.textContent || '';
      if (/confirmado|expirado|Não foi possível/i.test(txt)) { clearInterval(pixBusca); return; }
      lerPedidoREST(String(id)).then(function (d) {
        var a2 = document.getElementById('pixAreaConteudo');
        if (!d || !a2) return;
        var t2 = a2.textContent || '';
        if (d.pixStatus === 'pendente' && d.pixQrCodeBase64 && /Gerando/i.test(t2)) mostrarQrCodeCardapio(a2, d);
        else if (d.pixStatus === 'pago' && !/confirmado/i.test(t2)) { if (pixExpiraTimer) { clearInterval(pixExpiraTimer); pixExpiraTimer = null; } mostrarPixPagoCardapio(a2, d); clearInterval(pixBusca); }
      }).catch(function () {});
    }, 3000);
  };

  // ═══ "Pergunte ao Joey" (chat com a IA dentro do cardápio) + "do seu jeito" — só com ?ia=1 ═══
  var chatMsgs = (function () { try { return JSON.parse(sessionStorage.getItem('fd_chat_' + slug) || '[]'); } catch (e) { return []; } })();
  var chatEspera = false;
  var chat = document.createElement('section');
  chat.className = 'fd-chat'; chat.id = 'fdChat'; chat.hidden = true;
  chat.setAttribute('role', 'dialog'); chat.setAttribute('aria-label', 'Pergunte ao Joey');
  raiz.appendChild(chat);
  function salvarChat() { try { sessionStorage.setItem('fd_chat_' + slug, JSON.stringify(chatMsgs.slice(-40))); } catch (e) {} }
  // **negrito** e quebra de linha; o resto escapado
  function fmt(t) { return esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'); }
  function cartaoPrato(id) {
    var p = produto(id); if (!p) return '';
    return '<button type="button" class="fd-chat-prato" data-fd-chat-ver="' + esc(p.id) + '">' +
      (p.foto ? '<img src="' + esc(p.foto) + '" alt="">' : '<span class="fd-e">' + esc(p.emoji) + '</span>') +
      '<span><b>' + esc(p.nome) + '</b><i>' + brl(p.preco) + '</i></span><em>Ver</em></button>';
  }
  var SUGESTOES_CHAT = ['Monta um pedido pra 2 pessoas até R$ 80', 'Qual burger você recomenda?', 'Quanto tempo pra entregar agora?', 'Tem opção sem lactose?'];
  function desenharChat() {
    var corpo = chatMsgs.length ? chatMsgs.map(function (m) {
      if (m.de === 'nota') return '<div class="fd-nota">' + fmt(m.texto) + '</div>';
      if (m.de === 'prato') return cartaoPrato(m.id);
      return '<div class="fd-bolha ' + (m.de === 'cliente' ? 'fd-eu' : 'fd-ele') + '">' + fmt(m.texto) + '</div>';
    }).join('') : '<div class="fd-bolha fd-ele">Oi! Sou o atendente do ' + esc(CONFIG.nome || 'Joey') + ' 👋 Pergunta o que quiser dos pratos, ou me diz o que você está com vontade que eu monto o pedido com você.</div>' +
      '<div class="fd-chips">' + SUGESTOES_CHAT.map(function (q) { return '<button type="button" data-fd-chat-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>';
    chat.innerHTML =
      '<div class="fd-chat-top"><span class="fd-chat-av">J</span><div><b>Pergunte ao Joey</b><small>Atendente virtual · responde na hora</small></div>' +
      '<button type="button" class="fd-tbtn" data-fd-chat-fechar>Fechar</button></div>' +
      '<div class="fd-chat-corpo" id="fdChatCorpo">' + corpo + (chatEspera ? '<div class="fd-bolha fd-ele fd-digitando"><i></i><i></i><i></i></div>' : '') + '</div>' +
      '<form class="fd-chat-form" id="fdChatForm"><input id="fdChatIn" type="text" autocomplete="off" maxlength="400" placeholder="Escreva sua pergunta…" aria-label="Sua pergunta"' + (chatEspera ? ' disabled' : '') + '>' +
      '<button type="submit" aria-label="Enviar"' + (chatEspera ? ' disabled' : '') + '>' + IC.up + '</button></form>';
    var c = document.getElementById('fdChatCorpo'); c.scrollTop = c.scrollHeight;
  }
  function abrirChat() { fecharSheet(); grade.hidden = true; chat.hidden = false; desenharChat(); var i = document.getElementById('fdChatIn'); if (i) setTimeout(function () { i.focus(); }, 50); }
  function sacolaParaIA() {
    return cart.map(function (i) {
      return { id: String(i.id), nome: i.nome, qtd: i.qty, adicionais: (i.adicionais || []).filter(function (a) { return a.qty > 0; }).map(function (a) { return a.nome; }), obs: i.obs || '' };
    });
  }
  function gruposFaltando(p, escolhidos) {
    return (p.adicionaisGrupos || []).some(function (g) {
      var itens = (g.itens || []).map(function (id) { return _adicionaisCatalogo[id]; }).filter(Boolean);
      if (!itens.length) return false;
      var min = g.obrigatorio ? Math.max(1, Number(g.min) || 0) : (Number(g.min) || 0);
      return min > 0 && itens.filter(function (a) { return escolhidos.indexOf(String(a.id)) >= 0; }).length < min;
    });
  }
  // Ações que a IA devolve viram mudanças na sacola DESTE cliente (o servidor não grava nada)
  function aplicarAcoes(acoes) {
    (acoes || []).forEach(function (a) {
      var p = produto(a.id); if (!p) return;
      if (a.tipo === 'mostrar') { chatMsgs.push({ de: 'prato', id: String(p.id) }); return; }
      if (a.tipo === 'remover') {
        for (var k = cart.length - 1; k >= 0; k--) if (String(cart[k].id) === String(p.id)) { cart.splice(k, 1); break; }
        updateCartBtn(); renderProducts(); chatMsgs.push({ de: 'nota', texto: '🗑️ ' + p.nome + ' saiu da sacola' }); return;
      }
      if (a.tipo !== 'adicionar') return;
      var ids = (a.adicionais || []).map(String).filter(function (id) { return _adicionaisCatalogo[id] && _adicionaisCatalogo[id].ativo !== false; });
      if (gruposFaltando(p, ids)) {
        // prato com escolha obrigatória: abre a tela dele já com o que a IA entendeu
        chat.hidden = true;
        openProduct(p.id);
        qtyModal = a.qtd || 1; obsModal = a.obs || ''; adicionaisModal = {};
        ids.forEach(function (id) { adicionaisModal[id] = 1; });
        renderProductModal();
        return;
      }
      var ads = ids.map(function (id) { var x = _adicionaisCatalogo[id]; return { id: id, nome: x.nome, preco: x.preco || 0, qty: 1 }; });
      var igual = !ads.length && cart.find(function (i) { return String(i.id) === String(p.id) && (i.obs || '') === (a.obs || '') && !(i.adicionais && i.adicionais.length); });
      if (igual) igual.qty += a.qtd || 1;
      else cart.push({ id: p.id, nome: p.nome, preco: p.preco, qty: a.qtd || 1, obs: a.obs || '', emoji: p.emoji, adicionais: ads });
      updateCartBtn(); renderProducts();
      chatMsgs.push({ de: 'nota', texto: '✓ ' + (a.qtd || 1) + 'x ' + p.nome + (ads.length ? ' + ' + ads.map(function (x) { return x.nome; }).join(', ') : '') + ' na sacola' });
    });
  }
  function perguntar(texto) {
    texto = String(texto || '').trim();
    if (!texto || chatEspera) return;
    chatMsgs.push({ de: 'cliente', texto: texto.slice(0, 400) });
    chatEspera = true; desenharChat(); salvarChat();
    var hist = chatMsgs.filter(function (m) { return m.de === 'cliente' || m.de === 'joey'; }).slice(-24);
    var u = firebase.auth().currentUser;
    (u ? u.getIdToken() : Promise.reject(new Error('sem sessão'))).then(function (tok) {
      return fetch(API + '/cardapio-chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ slug: slug, mensagens: hist, sacola: sacolaParaIA(), prato: atual && atual.dataset.fdId || null })
      });
    }).then(function (r) { return r.json(); }).then(function (j) {
      chatMsgs.push({ de: 'joey', texto: j.texto || 'Não consegui responder agora 😕' });
      aplicarAcoes(j.acoes);
      if (typeof j.restantes === 'number' && j.restantes > 0 && j.restantes <= 3) chatMsgs.push({ de: 'nota', texto: 'Restam ' + j.restantes + (j.restantes === 1 ? ' pergunta' : ' perguntas') + ' nesta conversa' });
    }).catch(function () {
      chatMsgs.push({ de: 'joey', texto: 'Não consegui responder agora 😕 Tenta de novo em instantes.' });
    }).then(function () { chatEspera = false; salvarChat(); if (!chat.hidden) desenharChat(); });
  }
  chat.addEventListener('submit', function (e) { e.preventDefault(); var i = document.getElementById('fdChatIn'); var v = i.value; i.value = ''; perguntar(v); });
  chat.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('[data-fd-chat-fechar]')) { chat.hidden = true; return; }
    var q = t.closest('[data-fd-chat-q]'); if (q) { perguntar(q.dataset.fdChatQ); return; }
    var v = t.closest('[data-fd-chat-ver]');
    if (v) { chat.hidden = true; irPara('.fd-slide[data-fd-id="' + CSS.escape(v.dataset.fdChatVer) + '"]'); }
  });

  // "Do seu jeito": na tela do prato, oferece repetir os adicionais e a observação que o cliente costuma pedir
  var jeitoUsado = {};
  var _renderProductModal = renderProductModal;
  renderProductModal = function () {
    _renderProductModal.apply(this, arguments);
    try {
      if (!IA || !SUG || !SUG.minhas || _editCartIdx != null || !produtorModal) return;
      var id = String(produtorModal.id), pref = SUG.minhas.porItem && SUG.minhas.porItem[id];
      if (!pref || jeitoUsado[id]) return;
      var ads = (pref.adicionais || []).map(function (x) { return _adicionaisCatalogo[x]; }).filter(function (x) { return x && x.ativo !== false; });
      var partes = ads.map(function (x) { return '+ ' + x.nome; }); if (pref.obs) partes.push('“' + pref.obs + '”');
      if (!partes.length) return;
      var alvo = document.getElementById('productContent'); if (!alvo) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'fd-jeito';
      b.innerHTML = '<i aria-hidden="true">↺</i><span><b>Do seu jeito de sempre</b><small>' + esc(partes.join(' · ')) + '</small></span><em>Usar</em>';
      b.addEventListener('click', function () {
        jeitoUsado[id] = true;
        adicionaisModal = {}; ads.forEach(function (x) { adicionaisModal[x.id] = 1; });
        obsModal = pref.obs || '';
        renderProductModal();
      });
      alvo.insertBefore(b, alvo.firstChild);
    } catch (e) {}
  };

  // Sugestões (combinações reais + jeito do cliente): busca uma vez quando a sessão anônima estiver pronta
  if (IA) {
    var buscou = false;
    firebase.auth().onAuthStateChanged(function (u) {
      if (!u || buscou) return; buscou = true;
      u.getIdToken().then(function (tok) {
        return fetch(API + '/cardapio-sugestoes', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ slug: slug }) });
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) { SUG = j; atualizarAbertura(); } }).catch(function () {});
    });
  }

  montarFeed();
})();
