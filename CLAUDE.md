# CLAUDE.md — gestaojoey-saas

## ⚠️ Duas máquinas — sincronizar antes de tudo

O Fred trabalha em duas máquinas (desktop e notebook). ANTES de qualquer leitura ou mudança, rodar git fetch e conferir se o branch local está sincronizado com o origin. Se estiver atrás, avisar o Fred e não começar o trabalho até resolver.

## ⚠️ São QUATRO sites, não três — `sistema-joey` é o que o Fred usa

**`gestao.hamburgueriajoey.com.br` é o endereço do dia a dia do Fred**, e ele NÃO está em
nenhum dos três projetos óbvios. Está num quarto: **`sistema-joey`** (projeto Firebase próprio,
credencial `serviceAccount-sistema-joey.json`).

Em 25/10/2026 isso apareceu do pior jeito: publiquei uma correção nos três sites de sempre,
mandei o Fred conferir e nada tinha mudado para ele. O site dele servia um arquivo de **7 de
outubro** — 18 dias parado. Nada tinha se perdido só porque o `gestao-joey.html` não mudou nesse
intervalo; da próxima teria.

**Publicar no `gestao-joey.html`, no `cardapio.html` ou no `painel.html` exige os QUATRO:**

```
# pedidos-joey  (serviceAccount-pedidos-joey.json)
firebase deploy --only hosting:pedidos-joey,hosting:pedidos-joey-painel --project pedidos-joey
# gestaojoey    (serviceAccount-gestaojoey.json)
firebase deploy --only hosting:gestaojoey-painel --project gestaojoey
# sistema-joey  (serviceAccount-sistema-joey.json)  ← o do Fred
firebase deploy --only hosting:sistema-joey --project sistema-joey
```

**Como o `sistema-joey` está montado:** antes era UM arquivo só — um `index.html` de 3,5 MB (cópia
velha do `gestao-joey.html`) com regra de "tudo cai no index", então até `/icon-192.png` devolvia o
app. Agora ele recebe os arquivos do repositório como os outros, com `"**" → /gestao-joey.html`
no fim das rewrites, para `/` continuar abrindo o sistema como sempre abriu. O `index.html` velho
sai no deploy (ele está na lista de `ignore`).

⚠️ **O tenant é descoberto pelo HOSTNAME**, em `gestao-joey.html`:

```js
const slug = (hostname === 'gestao.hamburgueriajoey.com.br' ||
              hostname === 'sistema-joey.web.app' || …) ? 'joey' : hostname.split('.')[0];
```

Por isso o sistema abre **vazio** (R$ 0,00 em tudo) em qualquer endereço fora dessa lista: em
`gestaojoey-painel.web.app` o slug vira `"gestaojoey-painel"`, uma loja que não existe. **Nunca
peça ao Fred para conferir alguma coisa por um endereço que não esteja nessa lista** — vai parecer
que o sistema quebrou. Se um endereço novo precisar servir o Joey, ele entra NA LISTA primeiro.

Reverter, se um deploy sair ruim: Console → Hosting → histórico de versões → Reverter, **no site
certo** (para o Fred, `sistema-joey`).

⚠️ **Nunca rode deploy a partir do `joey-legado`.** O `gestao.hamburgueriajoey.com.br` hoje serve o
arquivo DESTE repositório. O `gestao-joey.html` do legado parou em 06/10/2026: subir de lá faria o
site do Fred voltar um mês (sem a aba RH, a embalagem do insumo e a correção da Análise).

## ⚠️ A aba 📸 Instagram SUMIU do ar — achado em 01/12/2026; pacote pronto para voltar (+ sub-aba Semana)

A aba Instagram foi publicada em 28/11/2026 00:25 (branch `feat/instagram-auto`, `62119dd`, só local). Em 01/12 o
`painel.html` dos 4 sites estava com sha256 `47ec59e1…` e **zero** menções a "instagram": é o `0d0e316` + a "Comanda
única" (`57c6c63`) — um deploy posterior foi montado em cima da base ANTIGA (`0d0e316`) e apagou a aba sem querer.
O resto do site no ar é igual ao `62119dd` (conferido arquivo por arquivo). As "Etiquetas de validade" (`6f3b995`,
só no `feat/99food`) **não** estão no ar.

- Branch **`feat/instagram-semana`** (no origin; worktree `C:\Users\PC\wt\saas-pauta`) = `62119dd` + Comanda única
  (`d06f18f`) + **sub-aba Semana** (`ad58f6c`): colunas por dia lendo `clientes/joey/instagram_pauta/atual` (o assessor
  mantém — pauta no piloto automático, CLAUDE.md do joey-secretário) + os posts; status por item (👀 pronto · esperando
  OK / ✅ aprovado / 📢 publicado / 🎬 falta gravar com o pedido / ✂️ editando / 📝 com a equipe), miniatura e
  **"✓ Aprovar dia"** com confirmação NA tela: aprova só os posts `aguardando_ok` que o dia MOSTROU, na versão mostrada
  (transação confere `status` e `versao`; refeito depois → "mudou depois que a tela abriu"), com os mesmos campos do
  `_igAprovar` (+ `legenda:''` se faltar — a regra do Firestore exige string). Abre na Semana quando há pauta; sem
  pauta, na Fila como antes. Sem mudança de regras do Firestore (`instagram_pauta` cai na regra genérica de equipe).
  Testes: `node test/instagram-aba.test.js` (44) e `npm test` (26).
- **Pacote**: `C:\Users\PC\wt\deploy-pauta-auto\site` (exportado do `ad58f6c` em **LF** — `core.autocrlf=false`; o
  `entregador.html` vai com os bytes do ar, que diferem do git só no CR) + `Abstante-Regular.ttf`. A pasta `saas\` ao
  lado é uma exportação em CRLF **descartada** — não use. Publicar: `publicar-painel.ps1` (o Fred roda com `!`;
  `-SoConferir` faz só as travas): horário, painel no ar = `47ec59e1…` ou já o novo, e
  `ferramentas\conferir_site.py` confere os 31 arquivos servidos nos 4 sites — só o `painel.html` pode diferir.
- **Lição**: antes de montar pacote de deploy, compare o pacote inteiro com o AR (não com o git) — foi assim que a
  perda da aba apareceu.
- ⚠️ **04/12/2026 ~12:05: o painel no ar MUDOU** — agora é `01a28656…` = o `47ec59e1…` + só a correção da 99 `f478f65`
  (código de entrega aceito arquiva o card). Sem Etiquetas e sem Instagram. Pacote `C:\Users\PC\wt\deploy-99food-codigo`
  (mesmas travas + versão no ar de cada site + `-Voltar`), publicado pelo Fred nos 4 sites e conferido por sha nos 7
  endereços. Antes: pedidos-joey `fd59db1f409538aa`, pedidos-joey-painel `d1f46a3075a1f03b`, gestaojoey-painel
  `47d855c252174b80`, sistema-joey `e8ef9f3a079cfd38`. Depois: `b0df1d39e20281a3`, `514a6d7cdacbca54`, `7482dafe01a8cedc`,
  `97ebde60a9d7c995`. **O pacote do Instagram acima agora PARA na trava** (espera `47ec59e1…`): refazer em cima do
  `feat/instagram-semana` + `git cherry-pick f478f65` (simulado: sem conflito), senão a correção some do ar.
- ⚠️ **05/12/2026: o painel no ar mudou MAIS DUAS VEZES** (conferido em 06/12 ~03:05): 00:05 "senha nos Relatórios"
  (`feat/senha-relatorios`, painel `a5d1061b…`) e 14:20 o ketchup sachê pelo **GitHub Actions** (branch `deploy`, painel
  `34be7ec9…`, também `novo.html`/`cardapio.html`; ver o CLAUDE.md da branch `ci/publicar`). No ar hoje = `01a28656…`
  (com o `f478f65`) + senha nos Relatórios + ketchup. Versões: pedidos-joey `4afc0afe84fb5e83`, pedidos-joey-painel
  `9746947d0ca0236e`, gestaojoey-painel `1dbba3e38a7735b6`, sistema-joey `afcfcfeaa9d47425`. **Pacote de painel parte do
  que está NO AR** (hoje = `origin/deploy:painel.html`), nunca do git. O pacote do Instagram tem que ser refeito em cima
  disso (e do `deploy-backup-manual`, se já tiver saído).
- **Backup manual com login** (fila de 06/12, tarefa 06a): branch `fix/backup-login` (`0ed14b8`, seção própria no
  CLAUDE.md de lá) + pacote `C:\Users\PC\wt\deploy-backup-manual` = function `backupFirestoreManual` + painel no ar
  `34be7ec9…` com o botão novo (`78a524c6…`). Só depois do `deploy-regras-firestore` (a trava confere).
- Versão no ar de um site (só leitura): `firebase hosting:channel:list --site <site> --project <projeto> --json` →
  `release.version.name` do canal `live`. Hora local: `Get-Date` do PowerShell (o `TZ=` do Git Bash dá UTC aqui).

## Cardápio em formato feed — PRINCIPAL do Joey desde 11/11/2026 (23h30)

**No ar:** `hamburgueriajoey.com.br/` (site `pedidos-joey`) serve o `novo.html`. O cardápio antigo
continua inteiro em `/classico` (→ `cardapio.html`). Os outros clientes do SaaS (site
`gestaojoey-painel`, rewrite `**`) seguem no `cardapio.html` — só o Joey mudou.

**Voltar para o antigo (se os clientes estranharem)** — pedido do Fred, tem que ser rápido:
1. Em `firebase.json`, site `pedidos-joey`: rewrite `"/"` de volta para `"/cardapio.html"`.
2. `firebase deploy --only hosting:pedidos-joey --project pedidos-joey` (credencial
   `serviceAccount-pedidos-joey.json`). Ou, sem mexer em código: Console → Hosting → site
   `pedidos-joey` → histórico de versões → reverter para a versão anterior a 11/11 23h30.
3. Tag `cardapio-classico-2026-11-11` marca o commit de antes da troca.

Nada de dados muda entre os dois: os pedidos, o PIX, a fila, "Meus pedidos", mesa (`?mesa=`) e o link
do robô (`?t=`) são o mesmo código — o `novo.html` é o `cardapio.html` + `feed.css` + `feed.js`.

### Como o feed é montado (era a página de teste `/novo`, que continua existindo)

Página de teste do cardápio "rede social" (um prato por tela, abertura com o grafite e o JOEY em LED,
"Ver tudo" com busca, "Combina com" depois de adicionar, lixeira e "Faltou a bebida?" no carrinho).

- `novo.html` é **gerado**: `node scripts/gerar-novo.js` copia o `cardapio.html` inteiro e só
  acrescenta `/feed.css` e `/feed.js`. **Não editar o `novo.html` à mão.** Mudou o `cardapio.html`?
  Rode o script de novo antes do deploy, senão o `/novo` fica com o cardápio velho por baixo.
- O feed é só a VITRINE. Modal do produto (adicionais, grupos), carrinho, checkout, PIX, gravação
  do pedido, "Meus pedidos" e perfil da loja são as funções do próprio cardápio — o `feed.js` só as
  chama e embrulha 7 delas (`renderProducts`, `atualizarStatusLoja`, `renderPecaDeNovo`,
  `updateCartBtn`, `bnavIr`, `addToCartFromModal`, `renderStepCart`) sem mudar o que fazem.
- Tudo no feed é prefixado com `fd`/`#fd` (CSS e ids) para não esbarrar nas classes do cardápio.
- Rewrite `/novo → /novo.html` em `pedidos-joey`, `pedidos-joey-painel` e `gestaojoey-painel`.
- Ordem do feed: categorias de lanche primeiro, o resto na ordem do gestor. Bebidas viram UMA tela em
  lista (`emLista`), com o + direto. A abertura tem um botão grande de busca (abre o "Ver tudo").
