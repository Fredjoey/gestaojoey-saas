// salvarConfig reescreve config/loja inteiro (set sem merge): campo que não está na lista de preservação some a cada
// "Salvar" / Aberto-Fechado. 13/12/2026: o "Tocar aleatório" da música (playlistShuffle, gravado pelo admin) sumia e o
// cardápio voltava a começar sempre pela 1ª música. Roda com `npm test`, sem rede.
const test = require('node:test');
const assert = require('node:assert/strict');
const { carregar } = require('./sandbox');

function salvarCom(extra) {
  const a = carregar('painel.html');
  a.rodar("slug = 'teste'");
  a.ctx.__extra = extra;
  a.rodar("config = Object.assign({ bairros: [], horarios: {} }, __extra)");
  try { a.rodar('salvarConfig()'); } catch (e) { /* telas ausentes no sandbox não importam: o set já saiu */ }
  const sets = a.fs.escritas.filter((w) => w.op === 'set' && /config\/loja$/.test(w.path));
  assert.ok(sets.length, 'salvarConfig não gravou config/loja');
  return sets[sets.length - 1].data;
}

test('salvarConfig preserva o "Tocar aleatório" da música (playlistShuffle)', () => {
  const d = salvarCom({ playlistMusica: 'PLabc', playlistShuffle: true });
  assert.equal(d.playlistMusica, 'PLabc');
  assert.equal(d.playlistShuffle, true);
});

test('salvarConfig: shuffle desligado continua desligado; nunca configurado continua ausente', () => {
  assert.equal(salvarCom({ playlistMusica: 'PLabc', playlistShuffle: false }).playlistShuffle, false);
  assert.equal('playlistShuffle' in salvarCom({ playlistMusica: 'PLabc' }), false);
});
