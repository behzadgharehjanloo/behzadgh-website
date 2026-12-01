'use client';
import {StudioIcon} from './StudioIcon';
import {newYorkInput} from '@/lib/notes-studio-editorial';

type CalendarNote={id:string;title:string;state:string;scheduled_at:string|null;published_at:string|null};
export function StudioPublicationCalendar<T extends CalendarNote>({notes,month,onMonth,onChoose,onExpand}:{notes:T[];month:Date;onMonth:(month:Date)=>void;onChoose:(note:T)=>void;onExpand:()=>void}){
 const key=month.getFullYear()+'-'+String(month.getMonth()+1).padStart(2,'0');
 const entries=notes.flatMap(note=>{
  const date=note.state==='published'?note.published_at:note.state==='scheduled'?note.scheduled_at:null;
  return date&&newYorkInput(date).startsWith(key)?[{note,date,day:Number(newYorkInput(date).slice(8,10))}]:[];
 }).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
 const offset=new Date(month.getFullYear(),month.getMonth(),1).getDay();
 const days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 return <section className="studio-upcoming">
  <h4 className="flex items-center gap-2 font-serif text-xl"><StudioIcon name="calendar"/>Publication Calendar</h4>
  <p className="mt-2 text-xs">America/New_York · Planned and actual dates</p>
  <div className="mt-3 flex items-center justify-between">
   <button type="button" aria-label="Previous calendar month" onClick={()=>onMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}>‹</button>
   <span className="text-sm">{month.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</span>
   <button type="button" aria-label="Next calendar month" onClick={()=>onMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}>›</button>
  </div>
  <div className="studio-calendar-days" aria-label="Publication days">
   {['Su','Mo','Tu','We','Th','Fr','Sa'].map(day=><span className="studio-calendar-weekday" key={day}>{day}</span>)}
   {Array.from({length:offset},(_,i)=><span key={'blank-'+i}/>)}
   {Array.from({length:days},(_,i)=>{
    const matches=entries.filter(entry=>entry.day===i+1);
    return matches.length?<button type="button" key={i} className="studio-calendar-event" title={matches.map(entry=>(entry.note.state==='published'?'Published: ':'Planned: ')+entry.note.title).join('; ')} aria-label={`${i+1}: ${matches.map(entry=>entry.note.title).join(', ')}`} onClick={()=>onChoose(matches[0].note)}>{i+1}</button>:<span key={i}>{i+1}</span>;
   })}
  </div>
  {entries.slice(0,5).map(({note,date})=><button className="studio-upcoming-note" type="button" key={note.id} onClick={()=>onChoose(note)}><span>{note.title}</span><small>{note.state==='published'?'Published':'Planned'} · {newYorkInput(date).replace('T',' ')} NY</small></button>)}
  {!entries.length&&<p className="my-4 text-sm text-[#786e61]">No publications this month.</p>}
  <button type="button" className="mt-3 text-sm underline" onClick={onExpand}>View full calendar →</button>
 </section>;
}