- "Combina com": lanche → 1ª porção (prefere "Fritas") + 1ª bebida (prefere "Coca"), na ordem do
  gestor; pizza/massa → só a bebida; nada que já esteja no carrinho.
- Para virar o cardápio principal: trocar o rewrite `/` (e o `**` do gestaojoey-painel) para o
  `novo.html`, ou pôr os dois `<link>/<script>` direto no `cardapio.html`.

## iPhone (até 768px) — no ar desde 09/11/2026

Tudo em dois blocos no `painel.html` e no `gestao-joey.html`: `<style id="mobile-iphone">` (só
regras dentro de `@media (max-width: 768px)`) e `<script id="mobile-iphone-js">` (liga e desliga por
`matchMedia`; no desktop não cria nada). Commits `372b207`, `e4fd82b`, `9ee1349` e `285f799`.
Conferido em WebKit 390, 430 e 1280 (desktop idêntico em layout e pixels); **não** em iPhone real.

- **Painel:** a página rola só no `.main-wrap`. O JS cria as abas do kanban (`#mKanbanTabs`), o menu
  "⋯" (`#mMenuBtn`, abre a `.sidebar`, que some no celular) e o voltar do WhatsApp (`#mWppVoltar`).
- **Gestão:** as grades são inline, então o CSS as reconhece pelo TEXTO do estilo
  (`[style*="2fr 160px 160px auto"]`). ⚠️ **Mudou o `grid-template-columns` inline de uma grade? Confira
  a regra dela no bloco** — sem regra própria, a grade cai no padrão de uma coluna.
- Parte das `.tab-content` é filha direta do `body`, fora do `#appContainer`: a folga de baixo fica
  na `.tab-content`.
- **Botão da IA** (`#jiaFab`): 52px, some com modal ou menu aberto.
- **PWA:** `manifest.json` (painel), `manifest-gestao.json` (gestão) e `apple-touch-icon.png`.
- O `joey-legado` recebeu o mesmo bloco da Gestão (branch `feat/mobile-iphone`), mas não publica.

## Projetos Firebase e deploy das functions

São **dois** projetos, e o `--project` no deploy **não é opcional**:

| Projeto | Nº | O que vive lá |
|---|---|---|
| `gestaojoey` | 372331148907 | Firestore e Storage do SaaS multi-tenant (`clientes/{slug}/…`), Hosting dos painéis. É o **default** do `.firebaserc`. |
| `pedidos-joey` | 908000090595 | As **Cloud Functions deste repo** (`functions/index.js`, us-central1). |

As 8 functions deste repo (`emitirNFCe`, `cancelarNFCe`, `nfceXml`, `nfceDanfe`, `nfceXmlZip`,
`backupFirestoreDaily`, `backupFirestoreManual`, `verificarCarrinhosAbandonados`) estão no
**pedidos-joey**. As do painel admin (`provisionarCliente`, `gerarPixPedido`, `perguntarGestao`…,
southamerica-east1) são de **outro repo** (gestaojoey-admin) e vivem no gestaojoey.

Como o default do `.firebaserc` é `gestaojoey`, um deploy sem `--project` vai pro projeto errado:

```
firebase deploy --only functions:nfceDanfe --project pedidos-joey
```

`--dry-run` valida sem subir nada — serve de conferência antes do deploy de verdade.

### Credencial cross-project (por que o deploy já falhou de uma máquina só)

As functions rodam no pedidos-joey mas leem o Firestore do gestaojoey (`clientes/{slug}/…`) e o
bucket `gestaojoey.firebasestorage.app`. A ponte é o app secundário `gestao`, em `index.js`:

- com `functions/serviceAccount-gestaojoey.json` presente (gitignored — hoje só no desktop) → usa a chave;
- sem o arquivo → cai na credencial do ambiente (ADC) e **grita no log**.

O `require` é condicional, então o deploy **carrega e valida das duas máquinas**. Mas o fallback só
funciona em produção se o IAM do gestaojoey der acesso à conta de serviço de runtime das functions
do pedidos-joey — `908000090595-compute@developer.gserviceaccount.com` (confirmada na aba Segurança
da revisão no Cloud Run; é a conta padrão, compartilhada por todas as functions do projeto):

| Papel | Onde |
|---|---|
| `roles/datastore.user` | projeto `gestaojoey` |
| `roles/storage.objectAdmin` | bucket `gestaojoey.firebasestorage.app` |

Todas as 8 functions dependem desse acesso — inclusive o `verifyIdToken` que autentica as rotas
fiscais. Sem a chave **e** sem os papéis, elas sobem e quebram em runtime, não no deploy.

**Estado em 03/10/2026: papéis concedidos — deploy sai das duas máquinas.** Confirmado em
produção no mesmo dia: a `nfceDanfe` foi deployada de uma máquina sem a chave no diretório (revisão
`nfcedanfe-00002-qet`); o log do boot trouxe o aviso do fallback e a function leu
`clientes/joey/notasFiscais` no gestaojoey normalmente — o aviso diz que o caminho mudou, não que
falhou.

Uma ressalva enquanto durar: **as outras 7 functions ainda rodam a revisão de julho**, com a chave
embutida naquele bundle. Cada uma passa a usar ADC no primeiro redeploy — é aí que o
`storage.objectAdmin` entra em jogo, na `nfceXml`/`nfceXmlZip`, que gravam e leem os XMLs.

## Pedidos do iFood: o painel RESPONDE ao iFood (em produção desde 14/10/2026)

Publicado nos 3 sites do painel em 14/10/2026 ~11:30 (commit `0a336c9`, merge da `ifood-fase2`), depois dos
testes na prévia (confirmar/pronto/despachar, cancelar, auto-aceitar) e de uma regressão de pedido manual
(+ Novo Pedido → entregue sem chamar o iFood). Hoje só a loja de teste do `clienteteste` está ligada.

Pedido com `origem:'ifood'` + `ifoodOrderId` é gravado pelo serviço **joey-ifood** (repo `Fredjoey/joey-ifood`,
Railway, `IFOOD_API` = `https://joey-ifood-production.up.railway.app`). O desenho completo do serviço está no
CLAUDE.md de lá. No painel (`_ehIfood(p)`):

- **Confirmar → Produção / Marcar pronto / Enviar para entrega** (`avancarStatus` → `_avancarIfood`): chama o
  serviço (`/confirmar`, `/pronto`, `/despachar`) com o ID token do login. **Só com o iFood aceitando** o card
  anda (`_aplicarAvanco`, o avanço de sempre); recusa → toast com o erro do iFood e o card FICA. Trava de duplo
  clique em `_ifoodEmAndamento` (selo "⏳ Enviando ao iFood…"). Entrega do iFood / retirada: o serviço não chama
  `dispatch` (a doc proíbe) e devolve `semChamada` — o card anda igual.
- **Cancelar** (`cancelarPedido` → `cancelarIfoodAbrir`): modal próprio `#cancelIfoodModal` com os motivos que o
  iFood devolve (nunca lista fixa). É assíncrono: o card **não** vira cancelado no clique — ganha o selo
  "⏳ Cancelamento pedido ao iFood" e muda quando o CAN chega; CARF → selo vermelho com o motivo.
- **Sem WhatsApp ao cliente** em pedido do iFood (`cliente.tel` é `''`; o telefone do iFood é 0800).
- **Auto-aceitar**: o do painel PULA pedido do iFood — quem auto-aceita é o serviço (confirma no iFood e põe em
  produção com `autoAceito`); o painel só imprime a comanda uma vez ao ver o card chegar assim.
- **Sem eco**: os eventos do iFood mudam o status direto no Firestore; nada disparado por snapshot chama o iFood.
- **Código de entrega (Fase 2b, em produção desde 14/10/2026 ~12:05, commit `68224a4`)** — só pedido iFood
  DELIVERY + `ifoodEntregaPor:'MERCHANT'`:
  - **Painel** (`_ifoodCodigoHtml`/`validarCodigoIfood`): campo "Código de entrega" + "🔑 Validar e entregar" no
    card em **Prontos** (o serviço despacha antes) e em **Saiu para entrega**. O digitado e o foco sobrevivem ao
    re-render (`_ifoodCod`, `_ifoodCodigoRefocar` no fim do `renderKanban`). Erro → toast + linha vermelha no card.
  - **App do motoboy** (`entregador.html`): no pedido iFood de entrega própria o "✅ Entreguei" vira campo +
    "✅ Validar e entregar", com o erro escrito no card (sem `alert`). Chama a mesma rota com o ID token do
    entregador (o joey-ifood aceita o token do `entregadorAuth` só nessa rota, só no pedido atribuído a ele).
    Pedido `pagamento:'ifood'` aparece "📱 Pago no iFood" (antes caía em "Dinheiro · receber"); `credito`/`debito`
    contam como cartão.
  - Quem grava `finalizado` + `entregueEm` é o **serviço** (só se o iFood aceitar) — painel e app só refletem o
    snapshot. O CON chega depois e não muda nada. O "Finalizar pedido" segue só arquivando.
- **Homologação (em produção desde 14/10/2026 ~12:40, commits `6482ad3`…`99be6fa`; ✅ APROVADA 100% em 14/10/2026,
  app "Gestão Joey" — próximos passos no CLAUDE.md do joey-ifood)** — só pedido iFood:
  - **Comanda do iFood** (`gerarHtmlComandaIfood`, no modelo da doc "Detalhes do pedido → Impressão"): os DOIS cupons
    (`gerarHtmlComanda` e `gerarHtmlPedidoProducao`) desviam para ela. Nº iFood, tipo/AGENDADO, 0800 + ID
    (localizador), pedidos na loja, itens com complementos e obs, "Desconto (IFOOD/LOJA)", formas de pagamento
    (online × cobrar na entrega, bandeira, TROCO PARA / LEVAR TROCO), obs do pedido, código de coleta, "Incluir
    CPF/CNPJ na nota fiscal", bloco ENTREGA. Entrega **pelo iFood**: sem endereço e sem CPF (doc: não imprimir
    para parceiro de entrega). Cancelado sai com "PEDIDO CANCELADO · Motivo".
  - **Card e modal** (`_ifoodBadgesHtml`, `_ifoodModalHtml`): agendado, "Pago online · bandeira" / "Cobrar … troco
    p/ … (levar …)", cupom por pagador, CPF/CNPJ (só se for CPF/CNPJ — documento estrangeiro aparece à parte, fora
    da nota), código de coleta, obs do pedido e dos itens, motivo de cancelamento com quem cancelou. Modal sem
    "Trocar forma", "Editar" e "Pedir novamente". NFC-e já abre com o CPF/CNPJ do pedido iFood.
  - **Cancelado pelo iFood não some**: fica no topo de "Em análise" com o motivo até "✓ Ciente"
    (`ifoodCancelamentoVisto`). Na transição para cancelado: toast + som + push; se já estava em preparo e não foi a
    loja que pediu, sai o cupom de cancelado. O "Ciente" NÃO recarrega a página (só grava o campo e redesenha);
    em modo suporte o tenant fica preso à aba (ver CLAUDE.md do gestaojoey-admin, "MODO SUPORTE").
  - **Plataforma de Negociação** (HSD): faixa no topo do Kanban (`#ifoodNegFaixa`, vale p/ pedido já finalizado) +
    modal `#ifoodNegModal` para aceitar (motivos que o iFood mandou) ou recusar (lista da doc). Rotas
    `negociacao-aceitar`/`negociacao-recusar` do joey-ifood. Contraproposta: só pelo Portal do Parceiro.
