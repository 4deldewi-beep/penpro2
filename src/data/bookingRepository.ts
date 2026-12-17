import type {
  ConfirmBookingRequest,
  DigitalTicket,
  LockSeatsResponse,
  SeatDTO,
} from '../shared/types.ts';

/**
 * Clean Data Layer Abstraction for Seat Reservation & Atomic Ticketing.
 * Swap `bookingRepository` implementation between:
 *  - `ServerApiBookingRepository` (active: Express atomic mutex + SSE live stream)
 *  - `FirestoreBookingRepository` (template in ./firestoreAdapter.ts using runTransaction)
 */
export interface SeatBookingRepository {
  fetchSeats(sessionId: string): Promise<SeatDTO[]>;
  subscribeSeats(sessionId: string, onUpdate: (seats: SeatDTO[]) => void): () => void;
  lockSeats(sessionId: string, seatIds: string[]): Promise<LockSeatsResponse>;
  releaseSeats(sessionId: string): Promise<SeatDTO[]>;
  confirmBooking(payload: ConfirmBookingRequest): Promise<{ ticket: DigitalTicket; seats: SeatDTO[] }>;
  lookupTicket(bookingCode: string): Promise<DigitalTicket>;
}

export class BookingConflictError extends Error {
  seats?: SeatDTO[];
  fieldErrors?: Record<string, string>;
  retryAfterSec?: number;

  constructor(
    message: string,
    options?: {
      seats?: SeatDTO[];
      fieldErrors?: Record<string, string>;
      retryAfterSec?: number;
    },
  ) {
    super(message);
    this.name = 'BookingConflictError';
    this.seats = options?.seats;
    this.fieldErrors = options?.fieldErrors;
    this.retryAfterSec = options?.retryAfterSec;
  }
}

export class ServerApiBookingRepository implements SeatBookingRepository {
  async fetchSeats(sessionId: string): Promise<SeatDTO[]> {
    const res = await fetch(`/api/seats?sessionId=${encodeURIComponent(sessionId)}`);
    if (!res.ok) {
      throw new Error('Unable to load seat availability.');
    }
    const data = (await res.json()) as { seats: SeatDTO[] };
    return data.seats;
  }

  subscribeSeats(sessionId: string, onUpdate: (seats: SeatDTO[]) => void): () => void {
    const source = new EventSource(`/api/seats/stream?sessionId=${encodeURIComponent(sessionId)}`);
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { seats?: SeatDTO[] };
        if (Array.isArray(payload.seats)) {
          onUpdate(payload.seats);
        }
      } catch {
        // Ignore malformed heartbeat frames
      }
    };
    return () => {
      source.close();
    };
  }

  async lockSeats(sessionId: string, seatIds: string[]): Promise<LockSeatsResponse> {
    const res = await fetch('/api/seats/lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, seatIds }),
    });
    const data = await res.json();
    if (!res.ok) {
      const retryAfter = Number(res.headers.get('Retry-After')) || undefined;
      throw new BookingConflictError(data.error || 'Could not reserve selected seats.', {
        seats: data.seats,
        retryAfterSec: retryAfter,
      });
    }
    return data as LockSeatsResponse;
  }

  async releaseSeats(sessionId: string): Promise<SeatDTO[]> {
    const res = await fetch('/api/seats/release', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    });
    if (!res.ok) {
      throw new Error('Unable to release locked seats.');
    }
    const data = (await res.json()) as { seats: SeatDTO[] };
    return data.seats;
  }

  async confirmBooking(
    payload: ConfirmBookingRequest,
  ): Promise<{ ticket: DigitalTicket; seats: SeatDTO[] }> {
    const res = await fetch('/api/bookings/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      const retryAfter = Number(res.headers.get('Retry-After')) || undefined;
      throw new BookingConflictError(data.error || 'Booking confirmation failed.', {
        seats: data.seats,
        fieldErrors: data.fieldErrors,
        retryAfterSec: retryAfter,
      });
    }
    return data as { ticket: DigitalTicket; seats: SeatDTO[] };
  }

  async lookupTicket(bookingCode: string): Promise<DigitalTicket> {
    const res = await fetch(`/api/bookings/lookup?code=${encodeURIComponent(bookingCode)}`);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Ticket not found.');
    }
    return data.ticket as DigitalTicket;
  }
}

export const bookingRepository: SeatBookingRepository = new ServerApiBookingRepository();
