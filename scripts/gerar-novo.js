// Gera o novo.html (cardápio em formato feed, servido em /novo) a partir do cardapio.html.
// O novo.html é o cardapio.html INTEIRO + feed.css + feed.js — dados, carrinho, checkout, PIX e
// gravação do pedido são exatamente os do cardápio. Rodar de novo sempre que o cardapio.html mudar:
//   node scripts/gerar-novo.js
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(raiz, 'cardapio.html'), 'utf8');
const marca = '<!-- GERADO por scripts/gerar-novo.js a partir do cardapio.html — não editar à mão -->';
const cabeca = '<meta name="robots" content="noindex">\n<link rel="stylesheet" href="/feed.css">\n</head>';
const pe = '<script src="/feed.js"></script>\n</body>';
if (html.split('</head>').length !== 2 || html.split('</body>').length !== 2) {
  throw new Error('cardapio.html deveria ter exatamente um </head> e um </body>');
}
html = html.replace('</head>', cabeca).replace('</body>', pe);
html = html.replace(/^(\uFEFF?<!DOCTYPE html>)/i, '$1\n' + marca);
fs.writeFileSync(path.join(raiz, 'novo.html'), html);
console.log('novo.html gerado (' + html.length + ' bytes)');
