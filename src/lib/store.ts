import { promises as fs } from "node:fs";
import path from "node:path";

import { needsCollection, round } from "./domain";
import { seedDatabase } from "./seed";
import type { Bin, Customer, Database, Deposit, Pickup, WasteType } from "./types";

const DATA_FILE = path.join(process.cwd(), "data", "waste-data.json");

/** An expected, user-facing failure (bad input, missing record, full bin). */
export class DomainError extends Error {}

/**
 * Serialises writes. Every mutation is read-modify-write on one JSON file, so
 * two concurrent form submissions would otherwise be able to clobber each other.
 */
let queue: Promise<unknown> = Promise.resolve();

export async function readDb(): Promise<Database> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return JSON.parse(raw) as Database;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    const seeded = seedDatabase();
    await writeDb(seeded);
    return seeded;
  }
}

async function writeDb(db: Database): Promise<void> {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(db, null, 2), "utf8");
}

function mutate<T>(apply: (db: Database) => T): Promise<T> {
  const next = queue.then(async () => {
    const db = await readDb();
    const result = apply(db);
    await writeDb(db);
    return result;
  });
  // Keep the chain alive even if this mutation rejects.
  queue = next.catch(() => undefined);
  return next;
}

function nextId(db: Database, prefix: string): string {
  const n = (db.counters[prefix] ?? 0) + 1;
  db.counters[prefix] = n;
  return `${prefix}${String(n).padStart(3, "0")}`;
}

function findCustomer(db: Database, customerId: string): Customer {
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer) throw new DomainError(`No such customer: ${customerId}`);
  return customer;
}

function findBin(db: Database, binId: string): Bin {
  const bin = db.bins.find((b) => b.id === binId);
  if (!bin) throw new DomainError(`No such bin: ${binId}`);
  return bin;
}

function findPickup(db: Database, pickupId: string): Pickup {
  const pickup = db.pickups.find((p) => p.id === pickupId);
  if (!pickup) throw new DomainError(`No such pickup: ${pickupId}`);
  return pickup;
}

function openPickupFor(db: Database, binId: string): Pickup | undefined {
  return db.pickups.find((p) => p.binId === binId && p.status === "requested");
}

export function addCustomer(input: {
  name: string;
  address: string;
  phone: string;
}): Promise<Customer> {
  return mutate((db) => {
    const name = input.name.trim();
    const address = input.address.trim();
    if (!name) throw new DomainError("Customer name is required.");
    if (!address) throw new DomainError("Address is required.");

    const customer: Customer = {
      id: nextId(db, "C"),
      name,
      address,
      phone: input.phone.trim(),
    };
    db.customers.push(customer);
    return customer;
  });
}

export function addBin(input: {
  customerId: string;
  wasteType: WasteType;
  capacityKg: number;
}): Promise<Bin> {
  return mutate((db) => {
    findCustomer(db, input.customerId);
    if (!Number.isFinite(input.capacityKg) || input.capacityKg <= 0) {
      throw new DomainError("Capacity must be greater than zero.");
    }

    const bin: Bin = {
      id: nextId(db, "B"),
      customerId: input.customerId,
      wasteType: input.wasteType,
      capacityKg: round(input.capacityKg, 1),
      currentKg: 0,
    };
    db.bins.push(bin);
    return bin;
  });
}

/** Add waste to a bin, rejecting the wrong waste type or an overflow. */
export function recordDeposit(input: {
  binId: string;
  weightKg: number;
  wasteType: WasteType;
}): Promise<Deposit> {
  return mutate((db) => {
    const bin = findBin(db, input.binId);
    if (!Number.isFinite(input.weightKg) || input.weightKg <= 0) {
      throw new DomainError("Weight must be greater than zero.");
    }
    if (input.wasteType !== bin.wasteType) {
      throw new DomainError(
        `Bin ${bin.id} accepts ${bin.wasteType} waste, not ${input.wasteType}.`,
      );
    }
    if (bin.currentKg + input.weightKg > bin.capacityKg) {
      const free = round(bin.capacityKg - bin.currentKg, 1);
      throw new DomainError(
        `Bin ${bin.id} has only ${free} kg free — request a pickup before adding ${input.weightKg} kg.`,
      );
    }

    bin.currentKg = round(bin.currentKg + input.weightKg, 1);
    const deposit: Deposit = {
      id: nextId(db, "D"),
      binId: bin.id,
      wasteType: input.wasteType,
      weightKg: round(input.weightKg, 1),
      recordedAt: new Date().toISOString(),
    };
    db.deposits.push(deposit);
    return deposit;
  });
}

export function requestPickup(binId: string): Promise<Pickup> {
  return mutate((db) => createPickup(db, binId));
}

/** Raise a pickup for every full bin that does not already have one pending. */
export function requestDuePickups(): Promise<Pickup[]> {
  return mutate((db) =>
    db.bins
      .filter((bin) => needsCollection(bin) && !openPickupFor(db, bin.id))
      .map((bin) => createPickup(db, bin.id)),
  );
}

function createPickup(db: Database, binId: string): Pickup {
  const bin = findBin(db, binId);
  const pending = openPickupFor(db, bin.id);
  if (pending) {
    throw new DomainError(`Bin ${bin.id} already has pickup ${pending.id} pending.`);
  }

  const pickup: Pickup = {
    id: nextId(db, "P"),
    binId: bin.id,
    status: "requested",
    requestedAt: new Date().toISOString(),
    completedAt: null,
    collectedKg: 0,
  };
  db.pickups.push(pickup);
  return pickup;
}

/** Empty the bin and record how much was collected. */
export function completePickup(pickupId: string): Promise<Pickup> {
  return mutate((db) => {
    const pickup = findPickup(db, pickupId);
    if (pickup.status !== "requested") {
      throw new DomainError(`Pickup ${pickup.id} is already ${pickup.status}.`);
    }

    const bin = findBin(db, pickup.binId);
    pickup.collectedKg = bin.currentKg;
    pickup.completedAt = new Date().toISOString();
    pickup.status = "completed";
    bin.currentKg = 0;
    return pickup;
  });
}

export function cancelPickup(pickupId: string): Promise<Pickup> {
  return mutate((db) => {
    const pickup = findPickup(db, pickupId);
    if (pickup.status !== "requested") {
      throw new DomainError(`Pickup ${pickup.id} is already ${pickup.status}.`);
    }
    pickup.status = "cancelled";
    return pickup;
  });
}
