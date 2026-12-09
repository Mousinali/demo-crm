"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Pagination from "@/components/ui/Pagination";
import BalanceText from "@/components/ui/BalanceText";
import StatTile from "@/components/ui/StatTile";
import Tabs from "@/components/ui/Tabs";
import CustomSelect from "@/components/ui/CustomSelect";
import DateRangeFilter from "@/components/ui/DateRangeFilter";
import Timeline, { type TimelineEntry } from "@/components/ui/Timeline";
import type { CustomDates, GroupRange, Metric, getGroupDetail, getGroupPayments } from "@/lib/analysis/performance";

const RANGE_LABELS: Record<GroupRange, string> = {
  LAST_7: "Last 7 days", LAST_30: "Last 30 days", CUSTOM: "Custom dates",
  MONTH: "This month", QUARTER: "This quarter", YEAR: "This year", ALL_TIME: "All time",
};
// The filter offers these four; a calendar range arriving from the analysis
// table link is added to the list only while it's the one selected.
const RANGE_CHOICES: GroupRange[] = ["LAST_7", "LAST_30", "CUSTOM", "ALL_TIME"];
const KIND_STYLE: Record<string, { icon: string; iconClass: string }> = {
  SALE: { icon: "ri-money-rupee-circle-line", iconClass: "bg-emerald-50 text-emerald-600" },
  PAYMENT: { icon: "ri-hand-coin-line", iconClass: "bg-violet-50 text-violet-600" },
  LEAD: { icon: "ri-chat-3-line", iconClass: "bg-sky-50 text-sky-600" },
};

