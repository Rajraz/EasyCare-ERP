export type ExpiryStatus = 'expired' | 'expiring_soon' | 'valid' | 'unknown';

export interface ExpiryInfo {
  status: ExpiryStatus;
  daysLeft: number | null;
  badgeLabel: string;
  isExpired: boolean;
  isExpiringSoon: boolean;
}

/**
 * Parses common hospital expiry date formats into a local Date (end of day).
 * Supports DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD, MM-YYYY, MM/YYYY, YYYY-MM, and ISO strings.
 */
export function parseExpiryDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const s = raw.trim().split(' ')[0];
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    const d = new Date(year, month - 1, day, 23, 59, 59, 999);
    return isNaN(d.getTime()) ? null : d;
  }

  // DD-MM-YYYY or DD/MM/YYYY
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]);
    const year = Number(m[3]);
    const d = new Date(year, month - 1, day, 23, 59, 59, 999);
    return isNaN(d.getTime()) ? null : d;
  }

  // MM-YYYY or MM/YYYY -> last day of month
  m = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (m) {
    const month = Number(m[1]);
    const year = Number(m[2]);
    const d = new Date(year, month, 0, 23, 59, 59, 999);
    return isNaN(d.getTime()) ? null : d;
  }

  // YYYY-MM -> last day of month
  m = s.match(/^(\d{4})[-/](\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const d = new Date(year, month, 0, 23, 59, 59, 999);
    return isNaN(d.getTime()) ? null : d;
  }

  const fallback = new Date(raw);
  if (isNaN(fallback.getTime())) return null;
  fallback.setHours(23, 59, 59, 999);
  return fallback;
}

/**
 * Classifies a product's expiry status relative to today.
 * Defaults to a 90-day "Expiring Soon" window.
 */
export function getExpiryInfo(expiryDate?: string | null, soonDays = 90): ExpiryInfo {
  const exp = parseExpiryDate(expiryDate);
  if (!exp) {
    return {
      status: 'unknown',
      daysLeft: null,
      badgeLabel: '',
      isExpired: false,
      isExpiringSoon: false,
    };
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const expDayStart = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate()).getTime();
  const daysLeft = Math.round((expDayStart - todayStart) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return {
      status: 'expired',
      daysLeft,
      badgeLabel: 'Expired',
      isExpired: true,
      isExpiringSoon: false,
    };
  }

  if (daysLeft <= soonDays) {
    return {
      status: 'expiring_soon',
      daysLeft,
      badgeLabel: daysLeft === 0 ? 'Expires Today' : `Exp in ${daysLeft}d`,
      isExpired: false,
      isExpiringSoon: true,
    };
  }

  return {
    status: 'valid',
    daysLeft,
    badgeLabel: 'Valid',
    isExpired: false,
    isExpiringSoon: false,
  };
}
