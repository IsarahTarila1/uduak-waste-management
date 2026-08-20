import { cancelPickupAction, completePickupAction, requestDuePickupsAction } from "@/app/actions";
import { InlineAction } from "@/components/inline-action";
import {
  Card,
  EmptyState,
  FillBar,
  PageHeader,
  StatusBadge,
  Table,
  WasteBadge,
} from "@/components/ui";
import { formatDateTime, formatKg } from "@/lib/domain";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function PickupsPage() {
  const db = await readDb();
  const customerName = new Map(db.customers.map((c) => [c.id, c.name]));
  const binById = new Map(db.bins.map((b) => [b.id, b]));

  const pending = db.pickups.filter((p) => p.status === "requested");
  const history = db.pickups.filter((p) => p.status !== "requested").reverse();
  const collectedKg = history
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + p.collectedKg, 0);

  return (
    <>
      <PageHeader
        title="Pickups"
        subtitle="Completing a pickup empties the bin and records what was collected."
      />

      <Card title="Pending" description={`${pending.length} awaiting collection.`}>
        <div className="mb-3">
          <InlineAction
            action={requestDuePickupsAction}
            label="Request all due pickups"
            tone="primary"
            pendingLabel="Requesting…"
          />
        </div>
        {pending.length === 0 ? (
          <EmptyState>No pickups are pending.</EmptyState>
        ) : (
          <Table headers={["Pickup", "Bin", "Customer", "Type", "To collect", "Requested", ""]}>
            {pending.map((pickup) => {
              const bin = binById.get(pickup.binId);
              return (
                <tr key={pickup.id}>
                  <td className="px-3 py-3 font-mono text-xs text-slate-600">{pickup.id}</td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-600">{pickup.binId}</td>
                  <td className="px-3 py-3">
                    {bin ? customerName.get(bin.customerId) ?? "—" : "—"}
                  </td>
                  <td className="px-3 py-3">{bin ? <WasteBadge type={bin.wasteType} /> : "—"}</td>
                  <td className="px-3 py-3">{bin ? <FillBar bin={bin} /> : "—"}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">
                    {formatDateTime(pickup.requestedAt)}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-2">
                      <InlineAction
                        action={completePickupAction}
                        fields={{ pickupId: pickup.id }}
                        label="Mark collected"
                        tone="primary"
                        pendingLabel="Saving…"
                      />
                      <InlineAction
                        action={cancelPickupAction}
                        fields={{ pickupId: pickup.id }}
                        label="Cancel"
                        tone="danger"
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <div className="mt-6">
        <Card title="History" description={`${formatKg(collectedKg)} collected in total.`}>
          {history.length === 0 ? (
            <EmptyState>Completed and cancelled pickups will appear here.</EmptyState>
          ) : (
            <Table headers={["Pickup", "Bin", "Customer", "Status", "Collected", "Closed"]}>
              {history.map((pickup) => {
                const bin = binById.get(pickup.binId);
                return (
                  <tr key={pickup.id}>
                    <td className="px-3 py-2 font-mono text-xs text-slate-600">{pickup.id}</td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-600">{pickup.binId}</td>
                    <td className="px-3 py-2">
                      {bin ? customerName.get(bin.customerId) ?? "—" : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={pickup.status} />
                    </td>
                    <td className="px-3 py-2 font-medium">
                      {pickup.status === "completed" ? formatKg(pickup.collectedKg) : "—"}
                    </td>
                    <td className="px-3 py-2 text-xs text-slate-500">
                      {pickup.completedAt ? formatDateTime(pickup.completedAt) : "—"}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
