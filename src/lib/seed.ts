import type { Database } from "./types";

/**
 * Data the app starts with the first time it runs, so the dashboard has
 * something to show before anything is entered.
 */
export function seedDatabase(): Database {
  const hoursAgo = (hours: number) =>
    new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

  return {
    customers: [
      { id: "C001", name: "Maple Street Apartments", address: "12 Maple St", phone: "555-0142" },
      { id: "C002", name: "Riverside Café", address: "88 River Rd", phone: "555-0177" },
      { id: "C003", name: "Northgate Clinic", address: "4 Northgate Ave", phone: "555-0119" },
    ],
    bins: [
      { id: "B001", customerId: "C001", wasteType: "general", capacityKg: 240, currentKg: 96 },
      { id: "B002", customerId: "C001", wasteType: "recyclable", capacityKg: 240, currentKg: 210 },
      { id: "B003", customerId: "C002", wasteType: "organic", capacityKg: 120, currentKg: 105 },
      { id: "B004", customerId: "C002", wasteType: "general", capacityKg: 120, currentKg: 34 },
      { id: "B005", customerId: "C003", wasteType: "hazardous", capacityKg: 60, currentKg: 18 },
    ],
    deposits: [
      { id: "D001", binId: "B001", wasteType: "general", weightKg: 60, recordedAt: hoursAgo(52) },
      { id: "D002", binId: "B002", wasteType: "recyclable", weightKg: 120, recordedAt: hoursAgo(44) },
      { id: "D003", binId: "B003", wasteType: "organic", weightKg: 55, recordedAt: hoursAgo(30) },
      { id: "D004", binId: "B001", wasteType: "general", weightKg: 36, recordedAt: hoursAgo(21) },
      { id: "D005", binId: "B002", wasteType: "recyclable", weightKg: 90, recordedAt: hoursAgo(12) },
      { id: "D006", binId: "B004", wasteType: "general", weightKg: 34, recordedAt: hoursAgo(8) },
      { id: "D007", binId: "B003", wasteType: "organic", weightKg: 50, recordedAt: hoursAgo(5) },
      { id: "D008", binId: "B005", wasteType: "hazardous", weightKg: 18, recordedAt: hoursAgo(2) },
    ],
    pickups: [
      {
        id: "P001",
        binId: "B003",
        status: "requested",
        requestedAt: hoursAgo(4),
        completedAt: null,
        collectedKg: 0,
      },
    ],
    counters: { C: 3, B: 5, D: 8, P: 1 },
  };
}
