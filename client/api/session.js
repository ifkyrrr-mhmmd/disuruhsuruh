// Same-origin session bridge for Vercel and Vite. Never proxy a caller-supplied URL.
const actions = { POST: 'login', PUT: 'refresh', DELETE: 'logout' };

async function readLogin(req) {
  if (req.body !== undefined) return req.body;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw new Error();
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}

export function sessionHandler(apiUrl, secure = true) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'application/json');
    const reply = (status, data) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    const portal = req.headers['x-dss-portal'];
    const action = actions[req.method];
    if (!action) return reply(405, {});
    if (!['admin', 'mitra'].includes(portal)
      || req.headers.origin !== `${secure ? 'https' : 'http'}://${req.headers.host}`
      || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
      return reply(403, { message: 'Asal permintaan sesi tidak sesuai.' });
    }

    const name = `${secure ? '__Secure-' : ''}dss_${portal}`;
    const setCookie = (token) => res.setHeader('Set-Cookie',
      `${name}=${token}; Path=/api/session; Max-Age=${token ? 604800 : 0}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`);
    const token = (req.headers.cookie || '').split(';').map(v => v.trim())
      .find(v => v.startsWith(name + '='))?.slice(name.length + 1);
    let body;
    if (action === 'login') {
      if (!req.headers['content-type']?.startsWith('application/json')) return reply(415, {});
      try {
        const { username, password } = await readLogin(req);
        if (typeof username !== 'string' || typeof password !== 'string') throw new Error();
        body = { portal, username, password };
      } catch {
        return reply(400, { message: 'Data login tidak valid.' });
      }
    } else {
      if (action === 'logout') setCookie('');
      if (!token) return reply(action === 'logout' ? 200 : 401, {});
      body = { refresh_token: token };
    }

    try {
      const base = new URL(apiUrl);
      if (secure && base.protocol !== 'https:') throw new Error();
      const response = await fetch(`${base.href.replace(/\/$/, '')}/auth/${action}`, {
        method: req.method, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(45000),
      });
      const { message, data } = await response.json();
      if (!response.ok) return reply(response.status, { message });
      if (action === 'logout') return reply(200, { message });
      if (!data?.refresh_token || !data.access_token || data.user?.role !== portal.toUpperCase()) {
        return reply(502, { message: 'Respons sesi tidak sesuai.' });
      }
      setCookie(data.refresh_token);
      return reply(200, { data: { user: data.user, access_token: data.access_token } });
    } catch {
      return reply(503, { message: 'Server belum bisa dijangkau. Coba lagi sebentar.' });
    }
  };
}

export default sessionHandler(process.env.VITE_API_URL);
