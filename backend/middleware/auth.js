import jwt from 'jsonwebtoken';

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set. Add it to backend/.env.');
  return secret;
}

export function signToken(userId) {
  return jwt.sign({ id: userId }, getSecret(), { expiresIn: '30d' });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) return res.status(401).json({ error: 'Missing token' });

  try {
    const payload = jwt.verify(token, getSecret());
    req.user = { id: payload.id };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
