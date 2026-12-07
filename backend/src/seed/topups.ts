import { Random } from './random';

export interface PlannedTopup {
  amountTzs: number;
  createdAt: Date;
}

// The balance formula is: balance = total top-ups - litres used * price.
// So to land on a chosen balance, the top-ups must add up to: cost + target balance.
export function requiredTopupTotal(litresUsed: number, pricePerLitre: number, targetBalanceTzs: number): number {
  return Math.ceil(litresUsed * pricePerLitre) + targetBalanceTzs;
}

// Splits the total into 2 to 4 whole-shilling top-ups. The first one is paid just before
// the first reading; the rest are spread at random times until the last reading.
export function planTopups(
  random: Random,
  totalTzs: number,
  firstReadingMs: number,
  lastReadingMs: number,
): PlannedTopup[] {
  const count = random.int(2, 4);
  const amounts: number[] = [];
  let allocated = 0;
  for (let i = 0; i < count - 1; i++) {
    const amount = Math.round((totalTzs / count) * random.between(0.7, 1.3));
    amounts.push(amount);
    allocated += amount;
  }
  amounts.push(totalTzs - allocated); // the last one takes whatever is left, always above 0

  return amounts.map((amountTzs, index) => ({
    amountTzs,
    createdAt: new Date(
      index === 0
        ? firstReadingMs - 2 * 3_600_000
        : firstReadingMs + random.next() * (lastReadingMs - firstReadingMs),
    ),
  }));
}