- Domínio novo servindo o painel → entra também no CORS do joey-ifood (`src/cors.js`), além da chave do Maps.

### "Conectar meu iFood" + motoboy para todos — 🟢 PUBLICADO em 15/10/2026 09:26 (`7f42d4f`, 3 sites)

- **Configurações → "iFood — conectar minha loja"** (`#secaoIfoodConexao`, todos os tenants): o restaurante informa o ID
  da loja no iFood (ou o CNPJ) → o painel grava `config/ifoodConexaoPedido` `{ id, acao: conectar|desconectar|cancelar,
  merchantId, cnpj, por, em }` (`_ifxPedido`); o joey-ifood (`src/conexao.js`) devolve o estado em `config/ifoodConexao`
  (`_ifoodConexaoOuvir`/`_ifxRender`): ⏳ pedido recebido (a equipe pede o acesso) → ⏳ falta você aprovar no Portal do
  Parceiro (passo a passo; "conferimos a cada 15 min") → 🟢 conectado (Desconectar com confirmação dentro do card; loja
  `protegido` — a Joey — não desconecta pelo painel) / ⚠️ erro (loja de outro restaurante, autorização removida…). Fluxo e
  segurança: CLAUDE.md do joey-ifood; fila da equipe: aba iFood do admin. Sem o serviço com `IFOOD_CONEXAO=on` o card só
  mostra "Pedido registrado — aguardando o serviço".
- **Motoboy para todos os tenants** (antes só `joey`): cadastro em Configurações, faixa de plantão, "Atribuir entregador"/
  "trocar", aviso ao motoboy. O aviso usa o template `joey_entrega_motoboy` SÓ na Joey (o template é da conta de WhatsApp
  dela); nos outros vai o texto pelo bot do próprio restaurante. `entregador.html`: fora da Joey o cabeçalho leva o nome
  da loja (`config/loja.nome`) em vez de "Joey Entregas". A rota `/entregador/**` já existia em todos os domínios.
  ⚠️ Abrir o link do motoboy no MESMO domínio (e navegador) em que o painel está logado troca a sessão (o app do motoboy
  faz `signInWithCustomToken`; a sessão do Firebase é por domínio) → o painel desse domínio mostra "Não encontramos um
  restaurante vinculado a esta conta" até entrar de novo. Comportamento antigo (já era assim na Joey).
- Testado em 15/10/2026 na prévia `ifood-fase2` com o `clienteteste` (motoboy cadastrado → atribuído → app do motoboy →
  "Entreguei"; conexão da loja de teste com o joey-ifood LOCAL) — dados de teste apagados. Prints em
  `Desktop/_resumos-claude/2026-10-15_*_ifood-saas*`.
- **Publicado em 15/10/2026 09:26** (merge `ifood-saas` → `master`, fast-forward; `pedidos-joey-painel` + `pedidos-joey`
  no projeto pedidos-joey e `gestaojoey-painel` no gestaojoey), conferido nos 7 domínios (mesmo `painel.html`/`entregador.html`)
  e em produção: Joey com "🟢 Conectado ao iFood … Conexão gerenciada pelo suporte" (sem Desconectar); card no `clienteteste`;
  motoboy no `clienteteste` (atribuir no card em "Prontos" → app "clienteteste · Entregas" → "Entreguei"); pedido manual
  sem chamar o iFood. Antes estava no ar o `1c5e19c` (painel) / `68224a4` (motoboy) — **rollback**: worktree em `1c5e19c` +
  os mesmos `firebase deploy --only hosting:…`, ou Console → Hosting → histórico de versões → Reverter (em cada um dos **4** sites — ver a seção dos quatro sites acima).

### Loja no iFood (módulo Merchant) — código PUBLICADO em 15/10/2026 junto com o pacote SaaS, mas INVISÍVEL (o serviço está com `IFOOD_MERCHANT` desligado)

Status da loja no iFood + pausa + horários, para ter um lugar só (detalhes do serviço: CLAUDE.md do joey-ifood,
"Módulo Merchant"). **Não usa HTTP**: o painel lê `clientes/{slug}/config/ifoodLoja` (o serviço grava) e grava o
comando em `config/ifoodComando` (`_iflComando`); o serviço executa e devolve o resultado no mesmo doc.
- **Só aparece com `config/ifoodLoja.ligado === true`** — tenant sem loja iFood (ou com o módulo desligado no
  serviço) não muda nada. Item "Loja no iFood" na faixa do topo (`#ifoodLojaItem`: 🟢 Online / ⏸️ Pausado até HH:MM
  ou até reabrir / 🌙 Fechado (horário) / 🔴 Offline; "⚠️ sem notícia do serviço" com mais de 5 min sem atualizar) +
  botão (⏸ Pausar abre o modal; ▶️ Retomar se a pausa ativa é nossa). Modal `#ifoodLojaModal`: o que o iFood diz
  (título + validações), pausas (nossa × "feita no iFood (Gestor de Pedidos/Portal)"), Pausar 15/30/60 min/até
  reabrir, Retomar, "Retomar mesmo assim" (tira a pausa externa — confirmação DENTRO do modal, sem `confirm()`), e
  horários do iFood com "Enviar os horários do Gestão Joey…" → prévia dia a dia (diferenças em laranja) →
  "Sobrescrever horários do iFood" (o PUT substitui tudo). `_iflTurnosDoPainel` = a mesma conversão do serviço.
- **Aberto/Fechado das Configurações** (`cfgAberto` → `salvarConfig`): quem leva ao iFood é o SERVIÇO (fechar = pausa
  até reabrir; abrir = tira a pausa). Com loja ligada aparece a nota `#cfgIfoodNota` embaixo do toggle; o painel
  avisa o resultado por toast (`ifoodLoja.toggle`). Com a loja Fechada no painel os botões de pausa ficam travados.
- Testado na prévia `ifood-fase2` com o joey-ifood LOCAL (loja de teste, `clienteteste`) em 14/10/2026: vídeos e prints
  em `Desktop/_resumos-claude/2026-10-14_ifood-merchant-homologacao/`. Na prévia o mapa de "Posição no mapa"
  mostra "Opa! Algo deu errado" (domínio da prévia fora da chave do Maps) — esperado.
- **Publicar** só depois de o módulo Merchant estar homologado e ligado no joey-ifood; antes disso publicar não
  quebra nada (sem `ifoodLoja` o painel não mostra), mas não há o que mostrar.

### Cardápio no iFood (módulo Catalog) — código PUBLICADO em 15/10/2026 junto com o pacote SaaS, mas INVISÍVEL (o serviço está com `IFOOD_CATALOGO` desligado); o preço editável do Gestor de cardápio JÁ VALE para todos

O cardápio do Gestão replicado no iFood com **+20%, para cima no ,90** (configurável), sincronizado sozinho depois do 1º
envio (detalhes do serviço: CLAUDE.md do joey-ifood, "Módulo Catalog"). Mesmo modelo do Merchant: o painel lê
`config/ifoodCatalogo` (o serviço grava) e pede por `config/ifoodCatalogoComando` (`_ifcComando`). Regra em
`config/ifoodPreco` `{ percentual, arredondamento: '90'|'99'|'nenhum' }` — o painel grava direto.
- **Só aparece com `config/ifoodCatalogo.ligado === true`**: item "Cardápio no iFood" na faixa do topo (`#ifoodCardItem`:
  ⏳ ainda não enviado / ✅ sincronizado HH:MM / ⚠️ falha ao sincronizar / ⚠️ item sumiu do iFood / ⚠️ diferente no iFood /
  🔒 confirme a mudança), seção **Configurações → iFood — cardápio** (`#secaoIfoodCardapio`: acréscimo %, arredondamento,
  exemplo ao vivo; com o cardápio já ligado, salvar pede confirmação "muda o preço de N itens e M adicionais no iFood") e
  modal `#ifoodCardModal`: status, **prévia** (tabela item × preço Gestão × preço iFood × ação Criar / Ligar ao existente /
  Atualizar / Igual / Criar de novo / Conflito / Erro; adicionais; "Só no iFood — não mexemos"; "Fora do cardápio") →
  "Confirmar e enviar ao iFood" com progresso; **"No iFood agora"** (releitura do iFood com ✓/⚠️ e a hora); "Não enviados";
  "Apagados no Gestão" com "Apagar do iFood…" (confirmação dentro do modal); trava "Aplicar mesmo assim…"; log.
- `_ifcPreco` = a MESMA conta do serviço (`catalogoRegras.precoIfood`); `_ifcVaiProIfood` = a mesma régua (ativo, não
  só-mesa, nome ≤ 100, preço > 0).
- ⚠️ **Gestor de cardápio: preço EDITÁVEL** (clique no preço → campo → Enter/✓) para item (`recipes/{id}.price`) e
  adicional (`adicionais/{id}.preco`), com a linha no `auditLog` igual à do Sistema Joey (detalhe "… (pelo painel)").
  **Vale para todos os tenants** quando publicar (não depende do iFood). Com o cardápio ligado ao iFood aparece embaixo
  "iFood R$ X" (✓ quando a última releitura do iFood mostra exatamente esse preço).
- Testado na prévia `ifood-fase2` com o joey-ifood LOCAL (loja de teste, `clienteteste`) em 14/10/2026; prints e logs em
  `Desktop/_resumos-claude/2026-10-14_ifood-catalogo-homologacao/`. Publicar só depois de o Catalog estar homologado e
  ligado no joey-ifood (sem `ifoodCatalogo` nada aparece, exceto a edição de preço).

## 5 bugs do painel + testes `npm test` + sidebar ao vivo — 🟢 PUBLICADO em 20/10/2026 15:07 (`2bc52bd`, 3 sites)

Branch `fix/bugs-painel` (`be93e7f`) + merge da `sidebar-status-ao-vivo` (`f28b9e5`, status "Aberto/Fechado" da sidebar
se refaz a cada 60 s e na volta da aba — `_atualizarStatusSidebar`) + `firebase.json` (`2bc52bd`), fast-forward na master.
1. **iFood Pix OFFLINE** (o joey-ifood grava `pagamento:'pix'` só quando o iFood manda cobrar na entrega) travava em
   "Aguardando pagamento Pix". `_pixNaEntrega(p)` = pix && (`pagamentoManual` || `_ehIfood(p)`) → `_pixLockState` destrava,
   "(na entrega)" no card/modal, `pixTarjaHtml` vazio e sem "AUTO + PIX OK" no iFood.
