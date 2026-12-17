import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { EVENT_INFO, formatRupiah, type SeatDTO } from '../shared/types.ts';

interface BookingSummaryProps {
  selectedSeats: SeatDTO[];
  isLocking: boolean;
  isCheckoutActive: boolean;
  onRemoveSeat: (seatId: string) => void;
  onProceedToCheckout: () => void;
}

export const BookingSummary: React.FC<BookingSummaryProps> = ({
  selectedSeats,
  isLocking,
  isCheckoutActive,
  onRemoveSeat,
  onProceedToCheckout,
}) => {
  const totalAmount = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);

  return (
    <aside
      aria-label="Booking Summary"
      className="rounded-2xl border border-zinc-200 bg-white p-6"
    >
      <div className="flex items-baseline justify-between border-b border-zinc-200 pb-4">
        <h2 className="font-display text-lg font-bold text-zinc-950">Booking Summary</h2>
        <span className="font-mono tabular-nums text-xs font-medium text-zinc-500">
          {selectedSeats.length} / {EVENT_INFO.maxSeatsPerTransaction} seats
        </span>
      </div>

      <div className="mt-5">
        <div className="text-xs font-medium text-zinc-500">Selected Seat Numbers</div>

        {selectedSeats.length === 0 ? (
          <div className="mt-2.5 rounded-xl border border-dashed border-zinc-200 bg-[#F8F7F4] px-4 py-6 text-center text-sm text-zinc-500">
            Select 1 or 2 orange seats from the map to begin your reservation.
          </div>
        ) : (
          <ul className="mt-2.5 space-y-2">
            {selectedSeats.map((seat) => (
              <li
                key={seat.id}
                className="flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F8F7F4] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-mono tabular-nums text-sm font-bold text-zinc-950">
                    {seat.id}
                  </span>
                  <span className="text-xs text-zinc-500">· {seat.zone}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-sm font-semibold text-zinc-900">
                    {formatRupiah(seat.price)}
                  </span>
                  {!isCheckoutActive && (
                    <button
                      type="button"
                      onClick={() => onRemoveSeat(seat.id)}
                      aria-label={`Remove seat ${seat.id}`}
                      className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-900 transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 border-t border-zinc-200 pt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-zinc-600">Total Payment</span>
          <span className="font-mono tabular-nums text-2xl font-bold text-zinc-950">
            {formatRupiah(totalAmount)}
          </span>
        </div>
        <p className="mt-1.5 text-xs text-zinc-500">
          No admin fee or additional tax. Total equals the sum of selected seats.
        </p>
      </div>

      {!isCheckoutActive && (
        <button
          type="button"
          disabled={selectedSeats.length === 0 || isLocking}
          onClick={onProceedToCheckout}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 transition-colors cursor-pointer"
        >
          <span>{isLocking ? 'Locking Seats...' : 'Proceed to Checkout'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      )}
    </aside>
  );
};
