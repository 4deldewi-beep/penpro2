import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  EVENT_INFO,
  LEFT_BLOCK_COUNT,
  ROW_ORDER,
  SEATS_PER_ROW,
  getZoneForRow,
  type PaymentMethod,
  type SeatDTO,
  type SeatZone,
  type VirtualAccountBank,
  type DigitalTicket,
} from './src/shared/types.ts';
import {
  BOOKING_CODE_REGEX,
  SEAT_ID_REGEX,
  SESSION_ID_REGEX,
  maskIdentityNumber,
  sanitizePlainText,
  validateAndSanitizeBuyerInput,
} from './src/shared/security.ts';

interface InternalSeatRecord {
  id: string;
  row: string;
  number: number;
  block: 'left' | 'right';
  zone: SeatZone;
  price: number;
  status: 'available' | 'locked' | 'sold';
  lockedByHash: string | null;
  lockExpiresAt: number | null;
  bookingCode: string | null;
}

interface StoredBookingRecord {
  bookingCode: string;
  buyerName: string;
  emailMasked: string;
  whatsappMasked: string;
  identityHash: string;
  maskedIdentityRef: string;
  zoneCategories: SeatZone[];
  seatIds: string[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  vaBank?: VirtualAccountBank;
  issuedAt: string;
}

interface PersistedState {
  seats: Record<string, InternalSeatRecord>;
  bookings: Record<string, StoredBookingRecord>;
}

const PORT = 3000;
const STORE_PATH = path.resolve(process.cwd(), '.seat-store.json');
const SERVER_HMAC_SECRET =
  process.env.TICKET_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

// Pre-seeded sold seats so the seat map immediately demonstrates Available, Selected, and Sold states
const INITIAL_SOLD_SEATS = new Set(['A4', 'A5', 'C3', 'D7', 'E8']);

function hashSession(sessionId: string): string {
  return crypto.createHmac('sha256', SERVER_HMAC_SECRET).update(sessionId).digest('hex');
}

function hashIdentityNumber(identityDigits: string): string {
  return crypto.createHmac('sha256', SERVER_HMAC_SECRET).update(identityDigits).digest('hex');
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function maskPhone(digits: string): string {
  if (digits.length <= 4) return '****';
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

function generateBookingCode(existingCodes: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt++) {
    const digits = String(crypto.randomInt(1000, 10000));
    let suffix = '';
    for (let i = 0; i < 3; i++) {
      suffix += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    const candidate = `TKT-${digits}-${suffix}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return `TKT-${crypto.randomInt(1000, 10000)}-${crypto.randomBytes(2).toString('hex').toUpperCase().slice(0, 3)}`;
}

function createInitialSeats(): Record<string, InternalSeatRecord> {
  const seats: Record<string, InternalSeatRecord> = {};
  for (const row of ROW_ORDER) {
    const zoneCfg = getZoneForRow(row);
    for (let num = 1; num <= SEATS_PER_ROW; num++) {
      const id = `${row}${num}`;
      const isSold = INITIAL_SOLD_SEATS.has(id);
      seats[id] = {
        id,
        row,
        number: num,
        block: num <= LEFT_BLOCK_COUNT ? 'left' : 'right',
        zone: zoneCfg.id,
        price: zoneCfg.price,
        status: isSold ? 'sold' : 'available',
        lockedByHash: null,
        lockExpiresAt: null,
        bookingCode: isSold ? 'SEEDED' : null,
      };
    }
  }
  return seats;
}

class SeatTransactionEngine {
  private state: PersistedState;
  private mutexTail: Promise<void> = Promise.resolve();
  private subscribers = new Map<string, { sessionIdHash: string; send: (seats: SeatDTO[]) => void }>();

  constructor() {
    this.state = this.loadState();
    this.reapExpiredLocks();
  }

  private loadState(): PersistedState {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && parsed.seats && parsed.bookings) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed state on corrupted store
    }
    return {
      seats: createInitialSeats(),
      bookings: {},
    };
  }

  private persistState(): void {
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.state, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  }

  // Serializes all state mutations to prevent race conditions under concurrent traffic
  async withTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prev = this.mutexTail;
    this.mutexTail = prev.then(() => next);
    await prev;
    try {
      this.reapExpiredLocks();
      return await fn();
    } finally {
      release();
    }
  }

  reapExpiredLocks(): boolean {
    const now = Date.now();
    let changed = false;
    for (const seat of Object.values(this.state.seats)) {
      if (seat.status === 'locked' && seat.lockExpiresAt !== null && seat.lockExpiresAt <= now) {
        seat.status = 'available';
        seat.lockedByHash = null;
        seat.lockExpiresAt = null;
        changed = true;
      }
    }
    if (changed) {
      this.persistState();
    }
    return changed;
  }

  getPublicSeats(sessionId: string): SeatDTO[] {
    const sessionHash = SESSION_ID_REGEX.test(sessionId) ? hashSession(sessionId) : '';
    return ROW_ORDER.flatMap((row) => {
      const rowSeats: SeatDTO[] = [];
      for (let num = 1; num <= SEATS_PER_ROW; num++) {
        const seat = this.state.seats[`${row}${num}`];
        const lockedBySelf =
          seat.status === 'locked' && Boolean(sessionHash) && seat.lockedByHash === sessionHash;
        rowSeats.push({
          id: seat.id,
          row: seat.row,
          number: seat.number,
          block: seat.block,
          zone: seat.zone,
          price: seat.price,
          status: seat.status,
          lockedBySelf,
          // Only reveal exact lock expiry timestamp to the owning session
          lockExpiresAt: lockedBySelf ? seat.lockExpiresAt : null,
        });
      }
      return rowSeats;
    });
  }

  subscribe(clientId: string, sessionId: string, send: (seats: SeatDTO[]) => void): () => void {
    const sessionIdHash = SESSION_ID_REGEX.test(sessionId) ? sessionId : '';
    this.subscribers.set(clientId, { sessionIdHash, send });
    return () => {
      this.subscribers.delete(clientId);
    };
  }

  broadcast(): void {
    for (const sub of this.subscribers.values()) {
      try {
        sub.send(this.getPublicSeats(sub.sessionIdHash));
      } catch {
        // Ignore broken stream sockets; cleanup happens on close
      }
    }
  }

  async lockSeats(sessionId: string, requestedSeatIds: string[]): Promise<{
    ok: boolean;
    status: number;
    error?: string;
    seats?: SeatDTO[];
    lockedSeatIds?: string[];
    lockExpiresAt?: number;
  }> {
    return this.withTransaction(() => {
      const uniqueIds = Array.from(new Set(requestedSeatIds));
      if (uniqueIds.length === 0 || uniqueIds.length > EVENT_INFO.maxSeatsPerTransaction) {
        return {
          ok: false,
          status: 400,
          error: `You may select between 1 and ${EVENT_INFO.maxSeatsPerTransaction} seats per transaction.`,
        };
      }
      for (const id of uniqueIds) {
        if (!SEAT_ID_REGEX.test(id) || !this.state.seats[id]) {
          return { ok: false, status: 400, error: `Invalid seat code: ${sanitizePlainText(id, 10)}` };
        }
      }

      const sessionHash = hashSession(sessionId);

      // Verify all requested seats are either available or already locked by this same session
      const conflicts: string[] = [];
      for (const id of uniqueIds) {
        const seat = this.state.seats[id];
        if (seat.status === 'sold') {
          conflicts.push(id);
        } else if (seat.status === 'locked' && seat.lockedByHash !== sessionHash) {
          conflicts.push(id);
        }
      }

      if (conflicts.length > 0) {
        return {
          ok: false,
          status: 409,
          error: `Seat(s) ${conflicts.join(', ')} were just reserved or sold. Please select other seats.`,
        };
      }

      // Release any previously held locks for this session before applying new selection
      for (const seat of Object.values(this.state.seats)) {
        if (seat.status === 'locked' && seat.lockedByHash === sessionHash) {
          seat.status = 'available';
          seat.lockedByHash = null;
          seat.lockExpiresAt = null;
        }
      }

      const expiresAt = Date.now() + EVENT_INFO.lockDurationMs;
      for (const id of uniqueIds) {
        const seat = this.state.seats[id];
        seat.status = 'locked';
        seat.lockedByHash = sessionHash;
        seat.lockExpiresAt = expiresAt;
      }

      this.persistState();
      this.broadcast();

      return {
        ok: true,
        status: 200,
        seats: this.getPublicSeats(sessionId),
        lockedSeatIds: uniqueIds,
        lockExpiresAt: expiresAt,
      };
    });
  }

  async releaseSeats(sessionId: string): Promise<SeatDTO[]> {
    return this.withTransaction(() => {
      const sessionHash = hashSession(sessionId);
      let changed = false;
      for (const seat of Object.values(this.state.seats)) {
        if (seat.status === 'locked' && seat.lockedByHash === sessionHash) {
          seat.status = 'available';
          seat.lockedByHash = null;
          seat.lockExpiresAt = null;
          changed = true;
        }
      }
      if (changed) {
        this.persistState();
        this.broadcast();
      }
      return this.getPublicSeats(sessionId);
    });
  }

  async confirmBooking(params: {
    sessionId: string;
    seatIds: string[];
    paymentMethod: PaymentMethod;
    vaBank?: VirtualAccountBank;
    buyerName: string;
    email: string;
    whatsapp: string;
    identityNumber: string;
  }): Promise<{
    ok: boolean;
    status: number;
    error?: string;
    ticket?: DigitalTicket;
    seats?: SeatDTO[];
  }> {
    return this.withTransaction(() => {
      const uniqueIds = Array.from(new Set(params.seatIds));
      if (uniqueIds.length === 0 || uniqueIds.length > EVENT_INFO.maxSeatsPerTransaction) {
        return {
          ok: false,
          status: 400,
          error: `Select 1 to ${EVENT_INFO.maxSeatsPerTransaction} seats to complete booking.`,
        };
      }

      const sessionHash = hashSession(params.sessionId);
      const now = Date.now();

      for (const id of uniqueIds) {
        const seat = this.state.seats[id];
        if (!seat) {
          return { ok: false, status: 400, error: `Invalid seat: ${id}` };
        }
        if (seat.status === 'sold') {
          return {
            ok: false,
            status: 409,
            error: `Seat ${id} has already been sold.`,
          };
        }
        if (
          seat.status !== 'locked' ||
          seat.lockedByHash !== sessionHash ||
          seat.lockExpiresAt === null ||
          seat.lockExpiresAt <= now
        ) {
          return {
            ok: false,
            status: 409,
            error: 'Your 10-minute seat lock has expired or was released. Please re-select seats.',
          };
        }
      }

      const bookingCode = generateBookingCode(new Set(Object.keys(this.state.bookings)));
      const zoneSet = new Set<SeatZone>();
      let totalAmount = 0;

      for (const id of uniqueIds) {
        const seat = this.state.seats[id];
        seat.status = 'sold';
        seat.lockedByHash = null;
        seat.lockExpiresAt = null;
        seat.bookingCode = bookingCode;
        zoneSet.add(seat.zone);
        totalAmount += seat.price;
      }

      const issuedAt = new Date().toISOString();
      const maskedIdentityRef = maskIdentityNumber(params.identityNumber);
      const zoneCategories = Array.from(zoneSet);

      const stored: StoredBookingRecord = {
        bookingCode,
        buyerName: params.buyerName,
        emailMasked: maskEmail(params.email),
        whatsappMasked: maskPhone(params.whatsapp),
        identityHash: hashIdentityNumber(params.identityNumber),
        maskedIdentityRef,
        zoneCategories,
        seatIds: uniqueIds,
        totalAmount,
        paymentMethod: params.paymentMethod,
        vaBank: params.paymentMethod === 'va' ? params.vaBank : undefined,
        issuedAt,
      };

      this.state.bookings[bookingCode] = stored;
      this.persistState();
      this.broadcast();

      const ticket: DigitalTicket = {
        bookingCode,
        eventTitle: EVENT_INFO.title,
        eventDate: EVENT_INFO.date,
        eventTime: EVENT_INFO.time,
        eventLocation: EVENT_INFO.location,
        buyerName: stored.buyerName,
        zoneCategories: stored.zoneCategories,
        seatIds: stored.seatIds,
        totalAmount: stored.totalAmount,
        paymentMethod: stored.paymentMethod,
        vaBank: stored.vaBank,
        issuedAt: stored.issuedAt,
        maskedIdentityRef: stored.maskedIdentityRef,
      };

      return {
        ok: true,
        status: 201,
        ticket,
        seats: this.getPublicSeats(params.sessionId),
      };
    });
  }

  lookupTicket(code: string): DigitalTicket | null {
    const normalized = sanitizePlainText(code, 20).toUpperCase();
    if (!BOOKING_CODE_REGEX.test(normalized)) return null;
    const record = this.state.bookings[normalized];
    if (!record) return null;
    return {
      bookingCode: record.bookingCode,
      eventTitle: EVENT_INFO.title,
      eventDate: EVENT_INFO.date,
      eventTime: EVENT_INFO.time,
      eventLocation: EVENT_INFO.location,
      buyerName: record.buyerName,
      zoneCategories: record.zoneCategories,
      seatIds: record.seatIds,
      totalAmount: record.totalAmount,
      paymentMethod: record.paymentMethod,
      vaBank: record.vaBank,
      issuedAt: record.issuedAt,
      maskedIdentityRef: record.maskedIdentityRef,
    };
  }
}

// Sliding-window rate limiter to mitigate automated spam and brute-force requests
class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();

  check(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (this.hits.get(key) ?? []).filter((t) => t > cutoff);
    if (timestamps.length >= maxRequests) {
      const oldest = timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      this.hits.set(key, timestamps);
      return { allowed: false, retryAfterSec };
    }
    timestamps.push(now);
    this.hits.set(key, timestamps);
    return { allowed: true, retryAfterSec: 0 };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  // Security headers (CSP-friendly without breaking iframe preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; script-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self';",
      );
    }
    next();
  });

  const engine = new SeatTransactionEngine();
  const rateLimiter = new SlidingWindowRateLimiter();

  // Periodic background reaper every 5s to release expired 10-minute locks automatically
  const reaperTimer = setInterval(() => {
    if (engine.reapExpiredLocks()) {
      engine.broadcast();
    }
  }, 5000);
  reaperTimer.unref();

  const getClientIp = (req: express.Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || 'unknown';
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/seats', (req, res) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
    engine.reapExpiredLocks();
    res.json({ seats: engine.getPublicSeats(sessionId) });
  });

  app.get('/api/seats/stream', (req, res) => {
    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const clientId = crypto.randomUUID();
    const sendEvent = (seats: SeatDTO[]) => {
      res.write(`data: ${JSON.stringify({ seats })}\n\n`);
    };

    const unsubscribe = engine.subscribe(clientId, sessionId, sendEvent);
    sendEvent(engine.getPublicSeats(sessionId));

    const heartbeat = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  app.post('/api/seats/lock', async (req, res) => {
    const ip = getClientIp(req);
    const limit = rateLimiter.check(`lock:${ip}`, 20, 60_000);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: `Too many seat lock requests. Please wait ${limit.retryAfterSec}s before trying again.`,
      });
      return;
    }

    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
    const seatIds = Array.isArray(req.body?.seatIds) ? req.body.seatIds : [];

    if (!SESSION_ID_REGEX.test(sessionId)) {
      res.status(400).json({ error: 'Invalid session token.' });
      return;
    }

    const result = await engine.lockSeats(sessionId, seatIds);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error, seats: engine.getPublicSeats(sessionId) });
      return;
    }
    res.json({
      seats: result.seats,
      lockedSeatIds: result.lockedSeatIds,
      lockExpiresAt: result.lockExpiresAt,
    });
  });

  app.post('/api/seats/release', async (req, res) => {
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
    if (!SESSION_ID_REGEX.test(sessionId)) {
      res.status(400).json({ error: 'Invalid session token.' });
      return;
    }
    const seats = await engine.releaseSeats(sessionId);
    res.json({ seats });
  });

  app.post('/api/bookings/confirm', async (req, res) => {
    const ip = getClientIp(req);
    const limit = rateLimiter.check(`confirm:${ip}`, 8, 60_000);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({
        error: `Too many submission attempts. Please wait ${limit.retryAfterSec}s before retrying.`,
      });
      return;
    }

    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : '';
    if (!SESSION_ID_REGEX.test(sessionId)) {
      res.status(400).json({ error: 'Invalid session token.' });
      return;
    }

    const seatIds = Array.isArray(req.body?.seatIds)
      ? req.body.seatIds.filter((s: unknown): s is string => typeof s === 'string' && SEAT_ID_REGEX.test(s))
      : [];

    const paymentMethod: PaymentMethod | null =
      req.body?.paymentMethod === 'qris' || req.body?.paymentMethod === 'va'
        ? req.body.paymentMethod
        : null;

    if (!paymentMethod) {
      res.status(400).json({ error: 'Please select QRIS or Virtual Account Transfer.' });
      return;
    }

    const allowedBanks: VirtualAccountBank[] = ['BCA', 'Mandiri', 'BNI', 'BRI'];
    const vaBank: VirtualAccountBank | undefined =
      paymentMethod === 'va'
        ? allowedBanks.includes(req.body?.vaBank)
          ? req.body.vaBank
          : 'BCA'
        : undefined;

    const validation = validateAndSanitizeBuyerInput(req.body?.buyer);
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check your buyer details.',
        fieldErrors: validation.errors,
      });
      return;
    }

    const result = await engine.confirmBooking({
      sessionId,
      seatIds,
      paymentMethod,
      vaBank,
      buyerName: validation.sanitized.fullName,
      email: validation.sanitized.email,
      whatsapp: validation.sanitized.whatsapp,
      identityNumber: validation.sanitized.identityNumber,
    });

    if (!result.ok) {
      res.status(result.status).json({
        error: result.error,
        seats: engine.getPublicSeats(sessionId),
      });
      return;
    }

    res.status(201).json({
      ticket: result.ticket,
      seats: result.seats,
    });
  });

  app.get('/api/bookings/lookup', (req, res) => {
    const ip = getClientIp(req);
    const limit = rateLimiter.check(`lookup:${ip}`, 20, 60_000);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      res.status(429).json({ error: 'Too many lookup requests. Please wait a moment.' });
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const ticket = engine.lookupTicket(code);
    if (!ticket) {
      res.status(404).json({ error: 'Booking code not found. Check the format (e.g. TKT-8924-X7B).' });
      return;
    }
    res.json({ ticket });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
