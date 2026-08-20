import { requestPickupAction } from "@/app/actions";
import { BinForm } from "@/components/bin-form";
import { DepositForm, type DepositBinOption } from "@/components/deposit-form";
import { InlineAction } from "@/components/inline-action";
import { Card, EmptyState, FillBar, PageHeader, Table, WasteBadge } from "@/components/ui";
import { needsCollection, round } from "@/lib/domain";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function BinsPage() {
  const db = await readDb();
  const customerName = new Map(db.customers.map((c) => [c.id, c.name]));
  const pendingBinIds = new Set(
    db.pickups.filter((p) => p.status === "requested").map((p) => p.binId),
  );

  const depositOptions: DepositBinOption[] = db.bins.map((bin) => ({
    id: bin.id,
    customerName: customerName.get(bin.customerId) ?? "Unknown",
    wasteType: bin.wasteType,
    freeKg: round(bin.capacityKg - bin.currentKg, 1),
  }));

  return (
    <>
      <PageHeader
        title="Bins"
        subtitle="Log waste into a bin and request a collection when it fills up."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Log waste" description="A bin only accepts the type of waste it is for.">
          <DepositForm bins={depositOptions} />
        </Card>
        <Card title="Add a bin" description="Assign a bin to a customer.">
          <BinForm customers={db.customers} />
        </Card>
      </div>

      <div className="mt-6">
        <Card title="All bins" description={`${db.bins.length} in service.`}>
          {db.bins.length === 0 ? (
            <EmptyState>No bins yet — add one above.</EmptyState>
          ) : (
            <Table headers={["Bin", "Customer", "Type", "Fill", "Status", ""]}>
              {db.bins.map((bin) => {
                const due = needsCollection(bin);
                const pending = pendingBinIds.has(bin.id);
                return (
                  <tr key={bin.id}>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600">{bin.id}</td>
                    <td className="px-3 py-3">{customerName.get(bin.customerId) ?? "—"}</td>
                    <td className="px-3 py-3">
                      <WasteBadge type={bin.wasteType} />
                    </td>
                    <td className="px-3 py-3">
                      <FillBar bin={bin} />
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {pending ? (
                        <span className="text-amber-700">Pickup pending</span>
                      ) : due ? (
                        <span className="text-rose-600">Collection due</span>
                      ) : (
                        <span className="text-slate-500">OK</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {pending ? null : (
                        <InlineAction
                          action={requestPickupAction}
                          fields={{ binId: bin.id }}
                          label="Request pickup"
                        />
                      )}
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
