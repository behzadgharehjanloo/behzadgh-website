"use client";
import {useEffect,useRef,useState} from 'react';
import {AdminGrowthChart} from '@/components/AdminGrowthChart';
import {ADMIN_RANGES} from '@/lib/admin-dashboard.mjs';
import {formatAdminDate,formatAdminCalendarDay} from '@/lib/admin-date-format.mjs';
import type {AdminGrowthData} from '@/lib/admin-growth';
const panel="rounded-[10px] border border-line bg-[#fffdf8] shadow-[0_10px_30px_rgba(11,29,51,0.035)]";
const rangeLabels:Record<string,string>={'7':'7D','30':'1M','183':'6M','365':'1Y','1826':'5Y',all:'All'};
function signed(value:number){return (value>0?'+':'')+value.toLocaleString();}
function formatPercent(value:number|null,digits=0){return value===null?'—':value.toFixed(digits)+'%';}
function PanelHeading({ eyebrow, title, copy }: { eyebrow: string; title?: string; copy?: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8b692f]">{eyebrow}</p>
      {title ? <h2 className="mt-1.5 font-serif text-2xl leading-tight text-[#0b1d33]">{title}</h2> : null}
      {copy ? <p className="mt-1 text-xs leading-5 text-muted">{copy}</p> : null}
    </div>
  );
}


export function AdminAudienceGrowth({initialData,endpoint='/api/admin/growth'}:{initialData:AdminGrowthData;endpoint?:string}){
 const [dashboard,setDashboard]=useState(initialData);
 const [loading,setLoading]=useState(false),[error,setError]=useState('');
 const controller=useRef<AbortController|null>(null);
 const requested=useRef({range:initialData.selectedRange,compare:initialData.compareGrowth});
 useEffect(()=>()=>controller.current?.abort(),[]);
 const overview=dashboard.overview;
 const lowData=overview.total<=2||dashboard.growth.filter(point=>point.signups>0).length<=1;
 async function update(range:string,compare:boolean){
  requested.current={range,compare};controller.current?.abort();
  const request=new AbortController();controller.current=request;
  setLoading(true);setError('');
  try{
   const params=new URLSearchParams({range,compare:compare?'1':'0'});
   const response=await fetch(endpoint+'?'+params,{signal:request.signal,cache:'no-store'});
   if(!response.ok)throw new Error(response.status===401?'Session expired. Sign in again.':'Unable to update audience growth.');
   const data:AdminGrowthData=await response.json();
   if(request.signal.aborted)return;
   setDashboard(data);
   // No App Router navigation, history mutation, focus movement or scroll restoration.
   // Keep the page, loading boundary, controls and chart mounted throughout the request.
  }catch(cause){if(!request.signal.aborted)setError(cause instanceof Error?cause.message:'Unable to update audience growth.');}
  finally{if(!request.signal.aborted)setLoading(false);}
 }
 return (          <div className="mt-5 grid items-stretch gap-4">
            <section id="growth" tabIndex={-1} aria-labelledby="growth-heading" aria-busy={loading} className={`${panel} min-h-[580px] scroll-mt-48 p-4 md:scroll-mt-28 sm:p-5`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div id="growth-heading"><PanelHeading eyebrow="Audience growth" copy={`Historical active audience · ${dashboard.growthGranularity} · America/New_York`} /></div>
                <div className="flex flex-wrap items-center gap-2">
                  <nav aria-label="Growth range" className="inline-flex w-fit shrink-0 gap-0.5 rounded-full border border-line bg-[#f3ece1] p-0.5">
                    {ADMIN_RANGES.map((range) => <button type="button" key={range} onClick={() => update(range, requested.current.compare)} aria-current={dashboard.selectedRange === range ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#a67c35]/50 ${dashboard.selectedRange === range ? "bg-[#0b1d33] text-[#fffaf1]" : "text-muted hover:text-[#0b1d33]"}`}>{rangeLabels[range]}</button>)}
                  </nav>
                  <button type="button" onClick={() => update(requested.current.range, !requested.current.compare)} role="switch" aria-checked={dashboard.compareGrowth} className="inline-flex min-h-8 items-center gap-2 rounded-full border border-line bg-[#fffdf8] px-3 text-[10px] font-semibold text-[#0b1d33] focus:outline-none focus:ring-2 focus:ring-[#a67c35]/50"><span aria-hidden="true" className={`relative h-4 w-7 rounded-full transition ${dashboard.compareGrowth ? "bg-[#17304d]" : "bg-[#d8cfc2]"}`}><span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition ${dashboard.compareGrowth ? "left-3.5" : "left-0.5"}`} /></span>Compare previous period</button>
                </div>
              </div>
              <div className="h-5 text-[10px] text-muted" role="status">{loading ? "Updating audience growth…" : error ? <span role="alert">{error} <button type="button" onClick={() => update(requested.current.range, requested.current.compare)} className="underline">Retry</button></span> : null}</div>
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

);
}
