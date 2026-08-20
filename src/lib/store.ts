import type { PoolClient } from "pg";

import { COLLECTION_THRESHOLD, round } from "./domain";
import { query, transaction } from "./db";
import type { Bin, Customer, Database, Deposit, Pickup, WasteType } from "./types";

/** An expected, user-facing failure (bad input, missing record, full bin). */
export class DomainError extends Error {}

type BinRow = {
  id: string;
  customer_id: string;
  waste_type: WasteType;
  capacity_kg: number;
  current_kg: number;
};

type DepositRow = {
  id: string;
  bin_id: string;
  waste_type: WasteType;
  weight_kg: number;
  recorded_at: Date;
};

type PickupRow = {
  id: string;
  bin_id: string;
  status: Pickup["status"];
  requested_at: Date;
  completed_at: Date | null;
  collected_kg: number;
};

const toBin = (row: BinRow): Bin => ({
  id: row.id,
  customerId: row.customer_id,
  wasteType: row.waste_type,
  capacityKg: row.capacity_kg,
  currentKg: row.current_kg,
});

const toDeposit = (row: DepositRow): Deposit => ({
  id: row.id,
  binId: row.bin_id,
  wasteType: row.waste_type,
  weightKg: row.weight_kg,
  recordedAt: row.recorded_at.toISOString(),
});

const toPickup = (row: PickupRow): Pickup => ({
  id: row.id,
  binId: row.bin_id,
  status: row.status,
  requestedAt: row.requested_at.toISOString(),
  completedAt: row.completed_at ? row.completed_at.toISOString() : null,
  collectedKg: row.collected_kg,
});

/**
 * Everything the pages render, in one shot. The dataset is small enough that
 * four ordered queries beat spreading bespoke queries across the components.
 */
export async function readDb(): Promise<Database> {
  const [customers, bins, deposits, pickups] = await Promise.all([
    query<Customer>("select id, name, address, phone from customers order by id"),
    query<BinRow>(
      "select id, customer_id, waste_type, capacity_kg, current_kg from bins order by id",
    ),
    query<DepositRow>(
      "select id, bin_id, waste_type, weight_kg, recorded_at from deposits order by recorded_at, id",
    ),
    query<PickupRow>(
      "select id, bin_id, status, requested_at, completed_at, collected_kg from pickups order by id",
    ),
  ]);

  return {
    customers,
    bins: bins.map(toBin),
    deposits: deposits.map(toDeposit),
    pickups: pickups.map(toPickup),
  };
}

export async function addCustomer(input: {
  name: string;
  address: string;
  phone: string;
}): Promise<Customer> {
  const name = input.name.trim();
  const address = input.address.trim();
  if (!name) throw new DomainError("Customer name is required.");
  if (!address) throw new DomainError("Address is required.");

  const [customer] = await query<Customer>(
    `insert into customers (name, address, phone)
     values ($1, $2, $3)
     returning id, name, address, phone`,
    [name, address, input.phone.trim()],
  );
  return customer;
}

export async function addBin(input: {
  customerId: string;
  wasteType: WasteType;
  capacityKg: number;
}): Promise<Bin> {
  if (!Number.isFinite(input.capacityKg) || input.capacityKg <= 0) {
    throw new DomainError("Capacity must be greater than zero.");
  }

  const [customer] = await query<{ id: string }>("select id from customers where id = $1", [
    input.customerId,
  ]);
  if (!customer) throw new DomainError(`No such customer: ${input.customerId}`);

  const [bin] = await query<BinRow>(
    `insert into bins (customer_id, waste_type, capacity_kg)
     values ($1, $2, $3)
     returning id, customer_id, waste_type, capacity_kg, current_kg`,
    [input.customerId, input.wasteType, round(input.capacityKg, 1)],
  );
  return toBin(bin);
}

/** Locks the bin row for the rest of the transaction. */
async function lockBin(client: PoolClient, binId: string): Promise<Bin> {
  const { rows } = await client.query<BinRow>(
    `select id, customer_id, waste_type, capacity_kg, current_kg
     from bins where id = $1 for update`,
    [binId],
  );
  if (rows.length === 0) throw new DomainError(`No such bin: ${binId}`);
  return toBin(rows[0]);
}

