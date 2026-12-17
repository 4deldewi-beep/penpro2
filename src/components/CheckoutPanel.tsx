import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  Clock,
  Copy,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  formatCountdown,
  formatRupiah,
  type BuyerFormInput,
  type PaymentMethod,
  type SeatDTO,
  type VirtualAccountBank,
} from '../shared/types.ts';
import {
  sanitizeDigitsOnly,
  validateAndSanitizeBuyerInput,
} from '../shared/security.ts';

interface CheckoutPanelProps {
  lockedSeats: SeatDTO[];
  remainingSeconds: number;
  isSubmitting: boolean;
  serverError: string | null;
  serverFieldErrors?: Partial<Record<keyof BuyerFormInput, string>>;
  onConfirmPayment: (payload: {
    buyer: BuyerFormInput;
    paymentMethod: PaymentMethod;
    vaBank?: VirtualAccountBank;
  }) => Promise<void>;
  onCancelCheckout: () => void;
}

const VA_BANK_PREFIX: Record<VirtualAccountBank, string> = {
  BCA: '88010',
  Mandiri: '89020',
  BNI: '88088',
  BRI: '88810',
};

export const CheckoutPanel: React.FC<CheckoutPanelProps> = ({
  lockedSeats,
  remainingSeconds,
  isSubmitting,
  serverError,
  serverFieldErrors,
  onConfirmPayment,
  onCancelCheckout,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [identityNumber, setIdentityNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [vaBank, setVaBank] = useState<VirtualAccountBank>('BCA');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof BuyerFormInput, string>>>({});
  const [cooldownSec, setCooldownSec] = useState(0);
  const [copiedVa, setCopiedVa] = useState(false);

  useEffect(() => {
    if (serverFieldErrors) {
      setFieldErrors(serverFieldErrors);
    }
  }, [serverFieldErrors]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const totalAmount = lockedSeats.reduce((sum, s) => sum + s.price, 0);
  const isUrgent = remainingSeconds <= 120;

  // Deterministic simulated VA number based on bank + locked seat codes
  const seatNumericSeed = lockedSeats
    .map((s) => `${s.row.charCodeAt(0)}${String(s.number).padStart(2, '0')}`)
    .join('')
    .slice(0, 8)
    .padEnd(8, '0');
  const simulatedVaNumber = `${VA_BANK_PREFIX[vaBank]} ${seatNumericSeed.slice(0, 4)} ${seatNumericSeed.slice(4, 8)} 2026`;

  const handleCopyVa = async () => {
    try {
      await navigator.clipboard.writeText(simulatedVaNumber.replace(/\s+/g, ''));
      setCopiedVa(true);
      setTimeout(() => setCopiedVa(false), 2000);
    } catch {
      // Ignore clipboard permission denials in sandboxed iframes
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || cooldownSec > 0) return;

    const validation = validateAndSanitizeBuyerInput({
      fullName,
      email,
      whatsapp,
      identityNumber,
    });

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setCooldownSec(3);
    await onConfirmPayment({
      buyer: validation.sanitized,
      paymentMethod,
      vaBank: paymentMethod === 'va' ? vaBank : undefined,
    });
  };

  return (
    <section
      aria-labelledby="checkout-heading"
      className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8"
    >
      {/* 10-Minute Seat Lock Countdown Header */}
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="checkout-heading" className="font-display text-xl font-bold text-zinc-950">
            Buyer Details &amp; Payment
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Seats{' '}
            <span className="font-mono font-semibold text-zinc-950">
              {lockedSeats.map((s) => s.id).join(', ')}
            </span>{' '}
            are reserved for your session.
          </p>
        </div>

        <div
          role="timer"
          aria-live="polite"
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 ${
            isUrgent
              ? 'border-red-300 bg-red-50 text-red-900'
              : 'border-zinc-200 bg-[#F8F7F4] text-zinc-950'
          }`}
        >
          <Clock className={`h-4 w-4 ${isUrgent ? 'text-red-600' : 'text-zinc-600'}`} />
          <div>
            <div className="text-[11px] font-medium leading-none opacity-75">Seat Lock Timer</div>
            <div className="font-mono tabular-nums mt-0.5 text-lg font-bold leading-none">
              {formatCountdown(remainingSeconds)}
            </div>
          </div>
        </div>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
        {/* Buyer Form Fields */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="buyer-full-name" className="block text-xs font-semibold text-zinc-800">
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="buyer-full-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              maxLength={80}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: undefined }));
              }}
              placeholder="e.g. Nadia Putri Pratama"
              className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/15"
            />
            {fieldErrors.fullName && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
            )}
          </div>

          <div>
            <label htmlFor="buyer-email" className="block text-xs font-semibold text-zinc-800">
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="buyer-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={120}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
              }}
              placeholder="e.g. nadia@example.com"
              className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/15"
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="buyer-whatsapp" className="block text-xs font-semibold text-zinc-800">
              WhatsApp Number (Digits Only) <span className="text-red-600">*</span>
            </label>
            <input
              id="buyer-whatsapp"
              name="whatsapp"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              required
              maxLength={15}
              value={whatsapp}
              onChange={(e) => {
                setWhatsapp(sanitizeDigitsOnly(e.target.value, 15));
                if (fieldErrors.whatsapp) setFieldErrors((p) => ({ ...p, whatsapp: undefined }));
              }}
              placeholder="e.g. 081234567890"
              className="font-mono tabular-nums mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/15"
            />
            {fieldErrors.whatsapp && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.whatsapp}</p>
            )}
          </div>

          <div>
            <label htmlFor="buyer-identity" className="block text-xs font-semibold text-zinc-800">
              National ID (NIK) / Student ID (Digits Only) <span className="text-red-600">*</span>
            </label>
            <input
              id="buyer-identity"
              name="identityNumber"
              type="text"
              inputMode="numeric"
              required
              maxLength={16}
              value={identityNumber}
              onChange={(e) => {
                setIdentityNumber(sanitizeDigitsOnly(e.target.value, 16));
                if (fieldErrors.identityNumber) {
                  setFieldErrors((p) => ({ ...p, identityNumber: undefined }));
                }
              }}
              placeholder="8–16 digit NIK or Student ID"
              className="font-mono tabular-nums mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-2 focus:ring-zinc-950/15"
            />
            {fieldErrors.identityNumber ? (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.identityNumber}</p>
            ) : (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-zinc-500">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <span>Hashed &amp; masked automatically; full ID is never displayed publicly.</span>
              </p>
            )}
          </div>
        </div>

        {/* Simulated Payment Selection */}
        <div className="border-t border-zinc-200 pt-6">
          <h3 className="font-display text-base font-bold text-zinc-950">Payment Method</h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            Choose a simulated payment channel to issue your e-ticket immediately.
          </p>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentMethod('qris')}
              aria-pressed={paymentMethod === 'qris'}
              className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                paymentMethod === 'qris'
                  ? 'border-2 border-zinc-950 bg-[#F8F7F4]'
                  : 'border-zinc-200 bg-white hover:bg-zinc-50'
              }`}
            >
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-zinc-900" />
              <div>
                <div className="text-sm font-semibold text-zinc-950">QRIS Instant Payment</div>
                <div className="mt-0.5 text-xs text-zinc-500">
                  GoPay, OVO, DANA, ShopeePay, BCA Mobile
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('va')}
              aria-pressed={paymentMethod === 'va'}
              className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                paymentMethod === 'va'
                  ? 'border-2 border-zinc-950 bg-[#F8F7F4]'
                  : 'border-zinc-200 bg-white hover:bg-zinc-50'
              }`}
            >
              <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-zinc-900" />
              <div>
                <div className="text-sm font-semibold text-zinc-950">Virtual Account Transfer</div>
                <div className="mt-0.5 text-xs text-zinc-500">
                  Automatic verification via BCA, Mandiri, BNI, BRI
                </div>
              </div>
            </button>
          </div>

          {/* Payment Instructions Panel */}
          {paymentMethod === 'qris' ? (
            <div className="mt-4 rounded-xl border border-zinc-200 bg-[#F8F7F4] p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-xs font-semibold text-zinc-900">
                    QRIS Merchant Reference (Simulated)
                  </div>
                  <div className="mt-1 text-xs text-zinc-600">
                    Merchant: <span className="font-semibold text-zinc-900">Judul Pertunjukkan Box Office</span>
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-zinc-500">
                    NMID: ID1026008941221
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-right">
                  <div className="text-[11px] text-zinc-500">Exact Payment</div>
                  <div className="font-mono tabular-nums text-base font-bold text-zinc-950">
                    {formatRupiah(totalAmount)}
                  </div>
                </div>
              </div>
              <ol className="mt-4 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-600">
                <li>Open your preferred Indonesian e-wallet or mobile banking application.</li>
                <li>
                  Select QRIS Pay and verify merchant name{' '}
                  <span className="font-semibold text-zinc-800">Judul Pertunjukkan Box Office</span>.
                </li>
                <li>
                  Confirm the exact total of{' '}
                  <span className="font-mono font-semibold text-zinc-900">
                    {formatRupiah(totalAmount)}
                  </span>{' '}
                  and click &ldquo;Confirm Payment&rdquo; below to generate your E-Ticket.
                </li>
              </ol>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-zinc-200 bg-[#F8F7F4] p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-zinc-700">Select Bank:</span>
                {(['BCA', 'Mandiri', 'BNI', 'BRI'] as const).map((bank) => (
                  <button
                    key={bank}
                    type="button"
                    onClick={() => setVaBank(bank)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      vaBank === bank
                        ? 'bg-zinc-950 text-white'
                        : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
                    }`}
                  >
                    {bank}
                  </button>
                ))}
              </div>

              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-[11px] font-medium text-zinc-500">
                    {vaBank} Virtual Account Number (Simulated)
                  </div>
                  <div className="font-mono tabular-nums mt-0.5 text-lg font-bold tracking-wide text-zinc-950">
                    {simulatedVaNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyVa}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-zinc-300 bg-[#F8F7F4] px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-200 transition-colors cursor-pointer sm:self-center"
                >
                  {copiedVa ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy VA</span>
                    </>
                  )}
                </button>
              </div>

              <ol className="mt-4 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-600">
                <li>Open {vaBank} Mobile Banking / ATM and choose Virtual Account Transfer.</li>
                <li>Enter the Virtual Account number shown above.</li>
                <li>
                  Ensure the transfer amount matches{' '}
                  <span className="font-mono font-semibold text-zinc-900">
                    {formatRupiah(totalAmount)}
                  </span>{' '}
                  (zero admin fees), then click &ldquo;Confirm Payment&rdquo;.
                </li>
              </ol>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancelCheckout}
            className="rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Cancel &amp; Release Seats
          </button>

          <button
            type="submit"
            disabled={isSubmitting || cooldownSec > 0}
            className="rounded-xl bg-zinc-950 px-6 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950 transition-colors cursor-pointer"
          >
            {isSubmitting
              ? 'Verifying & Issuing Ticket...'
              : cooldownSec > 0
                ? `Please wait (${cooldownSec}s)...`
                : `Confirm Payment · ${formatRupiah(totalAmount)}`}
          </button>
        </div>
      </form>
    </section>
  );
};
