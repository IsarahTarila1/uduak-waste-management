import { CustomerForm } from "@/components/customer-form";
import { Card, EmptyState, PageHeader, Table } from "@/components/ui";
import { formatKg, formatMoney, invoiceFor, recyclingRate, totalsByType } from "@/lib/domain";
import { readDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const db = await readDb();

  const rows = db.customers.map((customer) => {
    const totals = totalsByType(db, customer.id);
    return {
      customer,
      bins: db.bins.filter((bin) => bin.customerId === customer.id).length,
      totalKg: Object.values(totals).reduce((sum, kg) => sum + kg, 0),
      recycling: recyclingRate(db, customer.id),
      invoice: invoiceFor(db, customer.id),
    };
  });

  return (
    <>
      <PageHeader
        title="Customers"
        subtitle="Charges are billed per kilogram at the rate for each waste type."
      />

      <Card title="Add a customer">
        <CustomerForm />
      </Card>

      <div className="mt-6">
        <Card title="All customers" description={`${db.customers.length} on the books.`}>
          {rows.length === 0 ? (
            <EmptyState>No customers yet — add one above.</EmptyState>
          ) : (
            <Table headers={["Customer", "Address", "Phone", "Bins", "Waste", "Diverted", "Charges"]}>
              {rows.map(({ customer, bins, totalKg, recycling, invoice }) => (
                <tr key={customer.id}>
                  <td className="px-3 py-3">
                    <div className="font-medium text-slate-900">{customer.name}</div>
                    <div className="font-mono text-xs text-slate-500">{customer.id}</div>
                  </td>
                  <td className="px-3 py-3 text-slate-600">{customer.address}</td>
                  <td className="px-3 py-3 text-slate-600">{customer.phone || "—"}</td>
                  <td className="px-3 py-3 text-slate-600">{bins}</td>
                  <td className="px-3 py-3 text-slate-600">{formatKg(totalKg)}</td>
                  <td className="px-3 py-3 text-slate-600">{recycling}%</td>
                  <td className="px-3 py-3">
                    <div className="font-medium text-slate-900">{formatMoney(invoice.total)}</div>
                    <div className="text-xs text-slate-500">
                      {invoice.lines.length === 0
                        ? "no waste logged"
                        : invoice.lines
                            .map((line) => `${line.wasteType} ${formatMoney(line.amount)}`)
                            .join(" · ")}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </>
  );
}
