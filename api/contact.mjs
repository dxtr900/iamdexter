const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEFAULT_TO = 'tristan@iamdexter.com';
const DEFAULT_FROM = 'hello@iamdexter.com';
const MAX_BODY_BYTES = 16_384;
const LIMITS = { name: 200, email: 254, message: 5000 };

export async function POST(request) {
  try {
    return await handlePost(request);
  } catch (error) {
    console.error('contact request failed', error);
    return json({ ok: false, error: 'send_failed' }, 500);
  }
}

export function GET() {
  return json({ ok: false, error: 'method_not_allowed' }, 405);
}

async function handlePost(request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY_BYTES) return json({ ok: false, error: 'invalid' }, 413);

  const payload = await readPayload(request);
  if (!payload) return json({ ok: false, error: 'invalid' }, 400);

  const name = clip(payload.name, LIMITS.name);
  const email = clip(payload.email, LIMITS.email);
  const message = clip(payload.message, LIMITS.message);

  if (!name || !email || !message || !EMAIL_RE.test(email)) {
    return json({ ok: false, error: 'invalid' }, 400);
  }

  const apiKey = process.env.RESEND_API_KEY || '';
  const from = process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM;
  const to = process.env.CONTACT_TO_EMAIL || DEFAULT_TO;

  if (!apiKey) {
    console.error('contact delivery is not configured');
    return json({ ok: false, error: 'unavailable' }, 503);
  }

  const sent = await sendInquiry({ apiKey, from, to, name, email, message });
  if (!sent) return json({ ok: false, error: 'send_failed' }, 502);

  return json({ ok: true }, 200);
}

async function readPayload(request) {
  const type = request.headers.get('content-type') || '';
  try {
    if (type.includes('application/json')) {
      const body = await request.json();
      if (!body || typeof body !== 'object') return null;
      return body;
    }
    if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
      const form = await request.formData();
      return {
        name: form.get('name'),
        email: form.get('email'),
        message: form.get('message'),
      };
    }
  } catch {
    return null;
  }
  return null;
}

async function sendInquiry({ apiKey, from, to, name, email, message }) {
  const subject = `Portfolio inquiry from ${name}`;
  const text = [`Name: ${name}`, `Email: ${email}`, '', message].join('\n');
  const html = [
    `<p><strong>Name:</strong> ${escapeHtml(name)}</p>`,
    `<p><strong>Email:</strong> ${escapeHtml(email)}</p>`,
    `<p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
  ].join('');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: email,
      subject,
      text,
      html,
    }),
  });

  if (!response.ok) {
    console.error('resend send failed', response.status);
    return false;
  }
  return true;
}

function clip(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
