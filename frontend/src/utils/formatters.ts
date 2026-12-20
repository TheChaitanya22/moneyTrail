/**
 * Formats a numeric amount or string into Indian Rupee currency format (e.g. ₹1,23,456.78)
 */
export function formatINR(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(Number(amount))) {
    return '₹0.00';
  }

  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Formats an ISO date string (YYYY-MM-DD or timestamp) safely in local calendar time (e.g. 15 Oct 2026)
 */
export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  const date = isoDateOnly
    ? new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]))
    : new Date(dateStr);

  if (isNaN(date.getTime())) {
    return dateStr;
  }

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
