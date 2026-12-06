// Disparo MANUAL do backup do Firestore (botão "Fazer backup agora" do painel).
// Só com o login do painel: Authorization: Bearer <ID token do Firebase Auth do projeto gestaojoey> de um usuário com o
// claim { superAdmin: true }. Sem login → 401; login de quem não é super admin → 403 — nos dois casos nada é gerado.
// O backup inclui TODOS os tenants, por isso não basta ser dono de um restaurante.
function criarHandlerBackupManual({ verificarToken, executarBackup, log = console }) {
  return async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ ok: false, erro: 'use POST' });
    const m = String((req.headers && req.headers.authorization) || '').match(/^Bearer\s+(\S+)$/);
    if (!m) return res.status(401).json({ ok: false, erro: 'Faça login no painel.' });
    let dec;
    try { dec = await verificarToken(m[1]); } catch (e) {
      return res.status(401).json({ ok: false, erro: 'Sessão inválida. Recarregue o painel e tente de novo.' });
    }
    if (!dec || dec.superAdmin !== true) {
      return res.status(403).json({ ok: false, erro: 'Só o suporte do Gestão Joey faz backup manual. O automático roda todo dia às 03:00.' });
    }
    log.log(`[BACKUP] manual pedido pelo usuário ${dec.uid}`);
    try {
      return res.json(await executarBackup('manual'));
    } catch (err) {
      return res.status(500).json({ ok: false, erro: err.message });
    }
  };
}

module.exports = { criarHandlerBackupManual };
