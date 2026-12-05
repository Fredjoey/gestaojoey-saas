// Publica arquivos do repo POR CIMA da versão NO AR de cada site (Firebase Hosting API):
// clona a versão live, troca só os arquivos pedidos e solta. O resto do site fica byte a byte o que estava.
// Lê PUBLICAR.json: { "hosting": { "arquivos": ["painel.html"], "sites": [...], "noAr": { "painel.html": "<sha256>" } }, "valer": false }
// Sem "valer": true só CONFERE (não cria versão nenhuma). Credencial: GOOGLE_APPLICATION_CREDENTIALS.
const fs = require('fs'), zlib = require('zlib'), crypto = require('crypto'), path = require('path');
const { GoogleAuth } = require('google-auth-library');

const PROJETO = { 'pedidos-joey': 'pedidos-joey', 'pedidos-joey-painel': 'pedidos-joey', 'gestaojoey-painel': 'gestaojoey', 'sistema-joey': 'sistema-joey' };
const TODOS = Object.keys(PROJETO);
const API = 'https://firebasehosting.googleapis.com/v1beta1/';
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const resumo = [];
const out = (s) => { console.log(s); resumo.push(s); };

async function main() {
  const cfg = JSON.parse(fs.readFileSync('PUBLICAR.json', 'utf8'));
  const h = cfg.hosting;
  if (!h || !Array.isArray(h.arquivos) || !h.arquivos.length) { out('Sem hosting no PUBLICAR.json — nada a fazer.'); return; }
  const valer = cfg.valer === true;
  const sites = h.sites || TODOS;
  for (const s of sites) if (!PROJETO[s]) throw new Error('site desconhecido: ' + s);
  const novos = {};
  for (const a of h.arquivos) {
    if (a.includes('..') || a.startsWith('/') || a.startsWith('.')) throw new Error('caminho recusado: ' + a);
    const buf = fs.readFileSync(a);
    const gz = zlib.gzipSync(buf, { level: 9 });
    novos['/' + a] = { buf, gz, sha: sha(buf), hash: sha(gz) };
  }
  out(`## Hosting — ${valer ? 'PUBLICANDO' : 'só conferência (valer:false)'}`);
  for (const [p, n] of Object.entries(novos)) out(`- ${p}: novo ${n.sha.slice(0, 16)}`);

  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
  const cli = await auth.getClient();
  const req = async (url, opt = {}) => (await cli.request({ url: url.startsWith('http') ? url : API + url, ...opt })).data;
  let parou = false;

  // 1) confere TODOS os sites antes de mexer em qualquer um
  const planos = [];
  for (const site of sites) {
    const live = await req(`sites/${site}/channels/live`);
    const vLive = live.release.version.name;
    const muda = [];
    for (const [p, n] of Object.entries(novos)) {
      const r = await fetch(`https://${site}.web.app${p}?nc=${Date.now()}`, { cache: 'no-store' });
      const servido = r.ok ? sha(Buffer.from(await r.arrayBuffer())) : '(não existe)';
      const esperado = h.noAr && h.noAr[p.slice(1)];
      let st = servido === n.sha ? 'já igual' : 'muda';
      if (st === 'muda' && esperado && servido !== esperado) { st = `PAROU: no ar está ${servido.slice(0, 16)}, esperado ${esperado.slice(0, 16)}`; parou = true; }
      if (st === 'muda') muda.push(p);
      out(`- ${site} ${p}: no ar ${servido.slice(0, 16)} → ${st}`);
    }
    planos.push({ site, vLive, muda });
    out(`- ${site}: versão no ar ${vLive.split('/').pop()}`);
  }
  if (parou) throw new Error('Trava: o que está no ar não é o esperado (noAr). Nada foi publicado.');
  if (!valer) { out('Conferência OK. Nada foi publicado.'); return; }

  // 2) publica site a site
  for (const { site, vLive, muda } of planos) {
    if (!muda.length) { out(`- ${site}: nada a mudar`); continue; }
    const re = muda.map((p) => '^' + p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');
    let op = await req(`sites/${site}/versions:clone`, { method: 'POST', data: { sourceVersion: vLive, finalize: false, exclude: { regexes: re } } });
    for (let i = 0; i < 90 && !op.done; i++) { await new Promise((r) => setTimeout(r, 2000)); op = await req(op.name); }
    if (!op.done || op.error) throw new Error(site + ': clone falhou ' + JSON.stringify(op.error || 'tempo esgotado'));
    const v = op.response;
    const files = {}; for (const p of muda) files[p] = novos[p].hash;
    const pop = await req(`${v.name}:populateFiles`, { method: 'POST', data: { files } });
    const porHash = Object.fromEntries(muda.map((p) => [novos[p].hash, novos[p].gz]));
    for (const hh of pop.uploadRequiredHashes || []) {
      if (!porHash[hh]) throw new Error(site + ': hash inesperado ' + hh);
      await cli.request({ url: `${pop.uploadUrl}/${hh}`, method: 'POST', data: porHash[hh], headers: { 'Content-Type': 'application/octet-stream' } });
    }
    await req(`${v.name}?update_mask=status`, { method: 'PATCH', data: { status: 'FINALIZED' } });
    await req(`sites/${site}/releases?versionName=${encodeURIComponent(v.name)}`, { method: 'POST', data: { message: (cfg.mensagem || 'GitHub Actions') + ' — ' + muda.join(', ') } });
    out(`- ✅ ${site}: publicado ${v.name.split('/').pop()} (antes ${vLive.split('/').pop()} — rollback: Console → Hosting → Reverter)`);
  }
  // 3) confere servido
  await new Promise((r) => setTimeout(r, 15000));
  let erro = false;
  for (const { site } of planos) for (const [p, n] of Object.entries(novos)) {
    const s2 = sha(Buffer.from(await (await fetch(`https://${site}.web.app${p}?nc=${Date.now()}`, { cache: 'no-store' })).arrayBuffer()));
    if (s2 !== n.sha) erro = true;
    out(`- conferido ${site}${p}: ${s2 === n.sha ? 'OK' : 'DIFERENTE (' + s2.slice(0, 16) + ')'}`);
  }
  if (erro) throw new Error('Publicou, mas a conferência não bateu (pode ser cache — confira de novo).');
}
main().catch((e) => { out('❌ ' + (e.response ? JSON.stringify(e.response.data) : e.message)); process.exitCode = 1; })
  .finally(() => { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, resumo.join('\n') + '\n'); });
