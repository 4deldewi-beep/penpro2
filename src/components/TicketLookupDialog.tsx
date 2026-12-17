import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import { bookingRepository } from '../data/bookingRepository.ts';
import { BOOKING_CODE_REGEX, sanitizePlainText } from '../shared/security.ts';
import type { DigitalTicket } from '../shared/types.ts';

interface TicketLookupDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onTicketFound: (ticket: DigitalTicket) => void;
}

export const TicketLookupDialog: React.FC<TicketLookupDialogProps> = ({
  isOpen,
  onClose,
  onTicketFound,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePlainText(codeInput, 20).toUpperCase();
    if (!BOOKING_CODE_REGEX.test(cleaned)) {
      setError('Enter a valid booking code (e.g. TKT-8924-X7B).');
      return;
    }

    setError(null);
    setIsSearching(true);
    try {
      const ticket = await bookingRepository.lookupTicket(cleaned);
      onTicketFound(ticket);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate booking code.');
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lookup-title"
      className="print-hidden fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
          <h2 id="lookup-title" className="font-display text-lg font-bold text-zinc-950">
            Verify Booking Code
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="lookup-code" className="block text-xs font-semibold text-zinc-800">
              Alphanumeric Booking Code
            </label>
            <input
              id="lookup-code"
              type="text"
              maxLength={16}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="TKT-8924-X7B"
              className="font-mono mt-1.5 w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm uppercase tracking-wider text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/15"
            />
            {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSearching}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{isSearching ? 'Checking...' : 'Find E-Ticket'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
