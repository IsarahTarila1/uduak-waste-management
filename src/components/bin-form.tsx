"use client";

import { useActionState } from "react";

import { createBinAction } from "@/app/actions";
import { IDLE } from "@/lib/action-state";
import { WASTE_TYPE_LABEL } from "@/lib/domain";
import { WASTE_TYPES } from "@/lib/types";
import { FormMessage, SubmitButton, fieldClass, labelClass } from "./form-bits";

export function BinForm({ customers }: { customers: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState(createBinAction, IDLE);

  if (customers.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Add a customer first — every bin belongs to one.
      </p>
    );
  }

  return (
    <form action={formAction}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          <span className={labelClass}>Customer</span>
          <select name="customerId" required defaultValue="" className={fieldClass}>
            <option value="" disabled>
              Select a customer
            </option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name} ({customer.id})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Waste type</span>
          <select name="wasteType" defaultValue="general" className={fieldClass}>
            {WASTE_TYPES.map((type) => (
              <option key={type} value={type}>
                {WASTE_TYPE_LABEL[type]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Capacity (kg)</span>
          <input
            name="capacityKg"
            type="number"
            min="1"
            step="1"
            defaultValue="240"
            required
            className={fieldClass}
          />
        </label>
      </div>
      <div className="mt-3">
        <SubmitButton pendingLabel="Adding…">Add bin</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
