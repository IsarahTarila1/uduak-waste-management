import { requestDuePickupsAction, requestPickupAction } from "@/app/actions";
import { InlineAction } from "@/components/inline-action";
import {
  Card,
  EmptyState,
  FillBar,
  PageHeader,
  Stat,
  Table,
  WasteBadge,
} from "@/components/ui";
import {
  formatDateTime,
  formatKg,
  needsCollection,
  recentDeposits,
  recyclingRate,
  totalsByType,
  WASTE_TYPE_LABEL,
} from "@/lib/domain";
import { readDb } from "@/lib/store";
import type { WasteType } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const db = await readDb();
  const customerName = new Map(db.customers.map((c) => [c.id, c.name]));
  const binById = new Map(db.bins.map((b) => [b.id, b]));

  const totals = totalsByType(db);
  const totalKg = Object.values(totals).reduce((sum, kg) => sum + kg, 0);
  const dueBins = db.bins.filter(needsCollection);
  const pending = db.pickups.filter((p) => p.status === "requested");
  const pendingBinIds = new Set(pending.map((p) => p.binId));

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Bin fill levels, collections due, and where the waste is going."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Customers" value={String(db.customers.length)} hint={`${db.bins.length} bins in service`} />
        <Stat label="Waste logged" value={formatKg(totalKg)} hint={`${db.deposits.length} deposits`} />
        <Stat
          label="Diverted from landfill"
          value={`${recyclingRate(db)}%`}
          hint="Recyclable + organic share"
        />
        <Stat
          label="Pickups pending"
          value={String(pending.length)}
          hint={`${dueBins.length} bins at or above 80% full`}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="Collection due"
          description="Bins at or above 80% of capacity."
        >
          <div className="mb-3">
            <InlineAction
              action={requestDuePickupsAction}
              label="Request all due pickups"
              tone="primary"
              pendingLabel="Requesting…"
            />
          </div>
          {dueBins.length === 0 ? (
            <EmptyState>Nothing is full right now.</EmptyState>
          ) : (
            <Table headers={["Bin", "Customer", "Type", "Fill", ""]}>
              {dueBins.map((bin) => (
                <tr key={bin.id}>
                  <td className="px-3 py-3 font-mono text-xs text-slate-600">{bin.id}</td>
                  <td className="px-3 py-3">{customerName.get(bin.customerId) ?? "—"}</td>
                  <td className="px-3 py-3">
                    <WasteBadge type={bin.wasteType} />
                  </td>
                  <td className="px-3 py-3">
                    <FillBar bin={bin} />
                  </td>
                  <td className="px-3 py-3 text-right">
                    {pendingBinIds.has(bin.id) ? (
                      <span className="text-xs text-slate-500">Pickup pending</span>
                    ) : (
                      <InlineAction
                        action={requestPickupAction}
                        fields={{ binId: bin.id }}
                        label="Request pickup"
                      />
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Waste by type" description="Everything logged so far.">
          {totalKg === 0 ? (
            <EmptyState>No waste logged yet.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {(Object.keys(totals) as WasteType[]).map((type) => (
                <li key={type}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-slate-700">{WASTE_TYPE_LABEL[type]}</span>
                    <span className="font-medium text-slate-900">{formatKg(totals[type])}</span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${totalKg ? (totals[type] / totalKg) * 100 : 0}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card title="Recent deposits" description="The last few loads logged into bins.">
          {db.deposits.length === 0 ? (
            <EmptyState>Log waste from the Bins page to see it here.</EmptyState>
          ) : (
            <Table headers={["When", "Bin", "Customer", "Type", "Weight"]}>
              {recentDeposits(db).map((deposit) => {
                const bin = binById.get(deposit.binId);
                return (
                  <tr key={deposit.id}>
                    <td className="px-3 py-2 text-slate-500">
                      {formatDateTime(deposit.recordedAt)}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-600">{deposit.binId}</td>
                    <td className="px-3 py-2">
                      {bin ? customerName.get(bin.customerId) ?? "—" : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <WasteBadge type={deposit.wasteType} />
                    </td>
                    <td className="px-3 py-2 font-medium">{formatKg(deposit.weightKg)}</td>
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
