import React from 'react';
import { ChevronRight, Ticket, X } from 'lucide-react';
import { formatRupiah, type DigitalTicket } from '../shared/types.ts';

interface TicketWalletDialogProps {
  isOpen: boolean;
  tickets: DigitalTicket[];
  onClose: () => void;
  onSelectTicket: (ticket: DigitalTicket) => void;
  onOpenLookup: () => void;
}

export const TicketWalletDialog: React.FC<TicketWalletDialogProps> = ({
  isOpen,
  tickets,
  onClose,
  onSelectTicket,
  onOpenLookup,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-title"
      className="print-hidden fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-xl sm:rounded-2xl">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden" />

        <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
          <div>
            <h2 id="wallet-title" className="font-display text-lg font-bold text-zinc-950">
              Saved E-Tickets (Offline Ready)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Stored on this device for instant venue check-in without internet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticket wallet"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-[55vh] space-y-2.5 overflow-y-auto">
          {tickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-[#F8F7F4] p-6 text-center text-sm text-zinc-500">
              No tickets saved on this device yet. Book a seat or verify an existing booking code.
            </div>
          ) : (
            tickets.map((t) => (
              <button
                key={t.bookingCode}
                type="button"
                onClick={() => {
                  onSelectTicket(t);
                  onClose();
                }}
                className="flex min-h-[60px] w-full items-center justify-between rounded-xl border border-zinc-200 bg-[#F8F7F4] px-4 py-3 text-left hover:border-zinc-400 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-950 text-amber-300">
                    <Ticket className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-mono text-sm font-bold text-zinc-950">{t.bookingCode}</div>
                    <div className="text-xs text-zinc-600">
                      Seats {t.seatIds.join(', ')} · {t.zoneCategories.join('/')} ·{' '}
                      <span className="font-mono tabular-nums">{formatRupiah(t.totalAmount)}</span>
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
              </button>
            ))
          )}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-zinc-200 pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLookup();
            }}
            className="min-h-[44px] text-xs font-semibold text-zinc-800 underline underline-offset-4 hover:text-zinc-950 cursor-pointer"
          >
            Verify another code online
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-zinc-950 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
