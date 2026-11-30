import Link from "next/link";
import {formatAdminDate} from "@/lib/admin-date-format.mjs";
import {ADMIN_STATUSES,parseAdminFilters,type AdminFilters} from "@/lib/admin-dashboard.mjs";
import {loadSubscribers} from "@/lib/admin-management";
import {requireAdmin} from "@/lib/auth";
const panel="rounded-lg border border-line bg-[#fffdf8]";
function statusColors(status: string) {
  switch (status.toLowerCase()) {
    case "active": return "border-[#b9cbae] bg-[#edf4e9] text-[#315537]";
    case "unsubscribed": return "border-[#dfb9b4] bg-[#f5e4e1] text-[#984f49]";
    case "pending": return "border-[#e0cfa7] bg-[#f6eed9] text-[#8b6b2e]";
    default: return "border-[#d5cec5] bg-[#eeece9] text-[#706963]";
  }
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
  const next = { ...filters, ...overrides } as AdminFilters & {sort?:string};
  const params = new URLSearchParams();
  params.set("sort",next.sort ?? "desc"); if (next.search) params.set("search", String(next.search));
  if (next.status !== "all") params.set("status", String(next.status));
  if (next.source !== "all") params.set("source", String(next.source));
  const range = next.range === "auto" ? undefined : String(next.range);
  if (range) params.set("range", range);
  if (next.compare) params.set("compare", "1");
  if (Number(next.page) > 1) params.set("page", String(next.page));
  const suffix = params.toString();
  return suffix ? `/admin/subscribers?${suffix}` : "/admin/subscribers";
}

function exportHref(filters: AdminFilters, format: "xlsx" | "csv") {
  const url = withFilters(filters, { page: 1 });
  const queryString = url.includes("?") ? url.slice(url.indexOf("?")) : "";
  return `/api/admin/subscribers.${format}${queryString}`;
}


function PanelHeading({ eyebrow, title, copy }: { eyebrow: string; title?: string; copy?: string }) {
  return (
    <div>
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#8b692f]">{eyebrow}</p>
      {title ? <h2 className="mt-1.5 font-serif text-2xl leading-tight text-[#0b1d33]">{title}</h2> : null}
      {copy ? <p className="mt-1 text-sm leading-5 text-muted">{copy}</p> : null}
    </div>
  );
}


