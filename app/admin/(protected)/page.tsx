import {studioEnabled} from "@/lib/notes-studio";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminGrowthChart } from "@/components/AdminGrowthChart";
import { AdminSectionNav } from "@/components/AdminSectionNav";
import { formatAdminCalendarDay, formatAdminDate } from "@/lib/admin-date-format.mjs";
import {
  ADMIN_RANGES,
  ADMIN_STATUSES,
  loadAdminDashboard,
  parseAdminFilters,
  type AdminFilters,
  type SourceShare
} from "@/lib/admin-dashboard.mjs";
import { GlobalAudienceSection } from "@/components/admin/GlobalAudienceSection";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/database";

export const metadata: Metadata = {
  title: "Newsletter admin",
  robots: { index: false, follow: false }
};

const panel = "rounded-[10px] border border-line bg-[#fffdf8] shadow-[0_10px_30px_rgba(11,29,51,0.035)]";

function asDate(value: string | number | null) {
  if (value === null || value === undefined) return null;
  const date = new Date(Number(value) * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatRelative(value: string | number | null, now: number) {
  if (value === null || value === undefined) return "Not available";
  const seconds = Math.max(0, now - Number(value));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ago`;
  const days = Math.floor(seconds / 86_400);
  if (days < 30) return `${days}d ago`;
  return formatAdminDate(value);
}

function signed(value: number) {
  return `${value > 0 ? "+" : ""}${value.toLocaleString()}`;
}

function formatPercent(value: number | null, digits = 0) {
  return value === null ? "—" : `${value.toFixed(digits)}%`;
}

function comparisonText(current: number, previous: number, period: string) {
  const change = current - previous;
  if (previous === 0) return "Not enough prior data";
  const percent = (change / previous) * 100;
  if (current + previous < 5) return `${signed(change)} vs ${period}`;
  return `${signed(change)} (${signed(Math.round(percent))}%) vs ${period}`;
}

function sourceLabel(value: string | null) {
  if (!value) return "Not available";
  const known: Record<string, string> = {
    "website-subscribe-form": "Website subscribe form",
    imported: "Imported",
    "admin-added": "Admin added"
  };
  return known[value] ?? value.replace(/[-_]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function withFilters(filters: AdminFilters, overrides: Partial<Record<keyof AdminFilters, string | number | boolean>>) {
  const next = { ...filters, ...overrides };
  const params = new URLSearchParams();
  if (next.search) params.set("search", String(next.search));
  if (next.status !== "all") params.set("status", String(next.status));
  if (next.source !== "all") params.set("source", String(next.source));
  const range = next.range === "auto" ? undefined : String(next.range);
  if (range) params.set("range", range);
  if (next.compare) params.set("compare", "1");
  if (Number(next.page) > 1) params.set("page", String(next.page));
  const suffix = params.toString();
  return suffix ? `/admin?${suffix}` : "/admin";
}

function exportHref(filters: AdminFilters, format: "xlsx" | "csv") {
  const url = withFilters(filters, { page: 1 });
  const queryString = url.includes("?") ? url.slice(url.indexOf("?")) : "";
  return `/api/admin/subscribers.${format}${queryString}`;
}

function PanelHeading({ eyebrow, title, copy }: { eyebrow: string; title?: string; copy?: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8b692f]">{eyebrow}</p>
      {title ? <h2 className="mt-1.5 font-serif text-2xl leading-tight text-[#0b1d33]">{title}</h2> : null}
      {copy ? <p className="mt-1 text-xs leading-5 text-muted">{copy}</p> : null}
    </div>
  );
}

function MetricCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className={`${panel} flex min-h-[118px] flex-col justify-between p-4`}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#33465b]">{label}</p>
      <p className="mt-2 font-serif text-[clamp(1.55rem,2.4vw,2.15rem)] leading-none text-[#0b1d33]">{value}</p>
      <p className="mt-2 text-[11px] leading-4 text-muted">{note}</p>
    </article>
  );
}

function SourceDonut({ sources }: { sources: SourceShare[] }) {
  const colors = ["#b68a3b", "#17304d", "#687262", "#9c6a52", "#8a7f75"];
  const circumference = 2 * Math.PI * 39;
  let consumed = 0;
  const total = sources.reduce((sum, source) => sum + source.count, 0);
  return (
    <div className="mt-4 grid items-center gap-4 sm:grid-cols-[132px_1fr] xl:grid-cols-1 2xl:grid-cols-[132px_1fr]">
      <div className="relative mx-auto h-32 w-32">
        <svg viewBox="0 0 100 100" role="img" aria-label={`${total} total subscribers across ${sources.length} acquisition source${sources.length === 1 ? "" : "s"}`} className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r="39" fill="none" stroke="#ece2d4" strokeWidth="12" />
          {sources.map((source, index) => {
            const length = (source.share / 100) * circumference;
            const offset = consumed;
            consumed += length;
            return <circle key={source.source} cx="50" cy="50" r="39" fill="none" stroke={colors[index % colors.length]} strokeWidth="12" strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} />;
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center"><strong className="font-serif text-2xl font-normal text-[#0b1d33]">{total}</strong><span className="text-[8px] uppercase tracking-[0.12em] text-muted">Total</span></div>
      </div>
      <ul className="space-y-3">
        {sources.map((source, index) => (
          <li key={source.source} className="grid grid-cols-[8px_1fr_auto] items-center gap-2 text-[11px]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />
            <span className="leading-4 text-[#0b1d33]">{sourceLabel(source.source)}</span>
            <span className="whitespace-nowrap text-muted">{source.count} · {source.share.toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatusItem({ label, value, attention = false }: { label: string; value: string; attention?: boolean }) {
  return (
    <p className="flex items-center gap-2 text-[11px]"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${attention ? "bg-[#a06d4f]" : "bg-[#4f8a58]"}`} /><span className="text-muted">{label}</span><strong className="font-semibold text-[#0b1d33]">{value}</strong></p>
  );
}