2. **Código de entrega não criava a nota pendente** (quem grava `finalizado` + `ifoodCodigoEntregaValidado` é o joey-ifood,
   não o painel). `_notasDoCodigoDeEntrega()` no snapshot de pedidos: finalizado + código validado nas últimas 24 h →
   `salvarNotaFiscalPedido(p)`, uma vez por sessão (a função não regrava nota que já existe).
3. **Modal de pedido `finalizado` quebrava** (`STATUS_LABELS` sem a chave → `.cls` de undefined). Ganhou "🏁 Finalizado"
   (`.chip-finalizado`), fallback `{label: p.status}` para status desconhecido e sem "Cancelar" em finalizado.
4. **Card e modal do kanban**: todo texto do cliente/plataforma passa por `_esc()`; id em `onclick` por `_wppIdJs`.
5. **App do motoboy**: `pixReceber` (pagamentoManual ou Pix offline do iFood) → "📱 Pix na entrega · receber"; "Pix · pago"
   só para Pix online.
- **Testes**: `npm test` (`node --test "test/*.test.js"`, sem dependências). `test/sandbox.js` roda o maior `<script>` do
  `painel.html`/`entregador.html` num `vm` com DOM e Firebase falsos (o Firestore falso guarda listeners e registra as
  escritas). `test/painel-bugs.test.js`: os 5 bugs + 2 controles — os 5 falham no `3c0d204` e passam no `2bc52bd`.
- Antes × depois com 634 pedidos reais do joey (30 dias, só leitura): comanda e produção iguais; só mudaram os pedidos dos
  bugs (3 iFood Pix offline, 254 modais de finalizado que quebravam, 4 cards no motoboy).
- Prévia com o `clienteteste` (login temporário SÓ no domínio da prévia, pedidos de teste apagados depois): 28/28.
- `firebase.json`: os 3 sites ignoram `.claude/**`, `.firebase/**` e `test/**` — o `.claude/settings.local.json` era público
  (achado de 15/10); agora 404 (pedidos-joey) ou o rewrite do cardápio (gestaojoey-painel).
- O deploy saiu de um **worktree limpo do commit** (arquivos do git em LF + `Abstante-Regular.ttf`, que NÃO é versionada e
  precisa ir junto). **Rollback**: worktree em `3c0d204` + a fonte + os mesmos 2 deploys (`firebase deploy --only
  "hosting:pedidos-joey-painel,hosting:pedidos-joey" --project pedidos-joey` e `firebase deploy --only "hosting:gestaojoey-painel"
  --project gestaojoey`), ou Console → Hosting → Reverter nos 3 sites.
- Os achados que ficaram de fora (aviso ao motoboy, Pix trocado na mão, `esc()` do motoboy, `total` em texto) foram
  corrigidos no mesmo dia — seção abaixo.

## Pix trocado na mão, aviso ao motoboy, escape e valor em texto — 🟢 PUBLICADO em 20/10/2026 19:59 (`95d4407`, 3 sites)

Branch `fix/pagamento-pix-motoboy` (`95d4407`), fast-forward na master.
1. **Pix trocado na mão** (`_aplicarTrocaPagamento`, qualquer sentido): Pix online NÃO pago → a troca apaga `pixStatus` e
   `pixExpira` (e o `agendadoNaoPago`) e para o cronômetro do card (`_pararTimerPix`). Pix pago e `pixId` ficam (o webhook
   ainda acha o pedido se o cliente pagar o QR antigo — aí `pixStatus:'pago'` volta e vale "pago"). `pixTarjaHtml` não mostra
   nada para `_pixNaEntrega` não pago (nem "Gerando PIX..."), e `cancelarPedidoPix` nunca cancela forma trocada /
   `_pixNaEntrega` — cobre os pedidos trocados ANTES da correção, com `pixStatus:'pendente'` gravado. No master antigo o relógio
   do painel CANCELAVA o pedido trocado para "Pix na entrega" quando o QR vencia (reproduzido no sandbox e na prévia).
2. **Aviso de WhatsApp ao motoboy** = `_pagamentoMotoboy(p)` → `{ txt, tpl }`, a MESMA régua do `render()` do
   `entregador.html`: "📱 Pix · pago" (Pix online, ou `pixStatus:'pago'`) · "📱 Pix na entrega · receber R$ X" (trocado na mão /
   Pix offline do iFood) · "💵 Dinheiro · receber R$ X · troco p/ R$ Y (levar R$ Z)" · "💳 Cartão na entrega · receber R$ X ·
   levar maquininha" (cartao/credito/debito) · "📱 Pago no app · não cobrar" (`ifood`). Antes crédito, débito e iFood online
   saíam "Dinheiro — receber" (nos 30 dias: 9 pedidos iFood pagos no app avisados como dinheiro). Pix criado no painel sem
   `pixStatus` continua "Pix · pago" (igual ao app e à comanda).
3. **App do motoboy**: `esc()` escapa `'` e `"`; id/destino dos botões vão em `data-*` e o `onclick` lê `this.dataset`
   (escapar não protege string DENTRO de `onclick` — o navegador desfaz o `&#39;` antes do JS rodar).
4. **Texto do cliente** escapado na comanda (entrega, produção, mesa — a caixa de OBS escapa DEPOIS de completar a linha, a
   largura no papel não muda), na busca, no histórico e na NFC-e (tabela e modal); ids em `onclick` por `_wppIdJs`.
5. **Valor gravado como texto** (`total`/`subtotal`/`taxaEntrega`/`troco`/`desconto.valorAplicado`): `_pedidoLido` converte
   na LEITURA do snapshot ("57,50", "R$ 1.234,56" → número; lixo → 0). O documento no Firestore não muda.
- Testes: `test/pagamento-pix-motoboy.test.js` (9, todos falham no `dc3290f`); `npm test` 16/16.
- Antes × depois com 624 pedidos reais (30 dias, só leitura) em 11 telas: card, modal, comanda, produção, comanda de mesa,
  busca, histórico, NFC-e (tabela/modal, com a nota real) IGUAIS em todos; app do motoboy: só o markup dos botões (texto e
  valores iguais); aviso ao motoboy: só a linha de pagamento. Material em `Desktop/_resumos-claude/2026-10-20_pagamento-pix-motoboy/`.
- Prévia `pix-motoboy` com o `clienteteste` 56/56: troca PELA TELA (Pix → na entrega/dinheiro/débito, dinheiro → Pix) e 6 min
  sem cancelar, com um Pix online de controle que o relógio cancelou; aviso para cada forma; app do motoboy (rota com
  apóstrofo, código, Entreguei); comanda/busca/histórico/NFC-e com `< > & ' "`.
- **Rollback**: worktree em `2bc52bd` + `Abstante-Regular.ttf` + os mesmos 2 deploys, ou Console → Hosting → Reverter nos 3 sites.
- **Fora (de propósito)**: `enviarLocalizacaoPedido('${_esc(p.id)}')` no balão do mapa e `abrirNegociacaoIfood('${_esc(p.id)}')`
  na faixa da negociação (id em `onclick` com `_esc`, que não tira `'` — ids reais são números/uuid); a tela "Trocar forma"
  mostra `#${p.id}` cru; o app do motoboy lê `total` cru (texto → "R$ NaN", não quebra); trocar a forma NÃO cancela o
  pagamento no Mercado Pago (se o cliente pagar o QR antigo, o pedido fica `pixStatus:'pago'` com a forma trocada).

## Pedidos, loja e cardápio da 99Food — branch `feat/99food` (20/10/2026) — ⚠️ NÃO PUBLICADO

Mesmo modelo do iFood: quem fala com a 99 é o joey-ifood (módulo `src/99food/`, tudo DESLIGADO por flag — CLAUDE.md do
joey-ifood, seção "99Food"); o painel chama as rotas `${IFOOD_API}/99food/pedidos/:slug/:id/…` e lê/grava docs em
`config/`. **Sem o módulo ligado nada da 99 aparece** (pedido `origem:'99food'` só existe se o serviço criar; as telas de
loja/cardápio/conexão só aparecem com `config/food99Loja.ligado`, `config/food99Catalogo.ligado`, `config/food99Conexao.disponivel`).
Publicar ANTES de ligar as flags (o app do motoboy antigo mostraria "Dinheiro · receber" em pedido da 99 já pago).
- **Pedido** (`_eh99`, `_ehPlataforma` = iFood ou 99): card com selo 99 #`food99OrderIndex`, prazo de confirmação (5 min,
  `food99ConfirmarAte`), pagamento (pago na 99 / dinheiro ou Pix na entrega a receber), código do entregador/retirada; avançar → `_avancar99` (confirmar/pronto/despachar/entregue no serviço; o card só anda com
  o ok da 99); botão do pronto conforme o tipo (`_99RotuloPronto`: cliente retirou / entregador da 99 retirou / enviar);
  entrega PRÓPRIA com código de entrega (`_99CodigoHtml`, mesmo estado `_ifoodCod`); cancelar pelo modal `#cancel99Modal`
  (motivos da 99); cancelado pela 99 fica no topo até "Ciente" (`food99CancelamentoVisto`); pedido de cancelamento/reembolso
  do cliente → faixa `#food99SolFaixa` + modal `#food99SolModal` (aceitar/recusar com motivo da lista); comanda própria
  `gerarHtmlComanda99` (pedido com entregador da 99 sai sem CPF). Sem WhatsApp, troca de pagamento, editar ou
  "pedir novamente" em pedido de plataforma. Finalizar/arquivar pedido de entrega própria ainda em "entregue" avisa a 99
  antes (`_99EntregueEArquivar`). **Código de entrega aceito NO PAINEL** (`validarCodigo99`) arquiva o card como o Finalizar
  (`_arquivarPedido`, sem chamar `entregue` — a 99 já concluiu; 04/12/2026, antes ficava em "Entregues hoje");
  validado pelo app do motoboy fica verde em "Entregues hoje" até o Finalizar (`test/99food-codigo-arquiva.test.js`).
  Auto-aceitar: o do painel PULA a 99 (quem confirma é o serviço, com o mesmo toggle).
