import type { DigitalTicket } from '../shared/types.ts';

const WALLET_KEY = 'jp_offline_tickets_v1';

/**
 * Stores non-sensitive Digital E-Ticket passes locally so attendees can
 * open, print, or download their Alphanumeric Booking Code at venue entry
 * even when mobile signal drops inside the hall.
 * Never stores raw NIK/Student ID, email, or WhatsApp.
 */
export function loadSavedTickets(): DigitalTicket[] {
  try {
    const raw = window.localStorage.getItem(WALLET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (t): t is DigitalTicket =>
        t &&
        typeof t.bookingCode === 'string' &&
        Array.isArray(t.seatIds) &&
        typeof t.buyerName === 'string',
    );
  } catch {
    return [];
  }
}

export function saveTicketToWallet(ticket: DigitalTicket): DigitalTicket[] {
  const existing = loadSavedTickets().filter((t) => t.bookingCode !== ticket.bookingCode);
  const next = [ticket, ...existing].slice(0, 10);
  try {
    window.localStorage.setItem(WALLET_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}