function ActivityLabel({ type }: { type: string }) {
  const labels: Record<string, string> = {
    subscriber_joined: "Subscriber joined",
    welcome_sent: "Welcome email sent",
    subscriber_unsubscribed: "Subscriber unsubscribed",
    welcome_failed: "Welcome delivery failed"
  };
  return <>{labels[type] ?? titleCase(type)}</>;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const filters = parseAdminFilters(await searchParams);
  const dashboard = await loadAdminDashboard((text, params) => query<Record<string, unknown>>(text, params), filters);
  const overview = dashboard.overview;
  const published=studioEnabled()?Number((await query<{count:number}>("SELECT COUNT(*)::int AS count FROM studio_notes WHERE state='published'"))[0]?.count??0):null;
  const lowData = overview.total <= 2 || dashboard.growth.filter((point) => point.signups > 0).length <= 1;
  const rangeLabels: Record<string, string> = { "7": "7D", "30": "30D", "90": "90D", "365": "1Y", all: "All" };

  const metrics = [
    ["Published notes", published===null?"—":String(published), published===null?"Notes Studio disabled":"Published in Notes Studio"],
    ["Total subscribers", overview.total.toLocaleString(), overview.firstSubscriberAt ? `Tracking since ${formatAdminDate(overview.firstSubscriberAt)}` : "No subscribers yet"],
    ["Active subscribers", overview.active.toLocaleString(), `${overview.pending} pending · ${overview.suppressed} suppressed`],
    ["Unsubscribed users", overview.unsubscribed.toLocaleString(), "All time"],
    ["Net growth this month", signed(overview.netThisMonth), comparisonText(overview.netThisMonth, overview.netPreviousMonth, "previous month")],
    ["Growth rate this month", formatPercent(overview.growthRateThisMonth, 1), overview.growthRateThisMonth === null ? "Not enough prior data" : "Based on audience at month start"],
    ["Welcome delivery rate", formatPercent(dashboard.delivery.deliveryRate, 1), dashboard.delivery.total ? `${dashboard.delivery.sent} of ${dashboard.delivery.total} welcome emails sent` : "No welcome deliveries yet"],
    ["Unsubscribe rate", formatPercent(overview.unsubscribeRate, 1), overview.total ? `${overview.unsubscribed} unsubscribed` : "No subscriber history yet"],
    ["New today", overview.today.toLocaleString(), "Calendar day, America/New_York"],
    ["New in last 7 days", overview.current7.toLocaleString(), comparisonText(overview.current7, overview.previous7, "previous 7 days")],
    ["New this month", overview.thisMonth.toLocaleString(), comparisonText(overview.thisMonth, overview.previousMonth, "previous month")],
    ["Welcome queued or failed", (dashboard.delivery.queued + dashboard.delivery.failed).toLocaleString(), dashboard.delivery.failed ? `${dashboard.delivery.failed} need attention` : "No failed welcome items"],
    ["Last signup", formatAdminDate(overview.lastSubscriberAt), overview.lastSubscriberAt ? formatRelative(overview.lastSubscriberAt, overview.generatedAt) : "Waiting for the first signup"],
    ["First subscriber", formatAdminDate(overview.firstSubscriberAt), overview.firstSubscriberAt ? `${overview.trackingDays} day${overview.trackingDays === 1 ? "" : "s"} of history` : "Tracking begins with the first signup"]
  ] as const;

  return (
    <div className="mx-auto w-full max-w-[1540px] px-3 pb-20 pt-4 sm:px-6 lg:px-8">
      <div className="">


        <div className="min-w-0 pt-5">
          <header className="flex flex-col gap-4 border-b border-line pb-5 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8b692f]">Behzad Gharehjanloo · Steven Jones</p>
              <h1 className="mt-1.5 font-serif text-4xl leading-tight text-[#0b1d33] sm:text-[2.75rem]">Overview</h1>
              <p className="mt-1.5 text-xs leading-5 text-muted">Audience growth, delivery health, and recent activity.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 xl:justify-end">
              <p className="mr-1 text-[10px] text-muted">Last updated <time dateTime={asDate(overview.generatedAt)?.toISOString()}>{formatAdminDate(overview.generatedAt)}</time></p>
              <div className="inline-flex min-h-10 rounded-full border border-[#a67c35] bg-[#fffdf8] text-xs font-semibold text-[#0b1d33] shadow-sm">
                <Link href={exportHref(filters, "xlsx")} className="inline-flex items-center rounded-l-full px-4 transition hover:bg-[#f1e8da] focus:z-10 focus:outline-none focus:ring-2 focus:ring-[#a67c35]/40">Export</Link>
                <details className="group relative border-l border-[#d8c39d]">
                  <summary aria-label="Choose export format" className="flex h-full min-h-10 cursor-pointer list-none items-center rounded-r-full px-3 transition hover:bg-[#f1e8da] focus:outline-none focus:ring-2 focus:ring-[#a67c35]/40 [&::-webkit-details-marker]:hidden"><span aria-hidden="true" className="text-[9px] transition group-open:rotate-180">▼</span></summary>
                  <div className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-lg border border-line bg-[#fffdf8] py-1 shadow-[0_12px_28px_rgba(11,29,51,0.14)]">
                    <Link href={exportHref(filters, "xlsx")} className="block px-4 py-2.5 text-xs font-semibold text-[#0b1d33] hover:bg-[#f1e8da] focus:bg-[#f1e8da] focus:outline-none">Excel (.xlsx)</Link>
                    <Link href={exportHref(filters, "csv")} className="block border-t border-line px-4 py-2.5 text-xs font-medium text-[#0b1d33] hover:bg-[#f1e8da] focus:bg-[#f1e8da] focus:outline-none">CSV</Link>
                  </div>
                </details>
              </div>
              <form method="post" action="/api/admin/logout"><button type="submit" className="min-h-10 rounded-full px-3 text-xs font-medium text-muted underline transition hover:text-[#0b1d33] focus:outline-none focus:ring-2 focus:ring-[#a67c35]/40">Sign out</button></form>
            </div>
          </header>

          <section id="overview" tabIndex={-1} aria-labelledby="overview-heading" className="scroll-mt-48 pt-6 md:scroll-mt-28">
            <h2 id="overview-heading" className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8b692f]">Executive overview</h2>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([label, value, note]) => <MetricCard key={label} label={label} value={value} note={note} />)}</div>
          </section>

          <div className="mt-5 grid items-stretch gap-4">
            <section id="growth" tabIndex={-1} aria-labelledby="growth-heading" className={`${panel} scroll-mt-48 p-4 md:scroll-mt-28 sm:p-5`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div id="growth-heading"><PanelHeading eyebrow="Audience growth" copy={`Historical active audience · ${dashboard.growthGranularity} · America/New_York`} /></div>
                <div className="flex flex-wrap items-center gap-2">
                  <nav aria-label="Growth range" className="inline-flex w-fit shrink-0 gap-0.5 rounded-full border border-line bg-[#f3ece1] p-0.5">
                    {ADMIN_RANGES.map((range) => <Link key={range} href={withFilters(filters, { range, page: 1 })} aria-current={dashboard.selectedRange === range ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#a67c35]/50 ${dashboard.selectedRange === range ? "bg-[#0b1d33] text-[#fffaf1]" : "text-muted hover:text-[#0b1d33]"}`}>{rangeLabels[range]}</Link>)}
                  </nav>
                  <Link href={withFilters(filters, { compare: !dashboard.compareGrowth, page: 1 })} role="switch" aria-checked={dashboard.compareGrowth} className="inline-flex min-h-8 items-center gap-2 rounded-full border border-line bg-[#fffdf8] px-3 text-[10px] font-semibold text-[#0b1d33] focus:outline-none focus:ring-2 focus:ring-[#a67c35]/50"><span aria-hidden="true" className={`relative h-4 w-7 rounded-full transition ${dashboard.compareGrowth ? "bg-[#17304d]" : "bg-[#d8cfc2]"}`}><span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition ${dashboard.compareGrowth ? "left-3.5" : "left-0.5"}`} /></span>Compare previous period</Link>
                </div>
              </div>
              {lowData && overview.firstSubscriberAt ? <p className="mt-3 rounded-md border-l-2 border-[#a67c35] bg-[#f8f2e9] px-3 py-2 text-[10px] leading-4 text-muted"><span className="font-semibold text-[#0b1d33]">Early-stage audience.</span> Tracking since {formatAdminDate(overview.firstSubscriberAt)}; markers remain visible while history develops.</p> : null}
              <dl className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-3"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Active at period end</dt><dd className="mt-1.5 font-serif text-2xl text-[#0b1d33]">{dashboard.growthKpis.activeEnd.toLocaleString()}</dd><p className="mt-1 text-[10px] text-muted">Started at {dashboard.growthKpis.activeStart.toLocaleString()}</p></div>
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-3"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Net growth</dt><dd className="mt-1.5 font-serif text-2xl text-[#0b1d33]">{signed(dashboard.growthKpis.netGrowth)}</dd><p className="mt-1 text-[10px] text-muted">Activations minus audience exits</p></div>
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-3"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Growth rate</dt><dd className="mt-1.5 font-serif text-2xl text-[#0b1d33]">{formatPercent(dashboard.growthKpis.growthRate, 1)}</dd><p className="mt-1 text-[10px] text-muted">Relative to period-opening audience</p></div>
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-3"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Average net growth / day</dt><dd className="mt-1.5 font-serif text-2xl text-[#0b1d33]">{signed(Number(dashboard.growthKpis.averageNetPerDay.toFixed(2)))}</dd><p className="mt-1 text-[10px] text-muted">Across every calendar day</p></div>
              </dl>
              <AdminGrowthChart current={dashboard.growth} previous={dashboard.previousGrowth} compare={dashboard.compareGrowth} granularity={dashboard.growthGranularity} />
            </section>

            <section id="velocity" tabIndex={-1} aria-labelledby="velocity-heading" className={`${panel} scroll-mt-48 p-4 md:scroll-mt-28 sm:p-5`}>
              <div id="velocity-heading"><PanelHeading eyebrow="Growth velocity" copy="Complementary acquisition signals for the selected period." /></div>
              <dl className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-4"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Best acquisition day</dt><dd className="mt-2 font-serif text-2xl text-[#0b1d33]">{dashboard.velocity.bestAcquisitionDay?.signups ?? "—"}</dd><p className="mt-1 text-[10px] text-muted">{dashboard.velocity.bestAcquisitionDay ? formatAdminCalendarDay(dashboard.velocity.bestAcquisitionDay.day) : "No signup activity yet"}</p></div>
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-4"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Current signup streak</dt><dd className="mt-2 font-serif text-2xl text-[#0b1d33]">{dashboard.velocity.signupStreak} day{dashboard.velocity.signupStreak === 1 ? "" : "s"}</dd><p className="mt-1 text-[10px] text-muted">Consecutive signup days through today</p></div>
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-4"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Highest seven-day signups</dt><dd className="mt-2 font-serif text-2xl text-[#0b1d33]">{dashboard.velocity.highestSevenDaySignups}</dd><p className="mt-1 text-[10px] text-muted">Best rolling window in this range</p></div>
                <div className="rounded-lg border border-line bg-[#fbf8f2] p-4"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">Audience exits</dt><dd className="mt-2 font-serif text-2xl text-[#0b1d33]">{dashboard.velocity.unsubscribes}</dd><p className="mt-1 text-[10px] text-muted">Unsubscribed or suppressed while active</p></div>
              </dl>
              {dashboard.growthKpis.activeEnd < 5 ? <p className="mt-3 text-[10px] leading-4 text-muted">More history is needed before directional forecasts would be responsible, so no projection is shown.</p> : null}
            </section>
          </div>

          <div className="mt-4 grid items-stretch gap-4">
            <section id="sources" tabIndex={-1} aria-labelledby="sources-heading" className={`${panel} scroll-mt-48 p-4 md:scroll-mt-28`}>
              <div id="sources-heading"><PanelHeading eyebrow="Acquisition sources" copy="Where subscribers come from." /></div>
              {dashboard.sources.length ? <SourceDonut sources={dashboard.sources} /> : <p className="mt-5 text-xs text-muted">Source information appears after the first subscriber joins.</p>}
            </section>

            <section id="delivery" tabIndex={-1} aria-labelledby="delivery-heading" className={`${panel} scroll-mt-48 p-4 md:scroll-mt-28`}>
              <div id="delivery-heading"><PanelHeading eyebrow="Delivery health" copy="Welcome email operations and system status." /></div>
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4"><div><dt className="text-[9px] uppercase tracking-[0.08em] text-muted">Sent</dt><dd className="mt-1 font-serif text-2xl text-[#0b1d33]">{dashboard.delivery.sent}</dd></div><div><dt className="text-[9px] uppercase tracking-[0.08em] text-muted">Queued</dt><dd className="mt-1 font-serif text-2xl text-[#0b1d33]">{dashboard.delivery.queued}</dd></div><div><dt className="text-[9px] uppercase tracking-[0.08em] text-muted">Failed</dt><dd className="mt-1 font-serif text-2xl text-[#0b1d33]">{dashboard.delivery.failed}</dd></div><div><dt className="text-[9px] uppercase tracking-[0.08em] text-muted">Delivery rate</dt><dd className="mt-1 font-serif text-xl text-[#0b1d33]">{formatPercent(dashboard.delivery.deliveryRate, 1)}</dd></div></dl>
              <dl className="mt-4 grid gap-3 border-t border-line pt-3 text-[10px] sm:grid-cols-2"><div><dt className="text-muted">Most recent successful send</dt><dd className="mt-1 font-medium text-[#0b1d33]">{formatAdminDate(dashboard.delivery.mostRecentSentAt)}</dd></div><div><dt className="text-muted">Most recent failure</dt><dd className="mt-1 font-medium text-[#0b1d33]">{formatAdminDate(dashboard.delivery.mostRecentFailureAt)}</dd></div></dl>
              <div className="mt-4 grid gap-2 border-t border-line pt-3 sm:grid-cols-3"><StatusItem label="Database" value="Healthy" /><StatusItem label="Gmail" value={dashboard.delivery.gmailStatus === "operational" ? "Operational" : "Needs attention"} attention={dashboard.delivery.gmailStatus !== "operational"} /><StatusItem label="Queue" value={dashboard.delivery.queueStatus === "empty" ? "Empty" : dashboard.delivery.queueStatus === "pending" ? "Pending" : "Failed items"} attention={dashboard.delivery.queueStatus === "failed"} /></div>
            </section>

            <section id="activity" tabIndex={-1} aria-labelledby="activity-heading" className={`${panel} scroll-mt-48 p-4 md:scroll-mt-28`}>
              <Link href="/admin/activity" className="float-right text-xs">View All</Link><div id="activity-heading"><PanelHeading eyebrow="Recent activity" copy="Newest recorded events." /></div>
              <ol className="mt-3 divide-y divide-line">
                {dashboard.recentActivity.length ? dashboard.recentActivity.slice(0, 5).map((activity, index) => <li key={`${activity.type}-${activity.email}-${activity.occurredAt}-${index}`} className="grid grid-cols-[22px_1fr_auto] gap-2 py-3"><span aria-hidden="true" className={`mt-0.5 grid h-5 w-5 place-items-center rounded-full text-[9px] font-semibold text-white ${activity.type.includes("failed") || activity.type.includes("unsubscribed") ? "bg-[#9c6a52]" : "bg-[#4f8a58]"}`}>{activity.type === "welcome_sent" ? "✓" : activity.type === "subscriber_joined" ? "+" : "·"}</span><div className="min-w-0"><p className="text-[11px] font-semibold text-[#0b1d33]"><ActivityLabel type={activity.type} /></p><p className="mt-0.5 truncate text-[10px] text-muted" title={activity.email}>{activity.email}</p></div><time dateTime={asDate(activity.occurredAt)?.toISOString()} className="whitespace-nowrap text-[9px] text-muted">{formatAdminDate(activity.occurredAt)}</time></li>) : <li className="py-5 text-xs text-muted">Activity appears after the first subscriber event.</li>}
              </ol>
            </section>
          </div>

<section id="subscribers" className={panel+" mt-4 p-4"}><div className="flex justify-between"><h2>Recent Subscribers</h2><Link href="/admin/subscribers">View All</Link></div><ul>{dashboard.subscribers.slice(0,5).map(person=><li key={person.id} className="flex flex-wrap justify-between gap-2 border-b border-line py-3 text-xs"><span className="break-all">{person.email}</span><span>{person.status} · {formatAdminDate(person.created_at)}</span></li>)}</ul>{!dashboard.subscribers.length?<p>No subscribers yet.</p>:null}</section>

          <div className="mt-4 grid items-stretch gap-4">
            <section id="milestones" tabIndex={-1} aria-labelledby="milestones-heading" className={`${panel} scroll-mt-48 p-4 md:scroll-mt-28`}>
              <div id="milestones-heading"><PanelHeading eyebrow="Milestones" copy="Audience progress over time." /></div>
              <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">{dashboard.milestones.milestones.map((milestone) => <li key={milestone.target} className={`rounded-md border p-2.5 text-center ${milestone.achieved ? "border-[#a67c35] bg-[#b68a3b] text-white" : dashboard.milestones.next?.target === milestone.target ? "border-[#a67c35] bg-[#fffaf1]" : "border-line bg-[#fbf8f2]"}`}><p className={`font-serif text-xl ${milestone.achieved ? "text-white" : "text-[#0b1d33]"}`}>{milestone.target.toLocaleString()}</p><p className={`mt-1 text-[8px] uppercase tracking-[0.08em] ${milestone.achieved ? "text-white/85" : "text-muted"}`}>{milestone.achieved ? `Achieved · ${formatAdminDate(milestone.achievedAt)}` : dashboard.milestones.next?.target === milestone.target ? "Next milestone" : "Future"}</p></li>)}</ol>
              {dashboard.milestones.next ? <div className="mt-4 border-t border-line pt-3"><div className="flex justify-between text-[10px]"><span className="font-semibold text-[#0b1d33]">Next: {dashboard.milestones.next.target.toLocaleString()} subscribers</span><span className="text-muted">{overview.total} / {dashboard.milestones.next.target}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e5d9c8]"><div className="h-full rounded-full bg-[#a67c35]" style={{ width: `${dashboard.milestones.progress}%` }} /></div></div> : <p className="mt-4 border-t border-line pt-3 text-xs text-muted">All current milestones have been reached.</p>}
            </section>

            <section id="audience-snapshot" tabIndex={-1} aria-labelledby="snapshot-heading" className={`${panel} scroll-mt-48 border-[#c7ae7d] bg-[#fffaf1] p-4 md:scroll-mt-28`}>
              <div id="snapshot-heading"><PanelHeading eyebrow="Audience snapshot" copy="A concise summary for future conversations." /></div>
              <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">{[["Tracking start", formatAdminDate(dashboard.audienceSnapshot.trackingStartAt)], ["Active subscribers", dashboard.audienceSnapshot.activeSubscribers.toLocaleString()], ["Net growth · 30 days", signed(dashboard.audienceSnapshot.net30Days)], ["Net growth · 90 days", signed(dashboard.audienceSnapshot.net90Days)], ["Average monthly net growth", dashboard.audienceSnapshot.averageMonthlyNetGrowth === null ? "Not enough history" : dashboard.audienceSnapshot.averageMonthlyNetGrowth.toFixed(1)], ["Welcome delivery rate", formatPercent(dashboard.audienceSnapshot.welcomeDeliveryRate, 1)], ["Unsubscribe rate", formatPercent(dashboard.audienceSnapshot.unsubscribeRate, 1)], ["Primary source", sourceLabel(dashboard.audienceSnapshot.primarySource)]].map(([label, value]) => <div key={label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-[#e4d7c2] pb-2"><dt className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt><dd className="text-right text-[11px] font-medium text-[#0b1d33]">{value}</dd></div>)}</dl>
              <div className="mt-4 rounded-md border border-[#dfd0b8] bg-[#fbf5e9] px-3 py-2 text-[10px] leading-4 text-muted"><p>Open and click tracking are not enabled, preserving subscriber privacy.</p><p>Exportable audience reports can be added once engagement history is available.</p></div>
            </section>
          </div>

          <GlobalAudienceSection />
        </div>
      </div>
    </div>
  );
}
