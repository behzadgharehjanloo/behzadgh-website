import {query} from './database';
import {subscriberWhere,ADMIN_PAGE_SIZE,type AdminFilters,type AdminSubscriber,RECENT_ACTIVITY_QUERY} from './admin-dashboard.mjs';
export async function loadSubscribers(filters:AdminFilters,sort:string){
 const where=subscriberWhere(filters);
 const total=Number((await query<{count:number}>(`SELECT COUNT(*)::int AS count FROM subscribers s ${where.sql}`,where.params))[0]?.count??0);
 const pageCount=Math.max(1,Math.ceil(total/ADMIN_PAGE_SIZE)),page=Math.min(filters.page,pageCount);
 const [subscribers,sources]=await Promise.all([
 query<AdminSubscriber>(`SELECT s.*,COALESCE(w.status,CASE WHEN s.welcome_sent_at IS NOT NULL THEN 'sent' ELSE 'not_queued' END) AS welcome_status FROM subscribers s LEFT JOIN LATERAL (SELECT status FROM email_outbox WHERE subscriber_id=s.id AND kind='welcome' ORDER BY created_at DESC,id DESC LIMIT 1) w ON TRUE ${where.sql} ORDER BY s.created_at ${sort==='asc'?'ASC':'DESC'},s.id ${sort==='asc'?'ASC':'DESC'} LIMIT $${where.params.length+1} OFFSET $${where.params.length+2}`,[...where.params,ADMIN_PAGE_SIZE,(page-1)*ADMIN_PAGE_SIZE]),
 query<{source:string}>("SELECT DISTINCT consent_source AS source FROM subscribers ORDER BY source")]);
 return {subscribers,sources,filteredCount:total,pageCount,page,selectedRange:filters.range,compareGrowth:filters.compare};
}
export const activityTypes=['subscriber_joined','welcome_sent','subscriber_unsubscribed','welcome_failed','activated','unsubscribed','suppressed'];
export function activityFilters(input:Record<string,string|string[]|undefined>){
 const scalar=(v:string|string[]|undefined)=>Array.isArray(v)?v[0]:v;
 const type=scalar(input.type)??''; const params:unknown[]=[],clauses:string[]=[];
 if(activityTypes.includes(type)){params.push(type);clauses.push('event_type=$'+params.length);}
 const email=scalar(input.email)?.trim().slice(0,254);if(email){params.push('%'+email.replace(/[\\%_]/g,'\\$&')+'%');clauses.push("email ILIKE $"+params.length+" ESCAPE '\\'");}
 for(const [key,operator] of [['from','>='],['to','<']] as const){const value=scalar(input[key]);if(value&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value){params.push(value);clauses.push("occurred_at "+operator+" EXTRACT(EPOCH FROM (( $"+params.length+"::date"+(key==='to'?" + 1":"")+")::timestamp AT TIME ZONE 'America/New_York'))");}}
 return {params,sql:clauses.length?'WHERE '+clauses.join(' AND '):''};
}
export async function loadActivity(input:Record<string,string|string[]|undefined>){
 const where=activityFilters(input);
 const legacy=RECENT_ACTIVITY_QUERY.slice(0,RECENT_ACTIVITY_QUERY.lastIndexOf(' ORDER BY'));
 const base=`WITH history AS (${legacy} UNION ALL SELECT e.event_type,s.email,e.occurred_at FROM subscriber_events e JOIN subscribers s ON s.id=e.subscriber_id)`;
 const total=Number((await query<{count:number}>(`${base} SELECT COUNT(*)::int AS count FROM history ${where.sql}`,where.params))[0]?.count??0);
 const raw=Number(input.page),pageCount=Math.max(1,Math.ceil(total/25)),page=Math.min(Number.isSafeInteger(raw)&&raw>0?raw:1,pageCount);
 const summary=await query<{event_type:string;count:number}>(`${base} SELECT event_type,COUNT(*)::int AS count FROM history ${activityFilters({...input,type:undefined}).sql} GROUP BY event_type`,activityFilters({...input,type:undefined}).params);
 const rows=await query<{event_type:string;email:string;occurred_at:number}>(`${base} SELECT * FROM history ${where.sql} ORDER BY occurred_at DESC,event_type,email LIMIT $${where.params.length+1} OFFSET $${where.params.length+2}`,[...where.params,25,(page-1)*25]);
 return {rows,page,pageCount,total,summary};
}
