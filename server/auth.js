import crypto from 'node:crypto';

const COOKIE_NAME = 'folio_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export function createAuthManager({ adminPassword, sessionSecret, isProduction }) {
  // Derive a fixed-length key from the configured password for constant-time comparison
  const passwordSalt = crypto.createHash('sha256').update(sessionSecret).digest();
  const expectedHash = crypto.scryptSync(adminPassword, passwordSalt, 32);

  function verifyPassword(candidate) {
    if (typeof candidate !== 'string' || candidate.length === 0) {
      return false;
    }
    const candidateHash = crypto.scryptSync(candidate, passwordSalt, 32);
    return crypto.timingSafeEqual(expectedHash, candidateHash);
  }

  function signPayload(payloadB64) {
    return crypto
      .createHmac('sha256', sessionSecret)
      .update(payloadB64)
      .digest('base64url');
  }

  function createSessionCookie() {
    const payload = JSON.stringify({
      role: 'editor',
      exp: Date.now() + SESSION_TTL_MS,
      nonce: crypto.randomBytes(8).toString('hex')
    });
    const payloadB64 = Buffer.from(payload).toString('base64url');
    const sig = signPayload(payloadB64);
    const token = `${payloadB64}.${sig}`;
    const flags = [
      `${COOKIE_NAME}=${token}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Strict',
      `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
    ];
    if (isProduction) {
      flags.push('Secure');
    }
    return flags.join('; ');
  }

  function clearSessionCookie() {
    const flags = [
      `${COOKIE_NAME}=`,
      'Path=/',
      'HttpOnly',
      'SameSite=Strict',
      'Max-Age=0'
    ];
    if (isProduction) {
      flags.push('Secure');
    }
    return flags.join('; ');
  }

  function parseCookies(cookieHeader = '') {
    const result = {};
    for (const pair of cookieHeader.split(';')) {
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      if (key) result[key] = val;
    }
    return result;
  }

  function isAuthenticated(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[COOKIE_NAME];
    if (!token || !token.includes('.')) return false;

    const [payloadB64, sig] = token.split('.');
    if (!payloadB64 || !sig) return false;

    const expectedSig = signPayload(payloadB64);
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length) return false;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

    try {
      const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
      return decoded.role === 'editor' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
    } catch {
      return false;
    }
  }

  return {
    verifyPassword,
    createSessionCookie,
    clearSessionCookie,
    isAuthenticated
  };
}
