/* POST /api/lead-owner  (14/12/2026, tarefa ClickUp 17twj8wk7cz)
   Diz para qual vendedor a página manda o lead depois do cadastro.

   O contato entra no GHL com a tag fap6-cadastro e o workflow "[FAP06] - Fase
   Cadastro" faz o rodízio 50/50 Hedu × Juan (menos de 1 minuto). A página
   chama este endpoint algumas vezes depois do envio e:
     · "hedu" / "juan" → abre o WhatsApp do vendedor
     · "nenhum"        → fica na tela de sucesso (sem dono ainda, outro dono,
                          contato não achado, GHL fora do ar)

   Entrada: { email, whatsapp } do próprio envio (o navegador já tem os dois).
   Saída: só { dono }. Nada do contato volta para o navegador, e o token do GHL
   fica no servidor. Só responde dono de contato com a tag fap6-cadastro, para
   o endpoint não servir de consulta de contato qualquer. */

const fssPhone = require('./_fss-phone.js');

const VENDEDORES = {
  dcCkJtqCG1iNeJvcU1eu: 'hedu', // Heduallens Silva
  '4oL81zQsUV0hR9BWdUyd': 'juan', // Juan Cereda
};
const TAG_FUNIL = 'fap6-cadastro';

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

async function buscarContato(ghlBaseUrl, pitToken, locationId, campo, valor) {
  const query = new URLSearchParams({ locationId, [campo]: valor });
  const response = await fetch(`${ghlBaseUrl.replace(/\/+$/, '')}/contacts/search/duplicate?${query.toString()}`, {
    headers: { Authorization: `Bearer ${pitToken}`, Version: '2021-07-28', Accept: 'application/json' },
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) {
    console.error('[lead-owner] busca falhou', { campo, status: response.status });
    return null;
  }
  const data = await response.json().catch(() => ({}));
  return data && data.contact ? data.contact : null;
}

function donoDoContato(contato) {
  if (!contato) return 'nenhum';
  const tags = Array.isArray(contato.tags) ? contato.tags.map((t) => String(t).toLowerCase()) : [];
  if (!tags.includes(TAG_FUNIL)) return 'nenhum';
  return VENDEDORES[contato.assignedTo] || 'nenhum';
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

  const email = String(raw.email || '').trim().toLowerCase().slice(0, 254);
  const tel = fssPhone(String(raw.whatsapp || '').slice(0, 24));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !tel.ok) return json(res, 400, { error: 'invalid_payload' });

  const pitToken = process.env.GHL_PIT_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  const ghlBaseUrl = process.env.GHL_BASE_URL || 'https://services.leadconnectorhq.com';
  if (!pitToken || !locationId) return json(res, 200, { dono: 'nenhum' });

  try {
    let contato = null;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) contato = await buscarContato(ghlBaseUrl, pitToken, locationId, 'email', email);
    if (!contato && tel.ok) contato = await buscarContato(ghlBaseUrl, pitToken, locationId, 'number', tel.e164);
    return json(res, 200, { dono: donoDoContato(contato) });
  } catch (err) {
    console.error('[lead-owner] erro', { message: err && err.message });
    return json(res, 200, { dono: 'nenhum' });
  }
}

module.exports = handler;
