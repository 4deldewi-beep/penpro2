/**
 * Reference Adapter Blueprint for Connecting to Firebase Firestore or Supabase RLS.
 *
 * When scaling across multiple stateless regions, replace `ServerApiBookingRepository`
 * in `bookingRepository.ts` with a real-time Firestore `runTransaction` or Supabase
 * PostgreSQL `SELECT ... FOR UPDATE` RPC adapter implementing `SeatBookingRepository`.
 *
 * Key atomic guarantees preserved across adapters:
 * 1. Lock Acquisition: Transaction verifies every requested seat doc is either
 *    `status == 'available'` OR (`status == 'locked'` AND `lockExpiresAt <= now`),
 *    then sets `status = 'locked'`, `lockedByHash = hmac(sessionId)`, `lockExpiresAt = now + 600s`.
 * 2. Booking Confirmation: Transaction verifies every seat doc is `status == 'locked'`,
 *    `lockedByHash == hmac(sessionId)`, and `lockExpiresAt > now`, then atomically flips
 *    seats to `status = 'sold'` and writes the ticket record in the same transaction batch.
 * 3. PII Isolation: Private buyer PII (NIK/Student ID hash, email, WhatsApp) is written to
 *    a write-only `bookings_private` collection/table unreachable by public read queries.
 */

export const FIRESTORE_COLLECTION_PATHS = {
  publicSeats: 'events/judul-pertunjukkan-2026/seats',
  publicTickets: 'events/judul-pertunjukkan-2026/tickets_public',
  privateBuyerPii: 'events/judul-pertunjukkan-2026/bookings_private',
} as const;