const TABS = [
  { id: "sales", label: "Sales analysis", icon: "ri-money-rupee-circle-line" },
  { id: "payments", label: "Payment analysis", icon: "ri-hand-coin-line" },
];

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const dateLabel = (d: Date) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function GroupDetailView({
  detail,
  payments,
  metric,
  range,
  dates,
}: {
  detail: Awaited<ReturnType<typeof getGroupDetail>>;
  payments: Awaited<ReturnType<typeof getGroupPayments>> | null;
  metric: Metric;
  range: GroupRange;
  dates: CustomDates;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { totals, sales, events } = detail;
  // "Custom" only navigates once both dates are picked; until then it's local.
  const [customOpen, setCustomOpen] = useState(range === "CUSTOM");
  const [pending, setPending] = useState({ from: dates.from ?? "", to: dates.to ?? "" });
  const shownRange = customOpen ? "CUSTOM" : range;

  function setRange(next: GroupRange, from = "", to = "") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", next);
    params.delete("page");
    params.delete("from");
    params.delete("to");
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    router.push(`${pathname}?${params.toString()}`);
  }

  function pickRange(value: string) {
    if (value === "CUSTOM") return setCustomOpen(true);
    setCustomOpen(false);
    setRange(value as GroupRange);
  }

  function pickDates(from: string, to: string) {
    setPending({ from, to });
    if (from && to) setRange("CUSTOM", from, to);
  }

  const periodText =
    range === "CUSTOM"
      ? `between ${dates.from ? dateLabel(new Date(`${dates.from}T00:00`)) : "the start"} and ${dates.to ? dateLabel(new Date(`${dates.to}T00:00`)) : "today"}`
      : range === "ALL_TIME" ? "at any time" : RANGE_LABELS[range].replace(/^Last/, "in the last").toLowerCase();

  function goToPage(page: number) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("page", String(page));
    router.push(`${pathname}?${next.toString()}`);
  }

  // Each tab is its own /analysis/<metric>/group route, so it starts back on page 1.
  function switchTab(tab: string) {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("page");
    router.push(`/analysis/${tab}/group?${next.toString()}`);
  }

  const entries: TimelineEntry[] = events.map((e) => ({
    id: e.id,
    ...(KIND_STYLE[e.kind] ?? KIND_STYLE.LEAD),
    title: e.title,
    description: e.description,
    meta: e.actor ? `by ${e.actor}` : null,
    timestamp: e.at,
  }));

  return (
    <div className="flex flex-col gap-4">
      <Tabs tabs={TABS} activeId={metric} onChange={switchTab} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-500">
          {payments
            ? `Payments received against sales made ${periodText}.`
            : `Sales made ${periodText}, and what has been paid against them.`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {shownRange === "CUSTOM" && <DateRangeFilter from={pending.from} to={pending.to} onChange={pickDates} />}
          <div className="w-40">
            <CustomSelect
              aria-label="Period"
              value={shownRange}
              onChange={pickRange}
              options={(RANGE_CHOICES.includes(range) ? RANGE_CHOICES : [range, ...RANGE_CHOICES]).map((r) => ({ value: r, label: RANGE_LABELS[r] }))}
            />
          </div>
        </div>
      </div>
      <div className={`grid grid-cols-2 gap-4 ${totals.excess > 0 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        {payments ? (
          <>
            <StatTile label="Paid" value={rupees(totals.paid)} icon="ri-hand-coin-line" tone="violet" />
            <StatTile label="Due" value={rupees(totals.due)} icon="ri-time-line" tone="amber" />
            {totals.excess > 0 && <StatTile label="Excess paid" value={rupees(totals.excess)} icon="ri-add-circle-line" tone="violet" />}
            <StatTile label="Total sales" value={rupees(totals.sales)} icon="ri-money-rupee-circle-line" tone="brand" />
            <StatTile label="Number of payments" value={payments.total} icon="ri-file-list-3-line" tone="sky" />
          </>
        ) : (
          <>
            <StatTile label="Total sales" value={rupees(totals.sales)} icon="ri-money-rupee-circle-line" tone="brand" />
            <StatTile label="Paid" value={rupees(totals.paid)} icon="ri-hand-coin-line" tone="violet" />
            <StatTile label="Due" value={rupees(totals.due)} icon="ri-time-line" tone="amber" />
            {totals.excess > 0 && <StatTile label="Excess paid" value={rupees(totals.excess)} icon="ri-add-circle-line" tone="violet" />}
            <StatTile label="Number of sales" value={totals.count} icon="ri-file-list-3-line" tone="sky" />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {payments ? (
        <div className="rounded-lg border border-zinc-200 bg-white xl:col-span-2">
          <p className="px-4 pt-4 text-sm font-semibold text-zinc-900">Payments ({payments.total})</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-2">Sale</th>
                  <th className="px-3 py-2">Client</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Method</th>
                  <th className="px-3 py-2">Recorded by</th>
                  <th className="px-4 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.items.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-2">
                      <Link href={`/sales/${p.saleId}`} className="font-medium text-brand-700 hover:underline">
                        {p.saleNumber ?? `#${p.saleId}`}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-zinc-900">{p.company}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-zinc-500">{dateLabel(p.paymentDate)}</td>
                    <td className="px-3 py-2 text-zinc-500">{p.method.replace("_", " ")}</td>
                    <td className="px-3 py-2 text-zinc-500">{p.recordedBy ?? "—"}</td>
                    <td className="px-4 py-2 text-right font-medium text-violet-700">{rupees(p.amount)}</td>
                  </tr>
                ))}
                {payments.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">No payments in this period.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100">
            <Pagination page={payments.page} totalPages={payments.totalPages} total={payments.total} onChange={goToPage} />
          </div>
        </div>
        ) : (
        <div className="rounded-lg border border-zinc-200 bg-white xl:col-span-2">
          <p className="px-4 pt-4 text-sm font-semibold text-zinc-900">Sales ({totals.count})</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-2">Sale</th>
                  <th className="px-3 py-2">Client</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Sold by</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2 text-right">Paid</th>
                  <th className="px-4 py-2 text-right">Due / Excess</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {sales.items.map((s) => (
                  <tr key={s.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-2">
                      <Link href={`/sales/${s.id}`} className="font-medium text-brand-700 hover:underline">
                        {s.saleNumber ?? `#${s.id}`}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-zinc-900">{s.company}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-zinc-500">{dateLabel(s.saleDate)}</td>
                    <td className="px-3 py-2 text-zinc-500">{s.owner ?? "—"}</td>
                    <td className="px-3 py-2 text-right font-medium text-zinc-900">{rupees(s.amount)}</td>
                    <td className="px-3 py-2 text-right text-violet-700">{rupees(s.paid)}</td>
                    <td className="px-4 py-2 text-right"><BalanceText budget={s.amount} paid={s.paid} className="text-sm" /></td>
                  </tr>
                ))}
                {sales.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">No sales in this period.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-zinc-100">
            <Pagination page={sales.page} totalPages={sales.totalPages} total={sales.total} onChange={goToPage} />
          </div>
        </div>
        )}

        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <p className="mb-3 text-sm font-semibold text-zinc-900">Activity</p>
          <Timeline entries={entries} emptyText="No activity yet." />
        </div>
      </div>
    </div>
  );
}
