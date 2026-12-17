export type SeatZone = 'VVIP' | 'VIP' | 'CAT 1';

export type SeatStatus = 'available' | 'locked' | 'sold';

export type PaymentMethod = 'qris' | 'va';

export type VirtualAccountBank = 'BCA' | 'Mandiri' | 'BNI' | 'BRI';

export interface ZoneConfig {
  id: SeatZone;
  label: string;
  price: number;
  rows: string[];
  colorHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  borderAccentClass: string;
  description: string;
}

export interface SeatDTO {
  id: string;
  row: string;
  number: number;
  block: 'left' | 'right';
  zone: SeatZone;
  price: number;
  status: SeatStatus;
  lockedBySelf: boolean;
  lockExpiresAt: number | null;
}

export interface BuyerFormInput {
  fullName: string;
  email: string;
  whatsapp: string;
  identityNumber: string;
}

export interface ConfirmBookingRequest {
  sessionId: string;
  seatIds: string[];
  paymentMethod: PaymentMethod;
  vaBank?: VirtualAccountBank;
  buyer: BuyerFormInput;
}

export interface DigitalTicket {
  bookingCode: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventLocation: string;
  buyerName: string;
  zoneCategories: SeatZone[];
  seatIds: string[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  vaBank?: VirtualAccountBank;
  issuedAt: string;
  maskedIdentityRef: string;
}

export interface LockSeatsResponse {
  seats: SeatDTO[];
  lockedSeatIds: string[];
  lockExpiresAt: number;
}

export const EVENT_INFO = {
  title: 'Judul Pertunjukkan',
  date: 'December 01–02, 2026',
  time: '08.00 WIB – 09.30 WIB',
  location: 'Korean',
  maxSeatsPerTransaction: 2,
  lockDurationSeconds: 10 * 60,
  lockDurationMs: 10 * 60 * 1000,
} as const;

export const ZONE_CONFIGS: Record<SeatZone, ZoneConfig> = {
  VVIP: {
    id: 'VVIP',
    label: 'VVIP',
    price: 100_000,
    rows: ['A', 'B'],
    colorHex: '#D4AF37',
    badgeBgClass: 'bg-amber-400',
    badgeTextClass: 'text-amber-950',
    borderAccentClass: 'border-t-amber-400',
    description: 'Front-row stage proximity',
  },
  VIP: {
    id: 'VIP',
    label: 'VIP',
    price: 75_000,
    rows: ['C', 'D'],
    colorHex: '#EC4899',
    badgeBgClass: 'bg-pink-400',
    badgeTextClass: 'text-pink-950',
    borderAccentClass: 'border-t-pink-400',
    description: 'Elevated center sightline',
  },
  'CAT 1': {
    id: 'CAT 1',
    label: 'CAT 1',
    price: 50_000,
    rows: ['E', 'F', 'G'],
    colorHex: '#EAB308',
    badgeBgClass: 'bg-yellow-300',
    badgeTextClass: 'text-yellow-950',
    borderAccentClass: 'border-t-yellow-400',
    description: 'Full-hall panoramic view',
  },
};

export const ROW_ORDER = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
export const SEATS_PER_ROW = 10;
export const LEFT_BLOCK_COUNT = 5;

export function getZoneForRow(row: string): ZoneConfig {
  if (row === 'A' || row === 'B') return ZONE_CONFIGS.VVIP;
  if (row === 'C' || row === 'D') return ZONE_CONFIGS.VIP;
  return ZONE_CONFIGS['CAT 1'];
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp ${safe.toLocaleString('en-US')}`;
}

export function formatCountdown(remainingSeconds: number): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