/** Add waste to a bin, rejecting the wrong waste type or an overflow. */
export function recordDeposit(input: {
  binId: string;
  weightKg: number;
  wasteType: WasteType;
}): Promise<Deposit> {
  if (!Number.isFinite(input.weightKg) || input.weightKg <= 0) {
    throw new DomainError("Weight must be greater than zero.");
  }

  return transaction(async (client) => {
    const bin = await lockBin(client, input.binId);
    if (input.wasteType !== bin.wasteType) {
      throw new DomainError(
        `Bin ${bin.id} accepts ${bin.wasteType} waste, not ${input.wasteType}.`,
      );
    }

    const weightKg = round(input.weightKg, 1);
    if (bin.currentKg + weightKg > bin.capacityKg) {
      const free = round(bin.capacityKg - bin.currentKg, 1);
      throw new DomainError(
        `Bin ${bin.id} has only ${free} kg free — request a pickup before adding ${weightKg} kg.`,
      );
    }

    await client.query("update bins set current_kg = current_kg + $2 where id = $1", [
      bin.id,
      weightKg,
    ]);
    const { rows } = await client.query<DepositRow>(
      `insert into deposits (bin_id, waste_type, weight_kg)
       values ($1, $2, $3)
       returning id, bin_id, waste_type, weight_kg, recorded_at`,
      [bin.id, input.wasteType, weightKg],
    );
    return toDeposit(rows[0]);
  });
}

export function requestPickup(binId: string): Promise<Pickup> {
  return transaction(async (client) => {
    const bin = await lockBin(client, binId);
    const { rows: pending } = await client.query<{ id: string }>(
      "select id from pickups where bin_id = $1 and status = 'requested'",
      [bin.id],
    );
    if (pending.length > 0) {
      throw new DomainError(`Bin ${bin.id} already has pickup ${pending[0].id} pending.`);
    }

    const { rows } = await client.query<PickupRow>(
      `insert into pickups (bin_id)
       values ($1)
       returning id, bin_id, status, requested_at, completed_at, collected_kg`,
      [bin.id],
    );
    return toPickup(rows[0]);
  });
}

/** Raise a pickup for every full bin that does not already have one pending. */
export function requestDuePickups(): Promise<Pickup[]> {
  return transaction(async (client) => {
    const { rows } = await client.query<PickupRow>(
      `insert into pickups (bin_id)
       select b.id
       from bins b
       where b.current_kg >= b.capacity_kg * $1
         and not exists (
           select 1 from pickups p where p.bin_id = b.id and p.status = 'requested'
         )
       order by b.id
       returning id, bin_id, status, requested_at, completed_at, collected_kg`,
      [COLLECTION_THRESHOLD],
    );
    return rows.map(toPickup);
  });
}

/** Empty the bin and record how much was collected. */
export function completePickup(pickupId: string): Promise<Pickup> {
  return transaction(async (client) => {
    const pickup = await lockPickup(client, pickupId);
    const bin = await lockBin(client, pickup.binId);

    await client.query("update bins set current_kg = 0 where id = $1", [bin.id]);
    const { rows } = await client.query<PickupRow>(
      `update pickups
       set status = 'completed', completed_at = now(), collected_kg = $2
       where id = $1
       returning id, bin_id, status, requested_at, completed_at, collected_kg`,
      [pickup.id, bin.currentKg],
    );
    return toPickup(rows[0]);
  });
}

export function cancelPickup(pickupId: string): Promise<Pickup> {
  return transaction(async (client) => {
    const pickup = await lockPickup(client, pickupId);
    const { rows } = await client.query<PickupRow>(
      `update pickups set status = 'cancelled' where id = $1
       returning id, bin_id, status, requested_at, completed_at, collected_kg`,
      [pickup.id],
    );
    return toPickup(rows[0]);
  });
}

/** Locks a pickup and insists it is still open. */
async function lockPickup(client: PoolClient, pickupId: string): Promise<Pickup> {
  const { rows } = await client.query<PickupRow>(
    `select id, bin_id, status, requested_at, completed_at, collected_kg
     from pickups where id = $1 for update`,
    [pickupId],
  );
  if (rows.length === 0) throw new DomainError(`No such pickup: ${pickupId}`);

  const pickup = toPickup(rows[0]);
  if (pickup.status !== "requested") {
    throw new DomainError(`Pickup ${pickup.id} is already ${pickup.status}.`);
  }
  return pickup;
}
