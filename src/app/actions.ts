"use server";

import { revalidatePath } from "next/cache";

import { type ActionState } from "@/lib/action-state";
import {
  DomainError,
  addBin,
  addCustomer,
  cancelPickup,
  completePickup,
  recordDeposit,
  requestDuePickups,
  requestPickup,
} from "@/lib/store";
import { WASTE_TYPES, type WasteType } from "@/lib/types";

/**
 * Runs a mutation and turns an expected `DomainError` into a message the form
 * can show, instead of an unhandled error boundary.
 */
async function run(work: () => Promise<string>): Promise<ActionState> {
  try {
    const message = await work();
    revalidatePath("/", "layout");
    return { status: "success", message };
  } catch (error) {
    if (error instanceof DomainError) {
      return { status: "error", message: error.message };
    }
    throw error;
  }
}

function text(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value : "";
}

function number(formData: FormData, field: string): number {
  return Number.parseFloat(text(formData, field));
}

function wasteType(formData: FormData, field: string): WasteType {
  const value = text(formData, field) as WasteType;
  if (!WASTE_TYPES.includes(value)) {
    throw new DomainError(`"${value}" is not a valid waste type.`);
  }
  return value;
}

export async function createCustomerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return run(async () => {
    const customer = await addCustomer({
      name: text(formData, "name"),
      address: text(formData, "address"),
      phone: text(formData, "phone"),
    });
    return `Added ${customer.name} (${customer.id}).`;
  });
}

export async function createBinAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return run(async () => {
    const bin = await addBin({
      customerId: text(formData, "customerId"),
      wasteType: wasteType(formData, "wasteType"),
      capacityKg: number(formData, "capacityKg"),
    });
    return `Added ${bin.wasteType} bin ${bin.id} (${bin.capacityKg} kg).`;
  });
}

export async function recordDepositAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return run(async () => {
    const deposit = await recordDeposit({
      binId: text(formData, "binId"),
      weightKg: number(formData, "weightKg"),
      wasteType: wasteType(formData, "wasteType"),
    });
    return `Logged ${deposit.weightKg} kg into bin ${deposit.binId}.`;
  });
}

export async function requestPickupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return run(async () => {
    const pickup = await requestPickup(text(formData, "binId"));
    return `Pickup ${pickup.id} requested for bin ${pickup.binId}.`;
  });
}

export async function requestDuePickupsAction(
  _prev: ActionState,
  _formData: FormData,
): Promise<ActionState> {
  return run(async () => {
    const pickups = await requestDuePickups();
    if (pickups.length === 0) return "No bins are due for collection.";
    return `Requested ${pickups.length} pickup${pickups.length === 1 ? "" : "s"}.`;
  });
}

export async function completePickupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return run(async () => {
    const pickup = await completePickup(text(formData, "pickupId"));
    return `Collected ${pickup.collectedKg} kg from bin ${pickup.binId}.`;
  });
}

export async function cancelPickupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return run(async () => {
    const pickup = await cancelPickup(text(formData, "pickupId"));
    return `Pickup ${pickup.id} cancelled.`;
  });
}
