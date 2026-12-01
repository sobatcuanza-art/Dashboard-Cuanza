import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { readStore, writeStore } from './store.ts';
import type { OwnerProfile } from '../src/types.ts';

const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

const AUTH_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const AUTH_MAX_ATTEMPTS = 10;
const authAttemptTracker = new Map<string, { count: number; resetAt: number }>();

export function checkAuthRateLimit(ipKey: string): { allowed: true } | { allowed: false; retryAfterMinutes: number } {
  const now = Date.now();
  const entry = authAttemptTracker.get(ipKey);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true };
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    const retryAfterMinutes = Math.max(1, Math.ceil((entry.resetAt - now) / 60000));
    return { allowed: false, retryAfterMinutes };
  }
  return { allowed: true };
}

export function recordAuthFailure(ipKey: string): void {
  const now = Date.now();
  const entry = authAttemptTracker.get(ipKey);
  if (!entry || entry.resetAt <= now) {
    authAttemptTracker.set(ipKey, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearAuthFailures(ipKey: string): void {
  authAttemptTracker.delete(ipKey);
}

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || IN_MEMORY_SESSION_SECRET;
}

export function getAllowedOwnerEmail(): string {
  return (process.env.OWNER_EMAIL?.trim() || 'sobat.cuanza@gmail.com').toLowerCase();
}

function getEnvAdminPasscode(): string {
  return process.env.ADMIN_PASSCODE?.trim() || '';
}

export function requiresFirstRunSetup(): boolean {
  if (getEnvAdminPasscode().length > 0) {
    return false;
  }
  const store = readStore();
  return store.ownerCredential === null;
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeCompareString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function claimOwnerPasscode(
  emailInput: string,
  nameInput: string,
  passcodeInput: string
): { ok: true; token: string; user: OwnerProfile } | { ok: false; status: number; message: string } {
  const allowedEmail = getAllowedOwnerEmail();
  const normalizedEmail = emailInput.trim().toLowerCase();

  if (normalizedEmail !== allowedEmail) {
    return {
      ok: false,
      status: 403,
      message: `Akses dibatasi hanya untuk pemilik aplikasi (${allowedEmail}).`,
    };
  }

  if (passcodeInput.length < 8) {
    return {
      ok: false,
      status: 400,
      message: 'Kata sandi minimal 8 karakter untuk keamanan akses eksekutif.',
    };
  }

  if (getEnvAdminPasscode().length > 0) {
    return {
      ok: false,
      status: 409,
      message: 'Kata sandi administrator sudah diatur melalui konfigurasi server.',
    };
  }

  const store = readStore();
  if (store.ownerCredential !== null) {
    return {
      ok: false,
      status: 409,
      message: 'Akun pemilik sudah diaktivasi. Silakan masuk dengan kata sandi Anda.',
    };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasscode(passcodeInput, salt);
  const displayName = nameInput.trim().slice(0, 80) || 'Chief Marketing Officer';

  store.ownerCredential = {
    email: allowedEmail,
    name: displayName,
    passwordSalt: salt,
    passwordHash: hash,
    claimedAt: new Date().toISOString(),
  };
  writeStore(store);

  const user: OwnerProfile = {
    email: allowedEmail,
    name: displayName,
    role: 'Pemilik & CMO',
  };

  return {
    ok: true,
    token: issueSessionToken(user),
    user,
  };
}

export function verifyOwnerLogin(
  emailInput: string,
  passcodeInput: string
): { ok: true; token: string; user: OwnerProfile } | { ok: false; status: number; message: string } {
  const allowedEmail = getAllowedOwnerEmail();
  const normalizedEmail = emailInput.trim().toLowerCase();

  if (normalizedEmail !== allowedEmail) {
    return {
      ok: false,
      status: 403,
      message: 'Email tidak terdaftar sebagai pemilik aplikasi yang diizinkan.',
    };
  }

  const envPasscode = getEnvAdminPasscode();
  const store = readStore();

  if (envPasscode.length > 0) {
    if (!safeCompareString(passcodeInput, envPasscode)) {
      return { ok: false, status: 401, message: 'Kata sandi akses tidak valid.' };
    }
    const user: OwnerProfile = {
      email: allowedEmail,
      name: store.ownerCredential?.name || 'Chief Marketing Officer',
      role: 'Pemilik & CMO',
    };
    return { ok: true, token: issueSessionToken(user), user };
  }

  if (!store.ownerCredential) {
    return {
      ok: false,
      status: 400,
      message: 'Akses pemilik belum diaktivasi. Silakan buat kata sandi awal.',
    };
  }

  const candidateHash = hashPasscode(passcodeInput, store.ownerCredential.passwordSalt);
  if (!safeCompareHex(candidateHash, store.ownerCredential.passwordHash)) {
    return { ok: false, status: 401, message: 'Kata sandi akses tidak valid.' };
  }

  const user: OwnerProfile = {
    email: store.ownerCredential.email,
    name: store.ownerCredential.name,
    role: 'Pemilik & CMO',
  };

  return {
    ok: true,
    token: issueSessionToken(user),
    user,
  };
}

interface TokenPayload {
  email: string;
  name: string;
  role: string;
  exp: number;
}

export function issueSessionToken(user: OwnerProfile): string {
  const payload: TokenPayload = {
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): OwnerProfile | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSignature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expectedSignature, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (
      typeof decoded.email !== 'string' ||
      decoded.email.toLowerCase() !== getAllowedOwnerEmail() ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return {
      email: decoded.email,
      name: decoded.name || 'Chief Marketing Officer',
      role: decoded.role || 'Pemilik & CMO',
    };
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  ownerUser?: OwnerProfile;
}

export function requireOwnerAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Sesi tidak ditemukan. Silakan masuk sebagai pemilik aplikasi.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({
      error: 'Sesi berakhir atau tidak valid. Silakan masuk kembali.',
    });
    return;
  }

  req.ownerUser = user;
  next();
}
