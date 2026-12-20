const CURRENCY_SYMBOLS: Record<string, string> = {
    eur: 'EUR',
    usd: 'USD',
    mad: 'MAD',
};

export function formatCurrency(
    amount: number | null | undefined,
    currencyCode: string | null | undefined = 'eur',
): string {
    if (amount === null || amount === undefined) {
        return '-';
    }
    const code = (currencyCode ?? 'eur').toLowerCase();
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: CURRENCY_SYMBOLS[code] ?? code.toUpperCase(),
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
}

export function formatPercent(value: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    }).format(value / 100);
}
