export type EditorialStage='draft'|'review'|'ready';
export const editorialLabels:Record<EditorialStage,string>={draft:'Draft',review:'In Review',ready:'Ready'};

// datetime-local has no timezone. Interpret it explicitly as New York wall time,
// reject nonexistent DST times, and never use the administrator's device timezone.
export function newYorkInput(iso:string){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
 return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function newYorkSchedule(value:string){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Choose a valid New York date and time.');
 const wall=Date.parse(value+'Z');
 const candidates=[4,5].map(offset=>new Date(wall+offset*3600000)).filter(d=>newYorkInput(d.toISOString())===value);
 if(candidates.length!==1)throw Error('This New York time is skipped or repeated by daylight saving. Choose a different time.');
 return candidates[0].toISOString();
}
export function validAutosave(draft:{title:string;slug:string;body:string;imageAlt:string;excerpt:string;imageCaption:string;seoDescription:string}){
 return !!draft.title.trim()&&draft.title.trim().length<=160&&/^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug)&&!!draft.body.trim()&&draft.body.length<=15000&&draft.imageAlt.trim().length<=250&&draft.excerpt.length<=1000&&draft.imageCaption.length<=1000&&draft.seoDescription.length<=500;
}
