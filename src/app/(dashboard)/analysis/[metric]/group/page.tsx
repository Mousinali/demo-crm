import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/rbac";
import { pool } from "@/lib/db";
import { DIMENSIONS, GROUP_RANGES, METRICS, getGroupDetail, getGroupPayments, type Dimension, type GroupRange, type Metric } from "@/lib/analysis/performance";
import PageHeading from "@/components/ui/PageHeading";
import GroupDetailView from "./GroupDetailView";

const TITLES: Record<Metric, string> = { sales: "Sales Analysis", payments: "Payment Analysis" };
const PAGE_SIZE = 10;

// A malformed or impossible date would make Postgres throw, so it's dropped (no bound) instead.
const isoDate = (v: string | undefined) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);

// One client / employee / industry / category from the analysis table:
// its sales for the period plus a timeline of everything that happened on them.
export default async function AnalysisGroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ metric: string }>;
  searchParams: Promise<{ dimension?: string; key?: string; name?: string; range?: string; from?: string; to?: string; page?: string }>;
}) {
  await requireRole(["SUPER_ADMIN"]);
  const { metric } = await params;
  const q = await searchParams;
  if (!METRICS.includes(metric as Metric) || !DIMENSIONS.includes(q.dimension as Dimension) || !q.key) notFound();
  const range: GroupRange = GROUP_RANGES.includes(q.range as GroupRange) ? (q.range as GroupRange) : "LAST_30";
  const dates = range === "CUSTOM" ? { from: isoDate(q.from), to: isoDate(q.to) } : { from: null, to: null };
  const page = Math.max(1, Math.trunc(Number(q.page)) || 1);

  const pageParams = { page, pageSize: PAGE_SIZE };
  const [detail, payments] = await Promise.all([
    getGroupDetail(pool, q.dimension as Dimension, q.key, range, pageParams, dates),
    metric === "payments" ? getGroupPayments(pool, q.dimension as Dimension, q.key, range, pageParams, dates) : null,
  ]);
  const name = q.name || q.key;

  return (
    <div>
      <PageHeading
        title={name}
        crumbs={[{ label: "Analysis" }, { label: TITLES[metric as Metric], href: `/analysis/${metric}` }, { label: name }]}
        actions={
          <Link
            href="/dashboard"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-sm font-medium text-zinc-900 hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-brand-400 sm:h-8.5"
          >
            <i className="ri-arrow-left-line text-base" aria-hidden="true" />
            Back to dashboard
          </Link>
        }
      />
      <GroupDetailView detail={detail} payments={payments} metric={metric as Metric} range={range} dates={dates} />
    </div>
  );
}
