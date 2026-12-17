import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Clock, WifiOff } from 'lucide-react';
import { BookingSummary } from './components/BookingSummary.tsx';
import { CheckoutPanel } from './components/CheckoutPanel.tsx';
import { DigitalTicketView } from './components/DigitalTicketView.tsx';
import { EventHero } from './components/EventHero.tsx';
import { HeaderBar } from './components/HeaderBar.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SeatMap } from './components/SeatMap.tsx';
import { TicketLookupDialog } from './components/TicketLookupDialog.tsx';
import { TicketWalletDialog } from './components/TicketWalletDialog.tsx';
import { BookingConflictError, bookingRepository } from './data/bookingRepository.ts';
import { loadSavedTickets, saveTicketToWallet } from './data/offlineTicketWallet.ts';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import { usePWAInstall } from './hooks/usePWAInstall.ts';
import { SESSION_ID_REGEX } from './shared/security.ts';
import {
  EVENT_INFO,
  formatCountdown,
  type BuyerFormInput,
  type DigitalTicket,
  type PaymentMethod,
  type SeatDTO,
  type VirtualAccountBank,
} from './shared/types.ts';

type BookingStage = 'select' | 'checkout' | 'ticket';

function getOrCreateSessionId(): string {
  const storageKey = 'jp_seat_session_id';
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing && SESSION_ID_REGEX.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(storageKey, generated);
    return generated;
  } catch {
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export default function App() {
  const [sessionId] = useState<string>(() => getOrCreateSessionId());
  const isOnline = useOnlineStatus();
  const { isInstallable, install } = usePWAInstall();

  const [seats, setSeats] = useState<SeatDTO[]>([]);
  const [isLoadingSeats, setIsLoadingSeats] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [stage, setStage] = useState<BookingStage>('select');
  const [lockExpiresAt, setLockExpiresAt] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const [maxLimitWarning, setMaxLimitWarning] = useState<string | null>(null);
  const [isLocking, setIsLocking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutFieldErrors, setCheckoutFieldErrors] = useState<
    Partial<Record<keyof BuyerFormInput, string>> | undefined
  >(undefined);

  const [savedTickets, setSavedTickets] = useState<DigitalTicket[]>(() => loadSavedTickets());
  const [issuedTicket, setIssuedTicket] = useState<DigitalTicket | null>(null);
  const [isLookupOpen, setIsLookupOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);

  const checkoutSectionRef = useRef<HTMLDivElement | null>(null);
  const androidInstallTriggerRef = useRef<HTMLDivElement | null>(null);

  const syncFromServerSeats = useCallback((incomingSeats: SeatDTO[]) => {
    setSeats(incomingSeats);

    const selfLocked = incomingSeats.filter((s) => s.status === 'locked' && s.lockedBySelf);
    if (selfLocked.length > 0 && selfLocked[0].lockExpiresAt) {
      setLockExpiresAt(selfLocked[0].lockExpiresAt);
    }

    setSelectedSeatIds((prev) => {
      if (prev.length === 0) return prev;
      const seatMap = new Map(incomingSeats.map((s) => [s.id, s]));
      const removed: string[] = [];
      const kept = prev.filter((id) => {
        const seat = seatMap.get(id);
        if (!seat) return false;
        const stillOurs =
          seat.status === 'available' || (seat.status === 'locked' && seat.lockedBySelf);
        if (!stillOurs) removed.push(id);
        return stillOurs;
      });
      if (removed.length > 0) {
        setMaxLimitWarning(
          `Seat(s) ${removed.join(', ')} were just reserved by another guest and removed from your selection.`,
        );
      }
      return kept;
    });
  }, []);

  useEffect(() => {
    let active = true;
    bookingRepository
      .fetchSeats(sessionId)
      .then((data) => {
        if (!active) return;
        syncFromServerSeats(data);
        const selfLocked = data.filter((s) => s.status === 'locked' && s.lockedBySelf);
        if (selfLocked.length > 0 && selfLocked[0].lockExpiresAt) {
          setSelectedSeatIds(selfLocked.map((s) => s.id));
          setLockExpiresAt(selfLocked[0].lockExpiresAt);
          setStage('checkout');
        }
        setIsLoadingSeats(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadError(
          'Unable to load live seat availability. Saved E-Tickets remain available in My Tickets.',
        );
        setIsLoadingSeats(false);
      });

    const unsubscribe = bookingRepository.subscribeSeats(sessionId, (updatedSeats) => {
      if (active) {
        syncFromServerSeats(updatedSeats);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [sessionId, syncFromServerSeats]);

  useEffect(() => {
    if (stage !== 'checkout' || lockExpiresAt === null) {
      setRemainingSeconds(0);
      return;
    }

    const tick = () => {
      const diffSec = Math.max(0, Math.ceil((lockExpiresAt - Date.now()) / 1000));
      setRemainingSeconds(diffSec);

      if (diffSec <= 0) {
        setLockExpiresAt(null);
        setStage('select');
        setSelectedSeatIds([]);
        setCheckoutError(null);
        setMaxLimitWarning(
          'Your 10-minute seat reservation expired before payment was completed. The seats have been automatically released.',
        );
        bookingRepository
          .releaseSeats(sessionId)
          .then((updated) => syncFromServerSeats(updated))
          .catch(() => {});
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [stage, lockExpiresAt, sessionId, syncFromServerSeats]);

  const selectedSeats = useMemo(() => {
    const map = new Map(seats.map((s) => [s.id, s]));
    return selectedSeatIds.map((id) => map.get(id)).filter((s): s is SeatDTO => Boolean(s));
  }, [seats, selectedSeatIds]);

  const availableCount = useMemo(
    () => seats.filter((s) => s.status === 'available').length,
    [seats],
  );

  const handleToggleSeat = (seat: SeatDTO) => {
    if (stage !== 'select') return;
    if (seat.status === 'sold' || (seat.status === 'locked' && !seat.lockedBySelf)) {
      return;
    }

    setMaxLimitWarning(null);
    setSelectedSeatIds((prev) => {
      if (prev.includes(seat.id)) {
        return prev.filter((id) => id !== seat.id);
      }
      if (prev.length >= EVENT_INFO.maxSeatsPerTransaction) {
        setMaxLimitWarning(
          `Maximum of ${EVENT_INFO.maxSeatsPerTransaction} seats per transaction. Deselect a seat to pick ${seat.id}.`,
        );
        return prev;
      }
      return [...prev, seat.id];
    });
  };

  const handleRemoveSeat = (seatId: string) => {
    if (stage !== 'select') return;
    setMaxLimitWarning(null);
    setSelectedSeatIds((prev) => prev.filter((id) => id !== seatId));
  };

  const handleProceedToCheckout = async () => {
    if (selectedSeatIds.length === 0 || isLocking) return;
    setIsLocking(true);
    setMaxLimitWarning(null);
    setCheckoutError(null);
    setCheckoutFieldErrors(undefined);

    try {
      const response = await bookingRepository.lockSeats(sessionId, selectedSeatIds);
      syncFromServerSeats(response.seats);
      setSelectedSeatIds(response.lockedSeatIds);
      setLockExpiresAt(response.lockExpiresAt);
      setStage('checkout');
      setTimeout(() => {
        checkoutSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      if (err instanceof BookingConflictError) {
        if (err.seats) syncFromServerSeats(err.seats);
        setMaxLimitWarning(err.message);
      } else {
        setMaxLimitWarning('Could not lock selected seats. Please try again.');
      }
    } finally {
      setIsLocking(false);
    }
  };

  const handleCancelCheckout = async () => {
    setCheckoutError(null);
    setCheckoutFieldErrors(undefined);
    setLockExpiresAt(null);
    setStage('select');
    try {
      const updated = await bookingRepository.releaseSeats(sessionId);
      syncFromServerSeats(updated);
    } catch {}
  };

  const handleConfirmPayment = async (payload: {
    buyer: BuyerFormInput;
    paymentMethod: PaymentMethod;
    vaBank?: VirtualAccountBank;
  }) => {
    setIsSubmitting(true);
    setCheckoutError(null);
    setCheckoutFieldErrors(undefined);

    try {
      const result = await bookingRepository.confirmBooking({
        sessionId,
        seatIds: selectedSeatIds,
        paymentMethod: payload.paymentMethod,
        vaBank: payload.vaBank,
        buyer: payload.buyer,
      });
      syncFromServerSeats(result.seats);
      setSavedTickets(saveTicketToWallet(result.ticket));
      setIssuedTicket(result.ticket);
      setSelectedSeatIds([]);
      setLockExpiresAt(null);
      setStage('ticket');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof BookingConflictError) {
        if (err.seats) syncFromServerSeats(err.seats);
        if (err.fieldErrors) setCheckoutFieldErrors(err.fieldErrors);
        setCheckoutError(err.message);
      } else {
        setCheckoutError('Unable to finalize booking. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJumpToSeats = () => {
    if (stage === 'ticket') {
      setStage('select');
    }
    setTimeout(() => {
      document.getElementById('seat-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleMobileAndroidInstall = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    const btn = androidInstallTriggerRef.current?.querySelector('button');
    btn?.click();
  };

  return (
    <div id="top" className="min-h-screen bg-[#F8F7F4] text-zinc-900">
      <HeaderBar
        hasIssuedTicket={Boolean(issuedTicket)}
        onOpenLookup={() => setIsWalletOpen(true)}
        onViewTicket={() => {
          if (issuedTicket) {
            setStage('ticket');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onJumpToSeats={handleJumpToSeats}
      />

      {!isOnline && (
        <div
          role="status"
          className="print-hidden border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-950"
        >
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            <span>Offline Mode — Live seat booking paused. Saved E-Tickets are accessible in My Tickets.</span>
          </span>
        </div>
      )}

      {stage === 'checkout' && lockExpiresAt !== null && (
        <div className="print-hidden border-b border-amber-300/70 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-950">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-700" />
            <span>
              Seats <strong className="font-mono">{selectedSeatIds.join(', ')}</strong> locked for{' '}
              <strong className="font-mono tabular-nums">{formatCountdown(remainingSeconds)}</strong>{' '}
              — complete checkout before timer expires.
            </span>
          </span>
        </div>
      )}

      {stage === 'ticket' && issuedTicket ? (
        <main className="pb-24 md:pb-12">
          <DigitalTicketView
            ticket={issuedTicket}
            onBookAnother={() => {
              setStage('select');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </main>
      ) : (
        <main className="pb-24 md:pb-16">
          <EventHero
            availableCount={availableCount}
            totalSeats={seats.length || 70}
            onJumpToSeats={handleJumpToSeats}
            onOpenLookup={() => setIsWalletOpen(true)}
          />

          {/* Compact Android App Install Strip */}
          <div className="print-hidden mx-auto max-w-6xl px-4 pb-6 sm:px-6">
            <div
              ref={androidInstallTriggerRef}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white px-5 py-3.5"
            >
              <div className="text-xs text-zinc-600">
                <strong className="font-semibold text-zinc-950">Android &amp; Offline Ready</strong>
                <span aria-hidden="true" className="mx-2 text-zinc-300">
                  ·
                </span>
                <span>Install to your Android home screen or export the native Kotlin project in </span>
                <code className="font-mono text-[11px] text-zinc-800">android-app/</code>
              </div>
              <div className="flex items-center gap-2.5">
                {savedTickets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsWalletOpen(true)}
                    className="min-h-[44px] rounded-lg border border-zinc-300 bg-[#F8F7F4] px-3.5 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-200 transition-colors cursor-pointer"
                  >
                    My Tickets ({savedTickets.length})
                  </button>
                )}
                <PWAInstallButton variant="compact" />
              </div>
            </div>
          </div>

          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            {loadError ? (
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
                  <span>{loadError}</span>
                </div>
                {savedTickets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsWalletOpen(true)}
                    className="min-h-[44px] rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Open Saved Tickets ({savedTickets.length})
                  </button>
                )}
              </div>
            ) : isLoadingSeats ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm text-zinc-500">
                Loading live auditorium seat map...
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                <div className="space-y-8 lg:col-span-8">
                  <SeatMap
                    seats={seats}
                    selectedSeatIds={selectedSeatIds}
                    isCheckoutActive={stage === 'checkout'}
                    maxLimitWarning={maxLimitWarning}
                    onToggleSeat={handleToggleSeat}
                  />

                  {stage === 'checkout' && (
                    <div ref={checkoutSectionRef}>
                      <CheckoutPanel
                        lockedSeats={selectedSeats}
                        remainingSeconds={remainingSeconds}
                        isSubmitting={isSubmitting}
                        serverError={checkoutError}
                        serverFieldErrors={checkoutFieldErrors}
                        onConfirmPayment={handleConfirmPayment}
                        onCancelCheckout={handleCancelCheckout}
                      />
                    </div>
                  )}
                </div>

                <div className="lg:sticky lg:top-20 lg:col-span-4">
                  <BookingSummary
                    selectedSeats={selectedSeats}
                    isLocking={isLocking}
                    isCheckoutActive={stage === 'checkout'}
                    onRemoveSeat={handleRemoveSeat}
                    onProceedToCheckout={handleProceedToCheckout}
                  />
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      <footer className="print-hidden border-t border-zinc-200 bg-white pb-20 pt-6 md:pb-6">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6">
          <span>
            {EVENT_INFO.title} · {EVENT_INFO.date} · {EVENT_INFO.location}
          </span>
          <button
            type="button"
            onClick={() => setIsLookupOpen(true)}
            className="font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-950 cursor-pointer"
          >
            Verify Existing Booking Code
          </button>
        </div>
      </footer>

      <MobileBottomNav
        activeTab={stage === 'ticket' ? 'tickets' : 'seats'}
        savedTicketCount={savedTickets.length}
        onSelectSeats={handleJumpToSeats}
        onOpenWallet={() => setIsWalletOpen(true)}
        onInstallOrGuide={handleMobileAndroidInstall}
      />

      <TicketWalletDialog
        isOpen={isWalletOpen}
        tickets={savedTickets}
        onClose={() => setIsWalletOpen(false)}
        onSelectTicket={(ticket) => {
          setIssuedTicket(ticket);
          setStage('ticket');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenLookup={() => setIsLookupOpen(true)}
      />

      <TicketLookupDialog
        isOpen={isLookupOpen}
        onClose={() => setIsLookupOpen(false)}
        onTicketFound={(ticket) => {
          setSavedTickets(saveTicketToWallet(ticket));
          setIssuedTicket(ticket);
          setStage('ticket');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
