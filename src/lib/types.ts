export const WASTE_TYPES = ["general", "recyclable", "organic", "hazardous"] as const;

export type WasteType = (typeof WASTE_TYPES)[number];

export type PickupStatus = "requested" | "completed" | "cancelled";

export type Customer = {
  id: string;
  name: string;
  address: string;
  phone: string;
};

export type Bin = {
  id: string;
  customerId: string;
  wasteType: WasteType;
  capacityKg: number;
  currentKg: number;
};

export type Deposit = {
  id: string;
  binId: string;
  wasteType: WasteType;
  weightKg: number;
  recordedAt: string;
};

export type Pickup = {
  id: string;
  binId: string;
  status: PickupStatus;
  requestedAt: string;
  completedAt: string | null;
  collectedKg: number;
};

export type Database = {
  customers: Customer[];
  bins: Bin[];
  deposits: Deposit[];
  pickups: Pickup[];
  counters: Record<string, number>;
};
