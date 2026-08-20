"use client";

import { useActionState } from "react";

import { createCustomerAction } from "@/app/actions";
import { IDLE } from "@/lib/action-state";
import { FormMessage, SubmitButton, fieldClass, labelClass } from "./form-bits";

export function CustomerForm() {
  const [state, formAction] = useActionState(createCustomerAction, IDLE);

  return (
    <form action={formAction}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="sm:col-span-1">
          <span className={labelClass}>Name</span>
          <input name="name" required placeholder="Riverside Café" className={fieldClass} />
        </label>
        <label className="sm:col-span-1">
          <span className={labelClass}>Address</span>
          <input name="address" required placeholder="88 River Rd" className={fieldClass} />
        </label>
        <label className="sm:col-span-1">
          <span className={labelClass}>Phone (optional)</span>
          <input name="phone" placeholder="555-0177" className={fieldClass} />
        </label>
      </div>
      <div className="mt-3">
        <SubmitButton pendingLabel="Adding…">Add customer</SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
