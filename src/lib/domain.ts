import type { Bin, Database, Deposit, WasteType } from "./types";

/** Disposal charge per kilogram, by waste type. */
export const RATE_PER_KG: Record<WasteType, number> = {
  general: 0.35,
  recyclable: 0.1,
  organic: 0.15,
  hazardous: 1.2,
};

/** A bin at or above this share of its capacity should be collected. */
export const COLLECTION_THRESHOLD = 0.8;

export const WASTE_TYPE_LABEL: Record<WasteType, string> = {
  general: "General",
  recyclable: "Recyclable",
  organic: "Organic",
  hazardous: "Hazardous",
};

/** Tailwind classes used to colour-code each waste type across the UI. */
export const WASTE_TYPE_STYLE: Record<WasteType, { badge: string; bar: string }> = {
  general: {
    badge: "bg-slate-100 text-slate-700 ring-slate-200",
    bar: "bg-slate-500",
  },
  recyclable: {
    badge: "bg-sky-100 text-sky-700 ring-sky-200",
    bar: "bg-sky-500",
  },
  organic: {
    badge: "bg-emerald-100 text-emerald-700 ring-emerald-200",
    bar: "bg-emerald-500",
  },
  hazardous: {
    badge: "bg-rose-100 text-rose-700 ring-rose-200",
    bar: "bg-rose-500",
  },
};

export function fillRatio(bin: Bin): number {
  return bin.capacityKg > 0 ? bin.currentKg / bin.capacityKg : 0;
}

export function needsCollection(bin: Bin): boolean {
  return fillRatio(bin) >= COLLECTION_THRESHOLD;
}

/** Total weight ever deposited per waste type, optionally for one customer. */
export function totalsByType(db: Database, customerId?: string): Record<WasteType, number> {
  const totals: Record<WasteType, number> = {
    general: 0,
    recyclable: 0,
    organic: 0,
    hazardous: 0,
  };
  const binsById = new Map(db.bins.map((bin) => [bin.id, bin]));

  for (const deposit of db.deposits) {
    if (customerId && binsById.get(deposit.binId)?.customerId !== customerId) continue;
    totals[deposit.wasteType] += deposit.weightKg;
  }

  for (const type of Object.keys(totals) as WasteType[]) {
    totals[type] = round(totals[type]);
  }
  return totals;
}

/** Share of waste diverted from landfill (recyclable + organic), as a percentage. */
export function recyclingRate(db: Database, customerId?: string): number {
  const totals = totalsByType(db, customerId);
  const total = sum(Object.values(totals));
  if (total === 0) return 0;
  return round(((totals.recyclable + totals.organic) / total) * 100, 1);
}

export type InvoiceLine = {
  wasteType: WasteType;
  weightKg: number;
  ratePerKg: number;
  amount: number;
};

export type Invoice = {
  customerId: string;
  lines: InvoiceLine[];
  total: number;
};

/** Charge a customer for everything they have deposited so far. */
export function invoiceFor(db: Database, customerId: string): Invoice {
  const totals = totalsByType(db, customerId);
  const lines: InvoiceLine[] = (Object.keys(totals) as WasteType[])
    .filter((type) => totals[type] > 0)
    .map((type) => ({
      wasteType: type,
      weightKg: totals[type],
      ratePerKg: RATE_PER_KG[type],
      amount: round(totals[type] * RATE_PER_KG[type], 2),
    }));

  return {
    customerId,
    lines,
    total: round(sum(lines.map((line) => line.amount)), 2),
  };
}

export function recentDeposits(db: Database, limit = 8): Deposit[] {
  return [...db.deposits].reverse().slice(0, limit);
}

export function formatKg(kg: number): string {
  return `${kg.toFixed(1)} kg`;
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