export default async function SubscribersPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
await requireAdmin();const input=await searchParams;const sort=input.sort==='asc'?'asc':'desc';const filters={...parseAdminFilters(input),sort};const dashboard=await loadSubscribers(filters,sort);
return <div className="py-6"><h1 className="font-serif text-3xl">Subscribers</h1><div className="my-3 flex gap-4 text-sm"><Link href={exportHref(filters,'csv')}>Export CSV</Link><Link href={exportHref(filters,'xlsx')}>Export Excel</Link></div>          <section id="subscribers" tabIndex={-1} aria-labelledby="subscribers-heading" className={`${panel} mt-4 scroll-mt-48 p-4 md:scroll-mt-28 sm:p-5`}>
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div id="subscribers-heading"><PanelHeading eyebrow="Subscribers" copy={`${dashboard.filteredCount.toLocaleString()} matching record${dashboard.filteredCount === 1 ? "" : "s"}, sorted by signup date.`} /></div>
              <form method="get" action="/admin/subscribers" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 lg:items-end"><input type="hidden" name="range" value={dashboard.selectedRange} />{filters.compare ? <input type="hidden" name="compare" value="1" /> : null}<label className="text-sm font-semibold text-[#0b1d33]"><span className="sr-only">Name or email</span><input name="search" type="search" defaultValue={filters.search} placeholder="Search by name or email…" maxLength={254} autoComplete="off" className="min-h-10 w-full rounded-md border border-line bg-[#fbf8f2] px-3 text-sm font-normal outline-none placeholder:text-muted focus:border-[#a67c35] focus:ring-2 focus:ring-[#a67c35]/20" /></label><label className="text-sm font-semibold text-[#0b1d33]"><span className="sr-only">Status</span><select name="status" aria-label="Status" defaultValue={filters.status} className="min-h-10 w-full rounded-md border border-line bg-[#fbf8f2] px-3 text-sm font-normal outline-none focus:border-[#a67c35]"><option value="all">All statuses</option>{ADMIN_STATUSES.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}</select></label><label className="text-sm font-semibold text-[#0b1d33]"><span className="sr-only">Source</span><select name="source" aria-label="Source" defaultValue={filters.source} className="min-h-10 w-full rounded-md border border-line bg-[#fbf8f2] px-3 text-sm font-normal outline-none focus:border-[#a67c35]"><option value="all">All sources</option>{dashboard.sources.map((source) => <option key={source.source} value={source.source}>{sourceLabel(source.source)}</option>)}</select></label><label className="text-sm">Signup date<select name="sort" defaultValue={sort} className="ml-2 border border-line p-2"><option value="desc">Newest first</option><option value="asc">Oldest first</option></select></label><button type="submit" className="min-h-10 rounded-md bg-[#0b1d33] px-5 text-sm font-semibold text-[#fffaf1] transition hover:bg-[#17304d] focus:outline-none focus:ring-2 focus:ring-[#a67c35]/50">Apply</button></form>
            </div>
            {dashboard.subscribers.length === 0 ? <div className="mt-4 rounded-lg border border-dashed border-line bg-[#fbf8f2] px-5 py-8 text-center"><p className="font-serif text-xl text-[#0b1d33]">No subscribers found.</p><p className="mt-1 text-sm text-muted">Adjust the email, status, or source filter.</p></div> : <><div className="mt-4 hidden overflow-x-auto rounded-lg border border-line md:block"><table className="w-full min-w-[1040px] border-collapse bg-[#fffdf8] text-left text-sm"><thead className="bg-[#eee5d8] text-[#0b1d33]"><tr>{["Email", "Joined", "Status", "Source", "Welcome status", "Welcome sent", "Unsubscribed"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead><tbody>{dashboard.subscribers.map((subscriber) => <tr key={subscriber.id} className="border-t border-line/80 align-top"><td className="max-w-[250px] break-all px-4 py-3 text-[15px] font-medium text-[#0b1d33]">{subscriber.email}</td><td className="whitespace-nowrap px-4 py-3 text-muted">{formatAdminDate(subscriber.created_at)}</td><td className="px-4 py-3"><span className={"inline-flex rounded-full border px-2 py-0.5 font-semibold capitalize" + " " + statusColors(subscriber.status)}>{subscriber.status}</span></td><td className="px-4 py-3 text-muted">{sourceLabel(subscriber.consent_source)}</td><td className="px-4 py-3 capitalize text-muted">{titleCase(subscriber.welcome_status)}</td><td className="whitespace-nowrap px-4 py-3 text-muted">{formatAdminDate(subscriber.welcome_sent_at)}</td><td className="whitespace-nowrap px-4 py-3 text-muted">{formatAdminDate(subscriber.unsubscribed_at)}</td></tr>)}</tbody></table></div><div className="mt-4 grid gap-2 md:hidden">{dashboard.subscribers.map((subscriber) => <article key={subscriber.id} className="rounded-lg border border-line bg-[#fbf8f2] p-3"><div className="flex items-start justify-between gap-3"><p className="break-all text-[15px] font-semibold text-[#0b1d33]">{subscriber.email}</p><span className={"rounded-full border px-2 py-0.5 text-sm font-semibold capitalize" + " " + statusColors(subscriber.status)}>{subscriber.status}</span></div><dl className="mt-3 grid grid-cols-2 gap-3 text-sm"><div><dt className="text-muted">Joined</dt><dd className="mt-0.5 text-[#0b1d33]">{formatAdminDate(subscriber.created_at)}</dd></div><div><dt className="text-muted">Source</dt><dd className="mt-0.5 text-[#0b1d33]">{sourceLabel(subscriber.consent_source)}</dd></div><div><dt className="text-muted">Welcome</dt><dd className="mt-0.5 text-[#0b1d33]">{titleCase(subscriber.welcome_status)}</dd></div><div><dt className="text-muted">Unsubscribed</dt><dd className="mt-0.5 text-[#0b1d33]">{formatAdminDate(subscriber.unsubscribed_at)}</dd></div></dl></article>)}</div></>}
            {dashboard.pageCount > 1 ? <nav aria-label="Subscriber pagination" className="mt-4 flex items-center justify-between gap-4 text-sm">{dashboard.page > 1 ? <Link href={withFilters(filters, { range: dashboard.selectedRange, page: dashboard.page - 1 })} className="font-medium text-[#0b1d33] underline">Previous</Link> : <span className="text-muted/60">Previous</span>}<span className="text-muted">Page {dashboard.page} of {dashboard.pageCount}</span>{dashboard.page < dashboard.pageCount ? <Link href={withFilters(filters, { range: dashboard.selectedRange, page: dashboard.page + 1 })} className="font-medium text-[#0b1d33] underline">Next</Link> : <span className="text-muted/60">Next</span>}</nav> : null}
          </section></div>;}