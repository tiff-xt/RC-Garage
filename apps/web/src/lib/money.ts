const formatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/**
 * Formats an amount as US dollars, such as "$159.99". Amounts are stored as
 * plain numbers, so supporting other currencies later only changes this.
 */
export function formatMoney(amount: number): string {
  return formatter.format(amount);
}
