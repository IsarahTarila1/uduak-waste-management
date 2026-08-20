"use client";

import { useActionState, useState } from "react";

import { recordDepositAction } from "@/app/actions";
import { IDLE } from "@/lib/action-state";
import { WASTE_TYPE_LABEL, formatKg } from "@/lib/domain";
import type { WasteType } from "@/lib/types";
import { FormMessage, SubmitButton, fieldClass, labelClass } from "./form-bits";

export type DepositBinOption = {
  id: string;
  customerName: string;
  wasteType: WasteType;
  freeKg: number;
};

export function DepositForm({ bins }: { bins: DepositBinOption[] }) {
  const [binId, setBinId] = useState("");
  const [state, formAction] = useActionState(recordDepositAction, IDLE);
  const selected = bins.find((bin) => bin.id === binId);

  if (bins.length === 0) {
    return <p className="text-sm text-slate-500">Add a bin before logging waste.</p>;
  }

  return (
    <form action={formAction}>
      {/* The bin dictates what it accepts, so the type travels with the bin. */}
      <input type="hidden" name="wasteType" value={selected?.wasteType ?? ""} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="sm:col-span-2">
          <span className={labelClass}>Bin</span>
          <select
            name="binId"
            required
            value={binId}
            onChange={(event) => setBinId(event.target.value)}
            className={fieldClass}
          >
            <option value="" disabled>
              Select a bin
            </option>
            {bins.map((bin) => (
              <option key={bin.id} value={bin.id}>
                {bin.id} · {WASTE_TYPE_LABEL[bin.wasteType]} · {bin.customerName}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelClass}>Weight (kg)</span>
          <input
            name="weightKg"
            type="number"
            min="0.1"
            step="0.1"
            required
            placeholder="12.5"
            className={fieldClass}
          />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Logging…">Log waste</SubmitButton>
        {selected ? (
          <span className="text-xs text-slate-500">
            {formatKg(selected.freeKg)} free in {selected.id}
          </span>
        ) : null}
      </div>
      <FormMessage state={state} />
    </form>
  );
}
