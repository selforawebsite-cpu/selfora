export const pinPattern = /^[1-9][0-9]{5}$/;

export function calculateTotals(subtotal:number,coupon:string, coupons:Record<string,number> = {RADIANCE10:10}) {
  const discount = Math.floor(subtotal * (coupons[coupon.trim().toUpperCase()] ?? 0) / 100);
  const shipping = subtotal >= 999 || subtotal === 0 ? 0 : 79;
  return { subtotal,discount,shipping,total:subtotal-discount+shipping };
}

export function istDateTime(date:Date) {
  const shifted = new Date(date.getTime() + 330 * 60 * 1000).toISOString();
  return { date:shifted.slice(0,10), time:shifted.slice(11,16) };
}
