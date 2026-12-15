/* POST /api/lead-owner  (15/12/2026, tarefa ClickUp 17twj8wknee; antes 17twj8wk7cz)
   Diz para qual vendedor a página manda o lead depois do cadastro:
   "hedu" / "juan" abre o WhatsApp do vendedor; "nenhum" fica na tela de sucesso.

   Desde 15/12 o dono vem do CRM NOVO (fluxo "FAP-06 · Rodízio Hedu × Juan"
   em 10. Eventos), não mais do GHL. Quem lê o CRM é a API do cPanel
   (fullsalessystem.com/espacofullsales/api/lead-owner), que guarda a chave de
   leitura do CRM no servidor e atende também a LP da Black. Aqui só repassamos
   { email, whatsapp } e devolvemos { dono }. Qualquer falha vira "nenhum". */

const DONO_API = process.env.LEAD_OWNER_UPSTREAM || 'https://fullsalessystem.com/espacofullsales/api/lead-owner';
const DONOS = new Set(['hedu', 'juan', 'nenhum']);

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 40; // ~10 consultas por envio, com folga
const ipBucket = new Map();

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length > 0) return xff.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = ipBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    ipBucket.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS_PER_WINDOW;
}

async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
  if (isRateLimited(getClientIp(req))) return json(res, 429, { error: 'too_many_requests' });

  let raw = req.body;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch (_) { raw = {}; }
  } else if (raw && Buffer.isBuffer(raw)) {
    try { raw = JSON.parse(raw.toString('utf8')); } catch (_) { raw = {}; }
  }
  raw = raw || {};
  const body = JSON.stringify({ email: String(raw.email || '').slice(0, 254), whatsapp: String(raw.whatsapp || '').slice(0, 24) });

  try {
    const response = await fetch(DONO_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body,
      signal: AbortSignal.timeout(6000),
    });
    if (response.status === 400) return json(res, 400, { error: 'invalid_payload' });
    const data = await response.json().catch(() => ({}));
    return json(res, 200, { dono: DONOS.has(data && data.dono) ? data.dono : 'nenhum' });
  } catch (err) {
    console.error('[lead-owner] upstream falhou', { message: err && err.message });
    return json(res, 200, { dono: 'nenhum' });
  }
}

module.exports = handler;