- **Loja na 99** (`#food99LojaItem` + `#food99LojaModal`, `config/food99Comando`): abrir, fechar, pausar 10/20/30 min ou até
  o fim do dia (com motivo), modo ocupado, enviar horários do Gestão — a 99 aceita 1 mudança por minuto (o modal mostra "vai
  à 99 em X s"; comando novo substitui o da fila).
- **Cardápio na 99** (`#food99CardItem` + `#food99CardModal` + Configurações → `#secao99Cardapio`): regra própria em
  `config/precos99` `{ percentual, arredondamento }`, **padrão 0%**, **trava +10%** (contrato da 99; `_f99RegraErro` recusa
  e explica; as regras do Firestore também); `_f99Preco` = a mesma conta do serviço (conferida em 60.018 combinações).
  Prévia → "Enviar à 99" (⚠️ o envio SUBSTITUI o cardápio inteiro da loja na 99) → sincronização sozinha; avisos de foto,
  itens fora, trava de massa. O iFood segue com a regra dele (`config/ifoodPreco`).
- **Conectar meu 99Food** (`#secao99Conexao`, `config/food99ConexaoPedido`): o restaurante informa o ID da loja (só números)
  e autoriza no link da 99; o serviço vê a autorização pelo `getAuthorizedShops` (em até 2 min); a equipe confere (admin
  grava `food99Conexao.equipe`) e o serviço faz o `shopBind` e liga.
- **Motoboy** (`entregador.html`): selo 99Food, "📱 Pago na 99" / "📱 Pix na entrega · receber", código de entrega da 99
  (rota `/99food/…/codigo-entrega`), localizador da 99 (`localizador99Html`).
- **Roteiro de Integração oficial da 99 (22/10/2026)** — o que mudou no painel/motoboy (o serviço: CLAUDE.md do joey-ifood):
  - **Valores** (`_99Valores`, lê `food99Precos` do serviço): card, modal e comanda mostram valor dos itens, entrega, desconto
    da LOJA × desconto da 99 (`🎟️ Desconto: loja … · 99 …`), total, **já pago** e **falta pagar**; modal também "A loja
    recebe" e cada promoção (`food99Promocoes`). Comanda: **order_index da 99 é o número grande** (`99 #37`), o Nº do
    Gestão logo abaixo; nome e endereço em toda entrega (também na da 99 — o roteiro pede); selo `🧪 teste` (`food99Teste`).
  - **Pagamento** (`_99Pagamento`): entrega da 99 é SEMPRE paga (`food99Pagamento.pagoNa99`) — em dinheiro, quem cobra é o
    entregador da 99 (`entregador99Cobra`, só informativo); o "💵 entregador da 99 paga na retirada" + `food99DinheiroRecebido`
    (payConfirm) SAÍRAM. Cobrar = `food99Precos.faltaPagar` (também no aviso ao motoboy `_pagamentoMotoboy` e no app).
  - **Localizador** (`_99Localizador`, só entrega PRÓPRIA): telefone virtual + localizador no card/modal/comanda, link da
    página de entrega da 99 no modal e no app do motoboy. `food99Telefone`/`food99LinkEntrega` não existem mais.
  - **Fluxos**: o painel já seguia confirmar → pronto → (despachar | finish); o despachar agora não chama a 99 (o serviço só
    registra). Retirada com endereço vazio/ausente/nulo não quebra card, modal, comanda nem o app do motoboy.
  - **Loja na 99**: mostra o método de confirmação (`_f99MetodoHtml`, `food99Loja.metodoConfirmacao`; com B-App a loja só
    fica online com o app 99Store aberto).
  - `test/99food-roteiro.test.js` (6 testes; 5 falhavam no código anterior). `npm test` 25/25.
- Conferido num sandbox (Node `vm`, DOM/Firebase simulados): pedidos normais e do iFood renderizam IGUAL ao `master` (card,
  comanda, produção, modal — 79 comparações; motoboy 3 cards); só os da 99 mudam. Não testado em navegador nem com a 99 real.
- **Rebaseada em 20/10/2026** sobre a master com os 5 bugs (o original ficou em `origin/feat/99food-antes-rebase`): card/modal
  da 99 usam `pid`/`_esc` como o resto, "Pix na entrega · receber" do motoboy cobre a 99 pelo `pixReceber`, `pixTarjaHtml`
  ignora `_ehPlataforma`. `npm test` 7/7; o sandbox da 99 só mudou o que é dos bugs (escape do nome, modal de finalizado).
- **20/10/2026 (2º rebase, sobre a master `82e45cc` — Pix trocado na mão/aviso ao motoboy/escape)**; original em
  `origin/feat/99food-antes-rebase-2` (`9049005`):
  - `_notasDoCodigoDeEntrega` olha `ifoodCodigoEntregaValidado || food99CodigoEntregaValidado` → a entrega própria concluída
    pelo código da 99 cria a nota pendente (`test/99food-nota-codigo.test.js`).
  - `_pagamentoMotoboy` (aviso de WhatsApp ao motoboy) conhece a 99: `'99food'` = "📱 Pago no app · não cobrar"; Pix da 99 =
    "Pix na entrega · receber" — antes do ajuste o pedido pago na 99 sairia "Dinheiro · receber" (`test/99food-aviso-motoboy.test.js`).
  - Conflitos resolvidos: `pixReceber` do motoboy (regra nova `pixStatus !== 'pago'` + o Pix da 99), campo do código com
    `data-pid` + botão da 99, `pixTarjaHtml` (`_ehPlataforma` + Pix na entrega), CPF da NFC-e (`_esc` + `_ehPlataforma`).
  - `npm test` 19/19. Antes × depois (original × rebaseada) com 90 pedidos sintéticos da 99 + 624 reais: card, modal, comanda,
    produção, mesa, busca, histórico e NFC-e iguais; só muda a linha de pagamento do aviso ao motoboy e o markup dos botões do app.

## ⚠️ Antes de publicar HTML: `node scripts/checar-blocos.js`

```
node scripts/checar-blocos.js gestao-joey.html painel.html cardapio.html
```

Em 02/11/2026 subiu um `(jaTem ? Number(jaTem.value) || 0)` — **ternário sem o `:`**. A página
inteira parou: "Carregando categorias…" para sempre, nenhuma aba funcionando. Um `SyntaxError`
derruba o **bloco `<script>` inteiro**, não só a função onde está.

**Por que passou:** a conferência era extrair todos os `<script>` inline, **juntar num arquivo
só** e rodar `node --check`. Juntado, o parser NÃO acusa — o primeiro bloco do `gestao-joey.html`
tem 1,4 MB e engole o resto. Reproduzido: o arquivo junto com o bug passa; separado, acusa na linha.
**Nunca mais junte os blocos para checar.**

O script respeita `type="module"` (checa como `.mjs`) e o resto como `.cjs` — checar com a
semântica errada dá erro falso, e erro falso treina a ignorar o verificador.

⚠️ **Sintaxe ok não é página ok.** Variável inexistente, função não definida e ordem de
carregamento só aparecem ABRINDO a página publicada e lendo o console.

## ⚠️ Horário: um dia pode ter MAIS DE UM TURNO (desde 31/10/2026)

O Joey vai abrir no almoço. Antes cada dia tinha um intervalo só, então pôr 11:00–14:00 na
quarta **apagava a noite**.

```js
config/loja.horarios[dow] = {
  ativo: true,
  abre:  '11:00',          // ← espelho do PRIMEIRO turno
  fecha: '14:00',          // ← espelho do PRIMEIRO turno
  turnos: [{ abre: '11:00', fecha: '14:00' }, { abre: '18:30', fecha: '23:00' }],
}
```

**`turnos` é a verdade. `abre`/`fecha` continuam sendo gravados de propósito**, espelhando o
primeiro turno: existem leitores que ainda não conhecem `turnos` (o serviço do iFood, o da 99,
relatórios), e sem o espelho eles quebrariam em vez de só ficarem desatualizados.

Quem lê horário usa `_turnosDoDia(h)` (ou `turnosDoDia`), que devolve `[]` com o dia desligado e
cai no par `abre`/`fecha` quando `turnos` não existe. **Nunca leia `h.abre`/`h.fecha` direto.**
Cópias dessa função — repositórios diferentes, mesma regra:

| Onde | Função |
|---|---|
| `painel.html` | `_turnosDoDia`, `_dentroDoTurno`, `estaAberto`, `_horEdit`/`lerHorariosDias`, `_iflTurnosDoPainel` |
| `cardapio.html` | `_turnosDoDia`, `estaAberto`, `horarioHoje`, `proximoAbertura`, `renderInfoLoja` |
| `joeyapi/src/bot.js` | `turnosDoDia`, `montarHorarioTxt` |
| `joeyapi/src/claudeIA.js` | `_turnosDoDia`, `_contextoTemporal`, `_lojaAbertaAgora` |
| `gestaojoey-admin/functions/index.js` | `_lojaAbertaAgora` |
| `gestaojoey-admin/functions/joeyia.js` | `montarFuncionamento`, `_abertoAgora`, `statusLoja` |
| `joey-secretario/src/gestao/negocio.js` | `turnosDoDia`, `estadoDeHoje`, `abreEm` |

A armadilha que custa dinheiro é a do assessor: `estadoDeHoje` decide se HOJE ainda conta como
dia de venda. Lendo o `fecha` do primeiro turno, às 15h de uma quarta ele daria o dia por
encerrado e jogaria fora a noite inteira — **`fecha` tem que vir do ÚLTIMO turno**.

**Pendente (outro repositório, não está nesta máquina):** `joey-ifood/src/lojaRegras.js`
`turnosDoPainel` e o cálculo de `horariosGestao` da 99 fazem a mesma conversão do lado do
serviço. Enquanto não forem atualizados, o iFood e a 99 recebem **só o primeiro turno** do dia.

## Formas de atendimento liga/desliga (desde 31/10/2026)

`config/loja.modos = { delivery, retirada, local }`. **Campo ausente = LIGADO** — nenhuma loja que
nunca abriu esse modal pode acordar sem delivery.

- Painel: modal "Formas de atendimento" (era "Tempo de entrega"), um toggle por forma. O
  **último ligado não desliga** — para fechar a loja existe o botão Aberto/Fechado.
- `cardapio.html`: `_opcoesEntrega(mesa)` monta o checkout; `_ajustarTipoEntrega` troca o tipo
  quando o escolhido some. Com os três desligados, **mostra os três** — travar o cliente com o
  carrinho pronto e sem botão de finalizar é pior que ignorar a configuração.
- Bot: `_linhasModos` avisa a IA, e **`setTipo` recusa** (`erro: 'modo_desligado'`). O prompt é um
  pedido a um modelo; a trava tem que estar na ferramenta.

## Relatório de Clientes: o 💬 WhatsApp abre a conversa NO PAINEL (desde 29/10/2026)

O botão do Top 10 Clientes era um `<a href="https://wa.me/…" target="_blank">`: tirava o Fred do
relatório e jogava no WhatsApp. Agora é um `<button>` que chama `cliAbrirWpp(tel)`, abre a gaveta
(`abrirWppPanel()`) e seleciona a conversa (`wppSelecionarConv(id)`). Ele continua no painel, com
o relatório atrás.

Não precisa buscar nada: as conversas já estão em `_wppConversas` desde o load da página (o
`onSnapshot` de `clientes/<slug>/conversas` roda sempre, não só com a gaveta aberta).

⚠️ **O casamento telefone → conversa é pelos 8 ÚLTIMOS dígitos** (`_cliConvDoTelefone`), a mesma
regra do `ehDaEquipe` no joeyapi. Comparar a string inteira erra em todos os casos reais: o
relatório mostra `(21) 99983-5738`, e a conversa pode estar gravada como `5521999835738`,
`21999835738` (sem o 55) ou **sob um LID** (`100292435665097`) com o telefone só no campo
`numero` — por isso a busca olha `numero` E, como reserva, o id do documento.

**Cliente sem conversa** (nunca falou com o bot): não há o que abrir. Um `confirm` avisa e oferece
o WhatsApp — em vez de um clique que não faz nada. **Não troque isso por um clique mudo.**

Teste: `node testes/cliente-abrir-conversa.js` (14 verificações, hermético — extrai as funções do
HTML por `vm`).

## Embalagem do insumo — grama para a receita, pote para consultar (desde 27/10/2026)

**Grama/ml é a unidade CERTA para a ficha técnica e a precificação** — ninguém usa "meio pote"
de mostarda num hambúrguer, usa 15 g. Mas **na hora de CONSULTAR preço, grama atrapalha**: o Fred
compra em pote, e pote de Dijon Maille tem **865 g**, não 1 kg. Ele não reconhece "R$ 0,0744/g".

`embalagem: { qtd, nome }` no insumo (`insumos/dados`, no mesmo objeto de `price`/`unit`/`costUnit`).
**`qtd` vem SEMPRE na unidade de custo do insumo** (g, ml ou un) — `_parseEmbalagem` converte kg→g
e L→ml na entrada. É **só lente de leitura**: não entra em conta de receita e não mexe em `price`.
A lista de Insumos passa a mostrar "📦 1 pote = 865 g · R$ 64,40" ao lado do preço por kg.

⚠️ **Não deixa misturar peso com contagem**: `2 kg` num insumo medido em `un` é recusado, e
vice-versa. Sem isso, um erro de digitação viraria preço de insumo silenciosamente.

**O caso que motivou isto, e que vale como alerta:** a nota de 06/10 entrou como
`1,7 kg × R$ 92,20 = R$ 128,80`. **A conta não fecha** — 1,7 × 92,20 = 156,74. Eram **2 potes =
1,730 kg** a R$ 74,45/kg. O R$ 92,20 furado virou o `price` do insumo (0,0922/g), e **toda receita
com Dijon ficou 24% mais cara do que é**. Com a embalagem cadastrada, "1,7 kg" é na hora legível
como **1,97 potes** — quantidade quebrada é sinal de erro.

**Pendente (não feito ainda):** usar a embalagem para CONFERIR nota no lançamento (quantidade que
não é múltiplo da embalagem → alerta) e mostrar o preço por embalagem também na consulta do
assessor (`precoInsumo`, no joey-secretário).

Teste: `node testes/insumo-embalagem.js` (26 verificações, hermético — extrai as funções do HTML
por `vm`, sem navegador).

## Comparativo mês a mês na aba Análise (desde 25/10/2026)

Tabela com **todos os meses de uma vez**, logo acima do gráfico "Faturamento mês a mês" (os dois
são a mesma história: a tabela dá os números, o gráfico dá a forma). **Não obedece ao filtro de
período** — mesma regra do gráfico. A graça é não ter que clicar de um mês pro outro e comparar
de cabeça.

**Por que "dias abertos" é a coluna que importa:** a loja abre de quarta a domingo, então mês não
é mês. Julho/2026 teve **24** dias abertos e junho teve **21**. Pelo total, julho apareceu
**+27,7%** sobre junho; por dia aberto, **+11,7%** — mais da metade da alta era calendário, não
movimento. E o mês em curso parece sempre em queda: em 25/10 outubro estava **−6,2%** no total e
**+9,4%** por dia aberto. O botão "Total do mês / Por dia aberto" é o que desfaz isso; o padrão é
**por dia aberto**.

Como funciona:

- `_anaMesesReais()` faz **uma** busca, em cache (`_anaMesesCache`), e monta
  `{ 'AAAA-MM': { n, v, dias:Set } }`. `fbQueryPedidos` já exclui cancelado.
- ⚠️ O dia sai de **`p.data`** (`DD/MM/AAAA`) via `_compDia`, **não de `p.ts`** — é o mesmo campo
  pelo qual `fbQueryPedidos` filtra. Usar `p.ts` jogaria pedidos da virada para o mês vizinho e a
  contagem de dias não bateria com o faturamento.
- "Dias abertos" = dias DISTINTOS com pedido. Dia sem pedido não conta como aberto, o que é o
  certo para esta conta.
- Variação: sempre contra o mês anterior, no **mesmo modo** da tabela. Mês anterior zerado →
  `—`, nunca `Infinity`.
- O mês corrente leva fundo diferente e o selo "· em curso".

⚠️ **Ao calcular variação, divida os valores CHEIOS, nunca os já arredondados.** 2.263 ÷ 2.025 dá
11,8%; 54318/24 ÷ 42533/21 dá **11,7%**. O teste trava o número certo.

Teste: `node testes/comparativo-mes.js` (13 verificações, com os números reais de mai–out/2026).

## Análise: corrida de recálculo mostrava o período errado (desde 25/10/2026)

**25/10, 00h15.** O Fred abriu a aba Análise, clicou em **"Mês anterior"** e a tela mostrou
faturamento de **R$ 2.259.142,18** — o histórico de 6 anos — com o botão de setembro aceso.
Setembro foi **R$ 41.896,00**. Ele ia pensar em compras do mês em cima daquilo.

**Não era exceção.** O Claude in Chrome rodou `updateAnalysis()` na mão, pôs listener de
`unhandledrejection`, conferiu a aba Network: nada. Tudo 200, `_anaPeriod === 'mesAnt'`, e a
tela trocou certinho. O bug não reproduziu.

**Era CORRIDA.** `updateAnalysis()` é chamada por **dois listeners do Firestore** (`onSnapshot`
de `recipes`, linha ~2278, e de `historicoFaturamento`, ~2354), que disparam sozinhos a
qualquer momento — inclusive no instante do clique. A sequência:

1. Listener dispara o recálculo **B**, que lê `_anaPeriod` = `'todos'` e sai buscar os 4.120 pedidos
2. O dono clica em "Mês anterior" → o botão acende na hora, e começa o recálculo **A** com `'mesAnt'`
3. **A** termina primeiro e pinta setembro
4. **B** termina atrasado e pinta "Tudo" **por cima** — rótulo incluído

O botão continua aceso em "Mês anterior" porque isso é marcado no clique e nenhum recálculo
mexe nele. Daí a tela com botão e números discordando.

**A prova que fechou o caso foi o RÓTULO:** o print dizia *"Todos os relatórios cadastrados +
pedidos reais"*, texto que só é escrito por um cálculo cujo período era `'todos'`. Se fosse
exceção, o rótulo nem teria sido reescrito.

**A trava:** `_anaRun`, um contador de geração. Cada recálculo tira uma senha (`++_anaRun`) e,
**antes de pintar**, confere se ainda é o mais recente — se não for, desiste calado. Há duas
conferências: depois das buscas e depois do `_anaEnsureChart()` (carregar o Chart.js também dá
tempo de chegar outro).

⚠️ **O período é CONGELADO no início** (`const periodo = _anaPeriod`) e usado na conta inteira.
Ler `_anaPeriod` lá embaixo pegava o valor NOVO dentro de uma conta feita com o ANTIGO — é
como o rótulo saía trocado. Se mexer aqui, não volte a ler a global no meio.

Teste: `node testes/analise-corrida.js` (8 verificações, hermético — simula a corrida sem
navegador). Ele **falha com o código antigo**, reproduzindo o print.

**Pendência conhecida (não é o bug, é desperdício):** um clique dispara o cálculo 2 a 3 vezes,
e cada um busca os 4.120 pedidos inteiros antes de filtrar por período.

## Bairro liga/desliga (desde 15/10/2026)

Configurações > Bairros ganhou um toggle por bairro. Pausar tira o bairro do cardápio e do
robô **sem apagar a taxa** — não precisa recadastrar quando voltar a entregar lá.

- `painel.html` → `toggleBairroAtivo(i)` grava `bairros[i].ativo` e salva na hora.
- **Convenção: `ativo !== false` = entregando.** Bairro antigo não tem o campo e continua
  valendo — não existe migração.
- `cardapio.html` → `_bairroOn()`; o `<option>` do bairro pausado vira "sem entrega no
  momento" e fica `disabled`. Quem já tinha endereço salvo naquele bairro vê um aviso
  (`_bairroSalvoPausado`) em vez de descobrir só no fim.
- ⚠️ **Trava no envio**: mesmo que o `<option>` seja burlado, o pedido não passa. O `<select>`
  é editável pelo DevTools — não tire essa checagem achando que o `disabled` basta.
- Lado do bot: `joeyapi/src/claudeIA.js` (ver o CLAUDE.md de lá).

## Sugestão da noite (desde 15/10/2026)

Pedido da Isabela: o robô abria toda conversa com "vai de x-salada de novo?" e ficou
repetitivo. Agora a loja escreve o que quer oferecer naquela noite.

- Campo em **Robô > 🧠 Atendente Inteligente**, logo abaixo de "Aviso do momento".
- Grava em `clientes/<slug>/config/iaInstrucoes.sugestaoNoite = { texto, data }`.
- `data` é o DIA em que o texto foi escrito (`_hojeISOSP()`, fuso −3). O bot só usa se for
  hoje — **é isso que impede a promoção de quinta de continuar sendo oferecida na sexta.**
- ⚠️ `_sugPayload()` só re-carimba a data **se o TEXTO mudar**. Salvar o atendente por outro
  motivo (tom de voz, regras) NÃO renova a sugestão. Se mexer aqui, preserve esse detalhe:
  sem ele, qualquer save vira "sugestão de hoje" e a validade por dia deixa de existir.
- `_iaSugStatus()` mostra "escrita hoje" / "ainda não salva" / "expirou";
  `limparSugestaoNoite()` esvazia o campo (ainda precisa salvar).
- Lado do bot: `joeyapi/src/atendimentoV2.js` (ver o CLAUDE.md de lá).

## Extrato bancário (⑧ da aba Financeiro do gestao-joey.html) — **só o tenant joey**

Feature **em construção**, travada no slug `joey`: outro tenant não vê a seção, nem o upload, nem a conciliação. **Não altera o cálculo do lucro** — é conferência entre extrato e compras lançadas.

A seção segue o filtro de período que a aba Financeiro já tem (`_finPeriodRange`) — **não criar um segundo controle de data**. Renderiza no fim de `_finUpdate`, no mesmo padrão das outras: `<div class="section-title">` + `<div id="...Container">`.

Lembre que `gestao-joey.html` existe em **duas cópias** que precisam ficar idênticas (ver [gestao-joey dual deploy]) e que ele **não carrega o SDK de Storage** hoje — só `firebase-app`, `firestore` e `auth`.

O resto (regras de Storage, parser, Cloud Functions, `external_reference`) está documentado no `CLAUDE.md` do **gestaojoey-admin**.

## Jogo da cobrinha — REMOVIDO em 08/10/2026

O "🐍 Joga enquanto espera" (tela de pedido confirmado do cardápio, só joey, desde 25/06) saiu: JS, CSS, overlay
`#gameOverlay`, botão e o campo "Frase do prêmio do jogo" do painel (~308 linhas do `cardapio.html`, ~9% do arquivo).

- **Motivo (medido em 08/10):** ~3% de adesão — 6/9/7 jogadores com recorde em jul/ago/set contra ~250 clientes/mês do
  cardápio; 21 jogadores distintos em 3 meses; 1 único voltou em outro mês. Nenhum prêmio registrado no sistema.
- **Dados preservados:** `clientes/joey/ranking_cobrinha` (34 docs, jun–out) NÃO foi apagada. `config/loja.premioJogo`
  também fica — sem tela, mas na lista de preservação do `salvarConfig` (o set total apagaria).
- **Regra do Firestore mantida** (`gestaojoey-admin/firestore.rules`, com comentário): removê-la é mudança de segurança,
  a fazer separado. Sem o jogo, nada mais grava lá.
- Os botões da tela de confirmado já eram de largura total, empilhados — sem o do jogo não sobrou vão.

## Mapas do painel — Google Maps JS (desde 03/10/2026)

Os 3 mapas do `painel.html` (mapa de pedidos, posição da loja em Configurações, portaria do bairro) usam
**Google Maps JavaScript API**. Antes era Leaflet + fundo do CARTO, que passou a exigir chave e mostrava
"API KEY REQUIRED" em cada tile. Só a equipe vê mapa — cardápio e página do entregador não têm (o entregador
abre a rota por link do Google Maps/Waze, sem custo de API).

- **Chave de NAVEGADOR** (`GMAPS_KEY`, no próprio `painel.html`): projeto `joey-secretario`, restrita à Maps
  JavaScript API e aos **9 referenciadores** que servem o painel:
  ```
  https://*.gestaojoey.com.br/*                  (inclui app.gestaojoey.com.br, que o joey-app abre)
  https://hamburgueriajoey.com.br/*
  https://pedidos.hamburgueriajoey.com.br/*      (faltou na 1ª lista — o mapa não abria nele; adicionado em 03/10)
  https://pedidos-joey.web.app/*
  https://pedidos-joey.firebaseapp.com/*
  https://pedidos-joey-painel.web.app/*
  https://pedidos-joey-painel.firebaseapp.com/*
  https://gestaojoey-painel.web.app/*
  https://gestaojoey-painel.firebaseapp.com/*
  ```
  ⚠️ Domínio novo servindo o painel → incluir no console da chave, senão o mapa não abre ali (sem erro no resto
  da tela). Foi o que aconteceu com o `pedidos.hamburgueriajoey.com.br`: a lista inicial saiu de uma varredura
  dos domínios conhecidos e ele não estava nela.
  **Não é a chave do Geocoding** (essa é de servidor, segredo do `gestaojoey`).
- **Map ID** `GMAPS_MAP_ID` (Rasterização): estilo escuro no slot "Modo escuro" → o mapa é criado com
  `colorScheme: DARK`; sem isso abre claro.
- Marcadores: `AdvancedMarkerElement`. ⚠️ Clique só com `gmpClickable: true` + evento `gmp-click` —
  `addListener('click')` não torna o marcador clicável (3.66). Arrasto: `gmpDraggable` + `dragend`.
- Custo: 1 map load por `new Map`; cada mapa é criado **uma vez por sessão** e reaproveitado (o snapshot dos
  pedidos redesenha os marcadores, não o mapa). Uso estimado bem abaixo dos 10 mil grátis/mês.

## Motoboy de plantão no dia (desde 04/10/2026)

`ativo` (cadastro) = trabalha aqui; inativo some de tudo. **Plantão** = quem está trabalhando HOJE: campo
`motoboys/{id}.plantaoEm` (ms), que vale só no **dia de trabalho** corrente — das **05:00 às 05:00** de SP
(`_inicioDiaTrabalho`). Ninguém zera nada: a marcação de ontem fica antes das 05:00 de hoje e deixa de contar.
Corte às 05:00 para uma entrega depois da meia-noite não tirar o motoboy do plantão no meio do turno.

- Faixa `#plantaoBar` no topo do kanban (todos os tenants desde 15/10/2026 — publicado; antes só joey): um chip por motoboy ativo, toque liga/desliga
  (`togglePlantao`). Sem ninguém marcado, ela fica laranja e pergunta "Quem está de plantão hoje?".
- "Atribuir entregador" e "trocar" (`_mbOpts`) mostram **só quem está de plantão**. Ninguém marcado →
  mostram todos os ativos com o aviso "escolher já marca", e `atribuirMotoboy` grava o `plantaoEm` de quem
  foi escolhido (decisão do Fred: não travar o atendimento por esquecimento).
- Painel aberto de um dia para o outro: um relógio de 60 s refaz a faixa e as listas na virada das 05:00.

## ⚠️ Mesas: o PEDIDO é a fonte única (desde 04/10/2026)

O item de mesa existe **só na coleção `pedidos`**. O doc `mesas/{id}` guarda só **estado**: `status` e `conta`
(`pagamentos`, `itensPagos`, `divisao`). Os campos `comandas`, `pedidos` (lista) e `total` não são mais
gravados nem lidos (a migração de 04/10 tirou dos 15 docs).

- **Por quê**: o lançamento do salão (`confirmarPedidoMesa`) gravava os itens como comanda no doc da mesa E
  como pedido; o QR do cardápio (`atualizarMesaComPedido`) copiava para a lista `pedidos` do doc. A conta
  (`_comandasDaMesa`) somava as duas cópias — premissa errada no comentário "as fontes são disjuntas". Mesa 7
  em 04/10: Heineken 2×. Auditoria de 125 dias: 3 contas com pedido inteiro cobrado duas vezes (R$ 112;
  teto R$ 601) e ~R$ 3.600 cobrados em comanda que nunca virou pedido (fora do faturamento/DRE).
- **Quem grava**: salão → só o pedido (+ `status:'ocupada'` na mesa); cardápio QR → só `status:'ocupada'`;
  garçom → só o pedido. Cancelar pedido e "Fechar conta" zeram a mesa para `{status:'livre'[, conta]}`.
- **Quem lê**: card do salão, "🧾 Conta", conferência (painel), app do garçom (`garcom.html`) e a Joey IA
  (`statusMesas`/`consumoMesa`, gestaojoey-admin) — todos pelos pedidos ativos da mesa, com a regra
  `_pedidosDaMesa` (id do cadastro, número, ou `mesa-<n>`). Item pago continua `ped-<id>#<idx>`.
- **Trava de duplo clique** em `confirmarPedidoMesa` (`_pedidoMesaEnviando` + botão desabilitado), o mesmo
  padrão do `contaFechar` (`_mesasFechando`). Falha ao lançar não grava nada; o carrinho fica para tentar de novo.
- Removido o código morto que ainda gravava comanda (sem nenhum chamador): editar/cancelar/imprimir comanda,
  remover pedido da mesa, o modal antigo de fechar conta e o "dividir conta" antigo.
- **Mesa 1 — corrigido em 07/10/2026.** Recadastrada em 19/05 com id aleatório `cTllcOFyh3ZLCcxZ18Q4` (o "Nova mesa"
  usava `.add()`); o QR impresso, de quando era `mesa-1`, grava `mesa:"1"` → o salão nunca casava e 53 pedidos do QR
  (R$ 2.284, 26/06 a 03/10) ficaram em "entregue". Correção por script, nesta ordem: os 53 → `finalizado` +
  `arquivado` com `finalizadoPor:'correcao-mesa1'` (sem fechamento: pagos no salão, forma não registrada; já estavam
  no faturamento) → cadastro virou `mesas-config/mesa-1` (`recadastradaDe`) → as 17 vendas e 1 fechamento com o id
  antigo foram para `mesa:'mesa-1'` (`mesaAntes`). `mesas/cTllcOFyh3ZLCcxZ18Q4` (livre, conta vazia) ficou órfão.
  ⚠️ A ordem importa: casar a mesa antes de finalizar faria os 53 aparecerem como conta aberta.
- **"Nova mesa" grava `mesa-<n>`** (`_mesaNovoId`), nunca id aleatório: "Mesa 8" → `mesa-8`; outro nome (ou número
  tomado) → o próximo `n` livre no cadastro E sem pedido no histórico (não herdar vendas de mesa apagada).

## ⚠️ Inbox: TODO texto de fora passa por `_esc()` (desde 04/10/2026)

Mensagem (cliente, IA, atendente), nome do contato (o `pushName` que o CLIENTE escolhe) e "última mensagem"
entravam crus no `innerHTML` do inbox: um cliente podia mandar `<img src=x onerror=…>` e o código rodava no
navegador de quem atende, logado como admin. Medido num harness com as funções reais: **6 execuções antes, 0
depois**. Regra: no inbox, nada vindo do Firestore entra em HTML sem `_esc()`; id em `onclick` passa por
`_wppIdJs` (só `[\w@.-]`). Nenhuma das 11.636 mensagens gravadas tinha HTML — o escape não muda nada visível.
Card e modal do kanban escapam desde 20/10/2026 (seção dos 5 bugs). ⚠️ **Ainda há texto do cliente cru** na
comanda/impressão (`obs` dos itens, `ref` do endereço — aberta com `window.open('')` na MESMA origem do painel), na
tabela do histórico/NFC-e e na busca (ids crus em `onclick`) — varredura dedicada pendente.

## Faixa de espera — botão "✓ já resolvi" (desde 10/10/2026)
Cada linha da faixa vermelha tem um **✓** que tira aquela espera da tela. Grava
`esperaResolvidaEm` na conversa; `_esperaDaConversa` ignora espera que começou ANTES dessa marca.
Vale para os dois tipos (transferência e aviso da IA).

Por que foi preciso: a regra automática só fecha a espera quando uma PESSOA escreve ao cliente. Mas
há caso em que o assunto morre sem ninguém precisar escrever — Juliana, 10/10: a IA transferiu às
22:13 ("já chamei alguém da equipe") e o pedido #36144 saiu confirmado às 22:14. A Isabela viu que
estava resolvido e não tinha como dizer isso; a faixa ficou. Pedido dela.

- Não escreve ao cliente, não devolve a conversa ao bot, não apaga o alerta — só registra o instante.
  O histórico fica no Firestore para auditoria.
- Espera NOVA (transferência ou aviso depois da marca) volta a aparecer normalmente.
- Some da tela na hora; se a gravação falhar, a faixa VOLTA e avisa — nunca some em silêncio.
- ⚠️ Mensagem automática NÃO resolve sozinha: o cliente ouviu "já chamei alguém" e pode estar
  esperando uma pessoa de verdade. Quem decide que acabou é a equipe, clicando.

## Áudio do cliente no inbox — selo "🎤 áudio" (desde 10/10/2026)
Nota de voz do cliente chega TRANSCRITA (joeyapi/`src/transcrever.js`, Whisper). A mensagem grava
`audio: true`, e o balão mostra o selo `🎤 áudio` (`.wpp-audio-tag`) acima do texto.

Por que o selo importa: o texto no balão NÃO é o que o cliente digitou — é o que a máquina ouviu.
Transcrição erra número ("dois" → "doze") e nome parecido, e a IA já respondeu com base nela. Quem
atende precisa saber que está lendo uma leitura, não a palavra do cliente.

Antes de 10/10 o áudio nem chegava aqui: o bot ignorava em silêncio (caso Marcia, 10/10).

## Mensagens automáticas no inbox — "🤖 Automático" (desde 04/10/2026)

Confirmado (+ resumo), saiu para entrega, pronto para retirada, cancelado, Pix novo, parabéns, o aviso ao motoboy
e a localização passam `registrar: { tipo, pedidoId, nome }` ao `/send` (`enviarWhatsAppBot`, `_botSend` direto e
`/send-location`), e o joeyapi grava na conversa como `autor:'sistema'` (desenho completo no CLAUDE.md do joeyapi).

- Bolha própria (`_wppBolhaAuto`): cinza tracejada, etiqueta "🤖 Automático · Pedido confirmado #36001", texto
  escapado, e o que vem depois da 1ª linha em branco (o resumo do pedido) **recolhido** em "ver resumo".
- Não marca a conversa como não lida (`_wppChaveVista` ignora as automáticas) e não toca som.
- O prazo da trava de "humano" é **15 min** desde 08/10 (era 30; 6h antes de 04/10) e não conta automática como equipe.

## Inbox: "equipe atendendo" no cabeçalho + bolha de campanha (desde 07/10/2026)

- Conversa em `status:'humano'` (v2): o aviso longo que ficava DENTRO da conversa (`#wppAviso`) saiu. O cabeçalho mostra
  "👤 Equipe atendendo · IA responde se o cliente escrever após HH:MM" (15 min depois da última mensagem da equipe) e, passado
  o horário, "· IA responde na próxima mensagem do cliente"; a explicação inteira fica no `title`. O `#wppAviso` só aparece
  para a pausa antiga (`pausaIaAte`), numa linha com "Retomar agora".
- ⚠️ **A IA não volta sozinha no horário**: o joeyapi só solta a trava quando chega mensagem do cliente
  (`liberaPorInatividade`). O 1º rótulo ("IA volta após HH:MM") passava a ideia contrária — Gabriela, 07/10.
- **Prazo único `IA_LIBERA_MS` = 15 min** (08/10/2026), o MESMO do joeyapi (`HUMANO_LIBERA_MS`) — mudou lá, muda aqui.
  `_wppLiberaTs(c)` é a única conta (cabeçalho e lista): última mensagem DA EQUIPE + prazo (sem nenhuma — "Assumir"
  sem escrever — a última que saiu da loja, como o servidor). Não usa `humanoEm`: o "Assumir" não grava.
- Selo da lista: passado o prazo, conversa `humano` mostra **"Bot"** (igual ao das outras, mesmo estilo; o "na próxima" fica só no cabeçalho) em vez de "Humano" — o `status` no banco
  só muda quando o cliente escreve (Larissa/Polly/Eliane, 08/10: "Humano" horas depois). A lista se refaz sozinha no
  próximo vencimento. "Aguardando" não muda. O job agendado que devolvia ao bot NÃO volta (gestaojoey-admin, 04/10).
- **`_wppHumanoAtivo(c)` é o ÚNICO intérprete de `status:'humano'` na tela** (humano E dentro do prazo): selo, badge do
  botão do WhatsApp (`_wppTemNaoLida`) e título da aba (`_wppAtualizarTitulo`). Badge e título também se refazem no vencimento.
  Exceção de propósito: o cabeçalho da conversa aberta lê o status cru e explica ("IA responde na próxima…"), e o botão
  "Devolver ao bot" segue valendo ali. 08/10: o badge mostrava 4 conversas que a lista já mostrava como Bot.
- Selo "⚠ Atenção" da lista: segue a regra da faixa (`_esperaDaConversa`) — some quando a equipe responde depois do
  `alertaEquipe` ou no fim do turno. Antes só saía com "Resolvido" (Beatriz, 07/10: atendida em 9 s, selo aceso 2 h).
  O banner "A IA pediu atenção" dentro da conversa usa a MESMA regra da faixa (`_wppHumanoDepois`): some quando
  alguém da equipe responde, sem precisar de "Resolvido" — ou quando o fato muda (abaixo). Antes olhava só o fato,
  e por isso ficava aceso depois de a equipe já ter resolvido (Larissa, 08/10: respondida 21:11-21:13, aviso vivo
  às 21:41). Cuidado: o caso `saiu` só se resolve pelo fato com `finalizado`, e o botão "Entreguei" do motoboy não
  é usado na prática — então, para esse caso, quem apaga o aviso é a resposta da equipe.
- **Aviso resolvido pelo fato** (`_wppAlertaResolvidoPeloFato`, PORTADA de joeyapi `alertaEquipe.alertaResolvidoPeloFato`):
  aviso da IA com `alertaEquipe.{pedidoId, caso}` some do banner, do selo e da faixa quando o pedido anda
  (`naoSaiu` → saiu/pronto p/ retirada/cancelado; `saiu` → finalizado/cancelado), pela automática na conversa ou pelo
  pedido em `pedidos` (já em memória). Caso Yasmim, 07/10: "ainda não saiu" na tela com o "saiu para entrega" logo abaixo.
- Campanha do celular (joeyapi `src/campanha.js`: mesmo conteúdo para 3+ contatos em 10 min) chega como `autor:'sistema'`,
  `auto.tipo:'campanha'` → bolha "📣 Campanha · não trava a IA". Não trava a IA nem conta como resposta à faixa abaixo.

## Faixa "cliente esperando a equipe" (desde 04/10/2026)

Nível 1 do alerta de conversa sem resposta (o nível 2, WhatsApp aos 5 min, é do joeyapi — `src/alertaEquipe.js`, com o
desenho completo no CLAUDE.md de lá). Caso: sábado 03/10, quatro clientes ouviram "já chamei a equipe" e ninguém respondeu.

- `_esperaDaConversa(conv)` — **portada** do `esperaDaConversa` do joeyapi; mudou lá, muda aqui. Espera = `aguardandoDesde`
  (a IA transferiu) ou `alertaEquipe.em` (a IA avisou sem transferir) sem mensagem `autor:'humano'` depois. Termina com
  resposta humana, "Devolver ao bot" ou "resolvido"; **não** termina quando a IA volta sozinha; **some no fim do turno,
  às 23:50 de SP** (`_esperaCorteDoTurno`) — espera de um turno que acabou não aparece no seguinte (em 04/10 de madrugada
  a faixa mostrava os 5 avisos de sábado, o mais antigo com 332 min).
- Aos **2 min**: `#esperaFaixa`, fixa no topo (z-index 1000, acima do painel do WhatsApp, abaixo dos modais), visível em
  qualquer aba. 1 cliente → nome, tempo e a última mensagem dele + [Abrir]; vários → contagem + [Ver ▾] com a lista.
  [Abrir] = `abrirWppPanel()` + `wppSelecionarConv(id)`. Recalcula a cada 15s em memória (nenhuma leitura nova).
- **Som**: um toque curto, diferente do de mensagem nova, **uma vez por espera**. Esperas já vencidas quando o painel abre
  não tocam (a faixa já está na tela).
- Abrir uma conversa grava `vistaEquipeEm` — é o que cancela o WhatsApp dos 5 min. A faixa continua até alguém RESPONDER.
- `config/loja.equipeAlertas` (`[{nome, tel}]`) — quem recebe o WhatsApp; sem tela de edição; está na lista de preservação
  do `salvarConfig`.

## "📍 Enviar localização" no balão do pedido (desde 03/10/2026)

No mapa de pedidos, o balão de cada pino tem botões que mandam a **localização nativa do WhatsApp** (a bolha com
mapa, via joeyapi `POST /send-location`, autenticado com o ID token do login) — `enviarLocalizacaoPedido()`:

- **ao motoboy atribuído** (só aparece com `entregadorId`; telefone lido de `motoboys/{id}.telefone`);
- **a cada pessoa de `config/loja.equipeLocalizacao`** — lista `[{ nome, tel }]`, hoje Fred (5521999981727) e
  Isabela (5521972116397), gravada direto no Firestore em 03/10. Não tem tela de edição: trocar/adicionar
  alguém é editar esse campo. ⚠️ O `salvarConfig` reescreve o doc inteiro — o campo está na lista de
  preservação; campo novo em `config/loja` precisa entrar lá também, senão o primeiro "Salvar" o apaga.
- Coordenada: **GPS do cliente → geocodificação**, a mesma do pino. Fora do GPS, precisão `aproximado`/`bairro`
  vai escrita no próprio nome do lugar ("(local aproximado)", "(portão do condomínio, não a casa)"); o nome é
  "Pedido #ID — Cliente" e o endereço "rua, nº · bairro (ref: …)".

## GPS do cliente no pedido (desde 03/10/2026)

No cardápio, em delivery, o botão **"📍 Estou no local — usar minha localização"** (em destaque, opcional) manda a
coordenada do celular JUNTO com o endereço digitado — não o substitui. Campos de topo **próprios** no pedido:
`gpsLat`, `gpsLng`, `gpsPrecisaoM`, `gpsEm` — nunca os `geo*`, que são da geocodificação do endereço.

- Descarta precisão pior que **100 m** (computador localiza por IP) e ponto a mais de **10 km** da loja (cliente não
  está no local). Negou/falhou/demorou → pedido segue normal, sem coordenada.
- A coordenada vive só em `_gpsEntrega`, para ESTE pedido — fora do `clienteData`, que vai pro localStorage e é
  reusado no próximo pedido.
- **Prioridade:** entregador (`destinoRota`) e mapa do painel usam GPS → geocodificação exata → texto. O entregador
  vê "📡 Localização enviada pelo cliente"; no mapa o pino tem anel azul e avisa quando o endereço geocodificado
  fica a mais de **300 m** do GPS.
- **Privacidade:** é a casa do cliente ao metro. O assessor (joey-secretário) só mostra `gps*` no nível
  `endereco` — a projeção de pedido de lá virou lista do que PODE sair (03/10). A Joey IA já projetava.

## Previsão automática do delivery (nov/2026)

**Enxurrada (13/11/2026)** — 4+ pedidos de delivery/retirada (sem mesa/salão/cancelado/agendado) chegando em
15 min → aviso único no painel ("🔥 N pedidos nos últimos 15 min — cozinha, se organiza!") e rótulo laranja na faixa
de tempo (`ENXURRADA`, `enxurrada()` no `painel.html`). **Só para a equipe: a previsão do cliente não muda.**
Travar o ritmo no pico / somar +5 min foi feito, testado e **descartado pelo Fred** (tempo maior na tela poderia
afastar pedido). Testes: `testes/previsao-tempo.js`.

Pedido do Fred: o tempo do delivery sair da fila real da cozinha, e o robô responder "vai demorar?" com isso.
Tudo em `painel.html`, bloco "Previsão automática do delivery"; testes em `testes/previsao-tempo.js`.

- **Conta** (calibrada em 513 deliveries de 19h em diante, 09/10–08/11): `27 + 4,2 × fila` (metade do passo acima
  de 10) + trajeto pela distância + 5 min de margem; a faixa TERMINA nesse número. Fila = delivery/retirada em
  análise ou produção — **mesa fora** (o "pronto" da mesa é marcado no fechamento da conta).
- **Ritmo da noite**: deliveries que saíram na última hora contra a conta base; só BAIXA o tempo.
- **Quem calcula é o painel** (só ele vê os pedidos) e publica em `config/loja.tempoAuto` — inclusive
  `pedidos: { id: { naFrente, chegaEm } }` para o robô. config/loja é PÚBLICO: nada de cliente nesse mapa.
  Publicação com mais de `validadeMin` (10) volta para o tempo digitado — painel fechado nunca congela número.
- **Promessa gravada no pedido** (`previsao: { de, ate, base, auto }`): o cardápio grava ao criar; o painel grava
  ao confirmar se faltar. Mensagem de confirmado, comanda e cronômetro do card usam ela.
- **Aviso de atraso** (`avisoAtraso` no pedido): uma vez por pedido, reservado por transação (vários painéis
  abertos), quando a chegada prevista passa da promessa por mais de 5 min.
- **Desligado = como antes**, em tudo: `tempoAutoCfg.ativo` falso (padrão) ou ⏸ Manual no topo do painel.
- `TEMPO_AUTO_PADRAO`, `_hhmmParaMin`, `tempoAutoCfg`, `_minDoDiaSP`, `tempoDeliveryAgora` têm **cópias idênticas**
  no `cardapio.html` e no `joeyapi/src/tempoEntrega.js` — os testes dos dois repos conferem.
