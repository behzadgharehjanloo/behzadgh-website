'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import {StudioReadingPreview} from './notes/StudioReadingPreview';
import {StudioEmailPreview} from './notes/StudioEmailPreview';
import {editorialLabels,newYorkInput,newYorkSchedule,validAutosave,type EditorialStage} from '@/lib/notes-studio-editorial';
import {savedTime} from '@/lib/notes-studio-save-time';
import {PrivatePhotographFraming} from './notes/PrivatePhotographFraming';
import {StudioPublicationCalendar} from './notes/StudioPublicationCalendar';
import {StudioIcon} from './notes/StudioIcon';
import type {Framing} from '@/lib/notes-framing';
import {readLocalPhotographPreview,localEmailPhotographPreview,prepareLocalPhotoUpload} from '@/lib/notes-photo-local-preview';

type Note={id:string;slug:string;title:string;body:string;image_alt:string;state:'draft'|'scheduled'|'published'|'cancelled';paused:boolean;editorial_stage?:EditorialStage;revision:number;scheduled_at:string|null;published_at:string|null;narrator:'Behzad'|'Steven';excerpt:string;image_caption:string;seo_description:string;created_at?:string;updated_at?:string;photo_id:string|null;photo_framing:Framing|null};
type Draft={slug:string;title:string;body:string;imageAlt:string;narrator:'Behzad'|'Steven';excerpt:string;imageCaption:string;seoDescription:string;framing:Framing|null};
type HistoricalNote={note_id:string;revision:number;title:string;body:string;narrator:'Behzad'|'Steven';saved_at:string;slug:string;image_alt:string;excerpt:string;image_caption:string;seo_description:string;photo_id:string|null;photo_framing:Framing|null};
type View='notes'|'calendar'|'delivery';
type Preview='website'|'email';
const blank:Draft={slug:'',title:'',body:'',imageAlt:'',narrator:'Behzad',excerpt:'',imageCaption:'',seoDescription:'',framing:null};
const primary='inline-flex min-h-11 items-center justify-center rounded-md bg-[#172d42] px-5 py-2.5 text-sm font-medium text-[#fffdf8] transition hover:bg-[#29445b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b08a4c] disabled:cursor-not-allowed disabled:opacity-40';
const secondary='inline-flex min-h-11 items-center justify-center rounded-md border border-[#d4c4aa] bg-[#fffdf8] px-4 py-2.5 text-sm font-medium text-[#172d42] transition hover:bg-[#f3ebdf] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b08a4c] disabled:cursor-not-allowed disabled:opacity-40';
const field='mt-2 w-full rounded-md border border-[#d9cdbb] bg-[#fffefa] px-4 py-3 text-[15px] text-[#172d42] outline-none transition focus:border-[#9a753b] focus:ring-2 focus:ring-[#b99a68]/20 disabled:bg-[#f3efe7]';
const panel='rounded-xl border border-[#ded3c3] bg-[#fffdf9] shadow-[0_8px_28px_rgba(21,37,50,0.035)]';
const displayDate=(value:string|null|undefined)=>value?new Date(value).toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric',timeZone:'America/New_York'}):'—';
const dateKey=(value:string)=>new Date(value).toLocaleDateString('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/New_York'});
const titleFor=(note:Note)=>note.title||'Untitled Note';
function slugFromTitle(title:string){return title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75).replace(/-$/,'');}
function countWords(body:string){return body.trim()?body.trim().split(/\s+/).length:0;}
function statusLabel(note:Note){return note.paused?'Paused':note.state==='draft'?editorialLabels[note.editorial_stage??'draft']:note.state[0].toUpperCase()+note.state.slice(1);}
function Pill({note}:{note:Note}){return <span className={'inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium '+(note.state==='published'?'border-[#bbcfbd] bg-[#eef4ee] text-[#3d654b]':note.state==='scheduled'?'border-[#dec69a] bg-[#fbf3e2] text-[#805f28]':'border-[#dfd7cb] bg-[#f5f0e8] text-[#675f53]')}>{statusLabel(note)}</span>;}
async function action(payload:Record<string,unknown>){
 const response=await fetch('/api/admin/notes-studio',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const data=await response.json();
 if(!response.ok)throw new Error(data.error??'The operation could not be completed.');
 return data;
}

export function NotesStudioEditor({initialNotes,deliveryEnabled,cloudPhotosEnabled}:{initialNotes:Note[];deliveryEnabled:boolean;cloudPhotosEnabled:boolean}){
 const [notes,setNotes]=useState(initialNotes);
 const [view,setView]=useState<View>('notes');
 const [selection,setSelection]=useState<string|null>(null);
 const [draft,setDraft]=useState<Draft>(blank);
 const [saved,setSaved]=useState<Draft>(blank);
 const [revision,setRevision]=useState<number|null>(null);
 const [state,setState]=useState<Note['state']>('draft');
 const [paused,setPaused]=useState(false);
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('all');
 const [focus,setFocus]=useState(false);
 const [saveState,setSaveState]=useState<'idle'|'saving'|'failed'>('idle');
 const [saveBlocked,setSaveBlocked]=useState(false);
 const [allHistory,setAllHistory]=useState(false);
 const [confirmation,setConfirmation]=useState<{title:string;execute:()=>Promise<void>}|null>(null);
 const confirmDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(confirmation)confirmDialog.current?.showModal();else confirmDialog.current?.close();},[confirmation]);
 const saveLock=useRef(false);
 const latestDraft=useRef(draft);latestDraft.current=draft;
 const [previewMode,setPreviewMode]=useState<Preview>('website');
 const [editorTab,setEditorTab]=useState<'edit'|'website'|'email'>('edit');
 const [device,setDevice]=useState<'desktop'|'mobile'>('desktop');

 const [previewOpen,setPreviewOpen]=useState(false);
 const previewDialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(previewOpen)previewDialog.current?.showModal();else previewDialog.current?.close();},[previewOpen]);
 const [scheduleDate,setScheduleDate]=useState('');
 const [testEmail,setTestEmail]=useState('');
 const [test,setTest]=useState<{id:string;recipient:string;subject:string}|null>(null);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [emailImage,setEmailImage]=useState<string|undefined>(undefined);
 const [pendingPhoto,setPendingPhoto]=useState<File|null>(null);
 const [pendingPhotoUrl,setPendingPhotoUrl]=useState<string|undefined>();
 const [pendingEmailData,setPendingEmailData]=useState<string|undefined>();
 const [photoReading,setPhotoReading]=useState(false);
 const [photoProblem,setPhotoProblem]=useState('');
 const photoValidationController=useRef<AbortController|null>(null);
 const photoPickNumber=useRef(0);
 useEffect(()=>()=>{if(pendingPhotoUrl)URL.revokeObjectURL(pendingPhotoUrl);},[pendingPhotoUrl]);
 useEffect(()=>()=>photoValidationController.current?.abort(),[]);
 const [history,setHistory]=useState<HistoricalNote[]|null>(null);
 const [historyOpen,setHistoryOpen]=useState(false);
 const [historySelected,setHistorySelected]=useState<number|null>(null);
 const [month,setMonth]=useState(()=>{const today=newYorkInput(new Date().toISOString());return new Date(Number(today.slice(0,4)),Number(today.slice(5,7))-1,1);});
 const selected=notes.find(n=>n.id===selection);
 const dirty=JSON.stringify(draft)!==JSON.stringify(saved)||pendingPhoto!==null;
 // Parity with the verified local NoteEditor: protect unsaved memoir text.
 useEffect(()=>{
  if(!dirty)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
  const navigation=(event:MouseEvent)=>{
   if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const anchor=event.target instanceof Element?event.target.closest('a'):null;
   if(!anchor||anchor.target==='_blank'||anchor.hasAttribute('download'))return;
   if(!window.confirm('Leave this draft? Unsaved changes will be lost.')){
    event.preventDefault();event.stopPropagation();
   }
  };
  window.addEventListener('beforeunload',warn);
  document.addEventListener('click',navigation,true);
  return()=>{window.removeEventListener('beforeunload',warn);document.removeEventListener('click',navigation,true);};
 },[dirty]);
 const editable=state==='draft';
 const searched=useMemo(()=>notes.filter(n=>[n.title,n.narrator].join(' ').toLowerCase().includes(search.trim().toLowerCase())&&(filter==='all'||(n.state==='draft'?(n.editorial_stage??'draft')===filter:n.state===filter))),[notes,search,filter]);
 const counts={drafts:notes.filter(n=>n.state==='draft').length,scheduled:notes.filter(n=>n.state==='scheduled').length,published:notes.filter(n=>n.state==='published').length};
 function guardUnsaved(){return !dirty||window.confirm('You have unsaved changes. Leave this draft without saving?');}
 async function showHistory(){
  if(!selection)return;
  setHistoryOpen(true);setHistorySelected(null);
  await run(async()=>{
   const result=await action({action:'history',id:selection});
   setHistory(result.revisions as HistoricalNote[]);
  });
 }
 function choose(n:Note){
  if(saveLock.current||busy||!guardUnsaved())return;
  photoValidationController.current?.abort();photoPickNumber.current++;
  setPendingPhoto(null);setPendingPhotoUrl(undefined);setPendingEmailData(undefined);setPhotoProblem('');setPhotoReading(false);
  setHistory(null);setHistoryOpen(false);setHistorySelected(null);
  const values={title:n.title,slug:n.slug,body:n.body,imageAlt:n.image_alt,narrator:n.narrator??'Behzad',excerpt:n.excerpt??'',imageCaption:n.image_caption??'',seoDescription:n.seo_description??'',framing:n.photo_framing??null};
  setSelection(n.id);setDraft(values);setSaved(values);setRevision(n.revision);
  setState(n.state);setPaused(n.paused);setPreviewOpen(false);setEditorTab('edit');
  setScheduleDate(n.scheduled_at?newYorkInput(n.scheduled_at):'');
  setTest(null);setMessage('');setSaveBlocked(false);setSaveState('idle');setView('notes');
 }
 function fresh(){
  if(saveLock.current||busy||!guardUnsaved())return;
  photoValidationController.current?.abort();photoPickNumber.current++;
  setPendingPhoto(null);setPendingPhotoUrl(undefined);setPendingEmailData(undefined);setPhotoProblem('');setPhotoReading(false);
  setHistory(null);setHistoryOpen(false);setHistorySelected(null);
  setSelection(null);setDraft(blank);setSaved(blank);setRevision(null);setState('draft');setPaused(false);
  setPreviewOpen(false);setEditorTab('edit');setTest(null);setMessage('');setSaveBlocked(false);setSaveState('idle');setView('notes');
 }
 function incorporate(n:Note,snapshot?:Draft){
  setHistory(null);setHistorySelected(null);
  setNotes(prev=>[n,...prev.filter(x=>x.id!==n.id)]);
  const values={title:n.title,slug:n.slug,body:n.body,imageAlt:n.image_alt,narrator:n.narrator??'Behzad',excerpt:n.excerpt??'',imageCaption:n.image_caption??'',seoDescription:n.seo_description??'',framing:n.photo_framing??null};
  setSelection(n.id);if(!snapshot||JSON.stringify(latestDraft.current)===JSON.stringify(snapshot)){setDraft(values);}setSaved(values);setRevision(n.revision);setState(n.state);setPaused(n.paused);
  setTest(null);
 }
 async function selectPhotograph(file:File){
  const number=++photoPickNumber.current;
  photoValidationController.current?.abort();
  const controller=new AbortController();photoValidationController.current=controller;
  setPhotoProblem('');setPhotoReading(true);
  setMessage('Checking selected photograph…');
  try{
   // The same decoded, dimension-checked 10 MB preview process approved in Local.
   const url=await readLocalPhotographPreview(file,controller.signal);
   if(controller.signal.aborted||number!==photoPickNumber.current){URL.revokeObjectURL(url);return;}
   let emailPreview:string|undefined;
   try{emailPreview=await localEmailPhotographPreview(url);}catch{emailPreview=undefined;}
   if(controller.signal.aborted||number!==photoPickNumber.current){URL.revokeObjectURL(url);return;}
   setPendingPhotoUrl(url);setPendingEmailData(emailPreview);setPendingPhoto(file);
   setDraft(current=>({...current,framing:null}));
   setMessage('Photograph checked and loaded. Adjust crop and zoom before Save.');
   if(!cloudPhotosEnabled&&file.size>3*1024*1024)setPhotoProblem('Cloud original storage is not yet enabled. For now an optimized copy is stored, while your original stays unchanged on your computer.');
  }catch(error){
   if(number!==photoPickNumber.current||controller.signal.aborted)return;
   const message=error instanceof Error?error.message:'The photograph could not be read.';
   setPhotoProblem(message+' Your previously selected photograph remains unchanged.');
   setMessage(message);
  }finally{
   if(number===photoPickNumber.current){setPhotoReading(false);photoValidationController.current=null;}
  }
 }
 async function run(fn:()=>Promise<void>){
  if(busy||saveLock.current)return;
  saveLock.current=true;setBusy(true);setMessage('');
  try{await fn();}catch(error){setMessage(error instanceof Error?error.message:'The operation was unavailable.');}
  finally{saveLock.current=false;setBusy(false);}
 }

 async function saveDraft(automatic=false){
  if(saveLock.current||busy||!editable)return;
  if(automatic&&(pendingPhoto||photoReading||saveBlocked||!validAutosave(draft)))return;
  if(!dirty){setSaveState('idle');return;}
  const snapshot=draft;
  saveLock.current=true;setSaveState('saving');if(!automatic)setBusy(true);
  try{
        if(photoReading)throw Error('Photograph check is still in progress.');
        // Prepare the online copy before saving text, minimizing partial saves.
        // Before saving Note text, prepare only the legacy copy if cloud is unavailable.
        const prepared=pendingPhoto&&!cloudPhotosEnabled?await prepareLocalPhotoUpload(pendingPhoto):null;
        const hash=pendingPhoto&&cloudPhotosEnabled?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await pendingPhoto.arrayBuffer()))).map(v=>v.toString(16).padStart(2,'0')).join(''):null;
        const result=await action({action:'save',id:selection,revision,draft:snapshot});
        if(pendingPhoto&&cloudPhotosEnabled&&hash){
         try{
          const beginResponse=await fetch('/api/admin/notes-studio/photo/cloud',{method:'POST',credentials:'same-origin',cache:'no-store',
           headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'begin',noteId:result.note.id,revision:result.note.revision,size:pendingPhoto.size,mime:pendingPhoto.type,sha256:hash})});
          const begin=await beginResponse.json();
          if(!beginResponse.ok)throw Error(begin.error||'Private original upload authorization failed.');
          const uploaded=await fetch(begin.url,{method:'PUT',headers:{'Content-Type':pendingPhoto.type},body:pendingPhoto});
          if(!uploaded.ok)throw Error('The original image could not be uploaded to private storage.');
          const finishResponse=await fetch('/api/admin/notes-studio/photo/cloud',{method:'POST',credentials:'same-origin',cache:'no-store',
           headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'finalize',uploadId:begin.uploadId,noteId:result.note.id,alt:draft.imageAlt})});
          const finish=await finishResponse.json();
          if(!finishResponse.ok)throw Error(finish.error||'The original image was uploaded but could not be attached.');
          incorporate(finish.note);setPendingPhoto(null);setPendingPhotoUrl(undefined);setPendingEmailData(undefined);setPhotoProblem('');
          setMessage('Full original photograph saved in private cloud storage with a new immutable revision. No email sent.');
         }catch(error){incorporate(result.note,snapshot);throw Error((error instanceof Error?error.message:'Photograph upload failed')+' The Note text was saved, but the image was not attached. Re-select the photo and try again.');}
        }else if(prepared){
         const form=new FormData();
         form.set('photograph',prepared.file);form.set('noteId',result.note.id);form.set('revision',String(result.note.revision));form.set('alt',draft.imageAlt);
         const response=await fetch('/api/admin/notes-studio/photo',{method:'POST',body:form,credentials:'same-origin',cache:'no-store'});
         const upload=await response.json();
         if(!response.ok){incorporate(result.note,snapshot);throw Error((upload.error||'Photograph upload failed.')+' The Note text was saved, but the photo was not. Select the photograph again.');}
         incorporate(upload.note);setPendingPhoto(null);setPendingPhotoUrl(undefined);setPendingEmailData(undefined);setPhotoProblem('');
         setMessage(prepared.optimized?'Private Note saved with an optimized JPEG copy; original file on computer unchanged. Nothing sent.':'Note and photograph saved privately. Nothing published or sent.');
        }else{
         incorporate(result.note,snapshot);setMessage('Private revision saved. No publication or email sent.');
        }

   setSaveState('idle');setSaveBlocked(false);
  }catch(error){setSaveState('failed');setSaveBlocked(true);setMessage(error instanceof Error?error.message:'Save failed. Your text remains in the editor.');}
  finally{saveLock.current=false;if(!automatic)setBusy(false);}
 }
 useEffect(()=>{
  if(!dirty||!editable||view!=='notes'||busy||saveBlocked||pendingPhoto||photoReading||!validAutosave(draft))return;
  const timer=setTimeout(()=>void saveDraft(true),1600);
  return()=>clearTimeout(timer);
 },[draft,saved,revision,dirty,editable,view,busy,saveBlocked,pendingPhoto,photoReading,saveState]);
 function edit<K extends keyof Draft>(key:K,value:Draft[K]){setDraft(v=>({...v,[key]:value}));setPreviewOpen(false);setTest(null);}
 function openView(next:View){
  if(next!==view&&view==='notes'&&!guardUnsaved())return;
  if(saveLock.current||busy)return;setView(next);setMessage('');
 }
 const displayImage=pendingPhotoUrl??(selection&&selected?.photo_id?'/api/admin/notes-studio/photo?noteId='+encodeURIComponent(selection)+'&assetId='+encodeURIComponent(selected.photo_id):undefined);
 const imageUrl=selection&&selected?.photo_id?'/api/admin/notes-studio/photo?noteId='+encodeURIComponent(selection)+'&assetId='+encodeURIComponent(selected.photo_id):undefined;
 useEffect(()=>{
  setEmailImage(undefined);
  if(!imageUrl)return;
  const abort=new AbortController();
  void fetch(imageUrl,{credentials:'same-origin',cache:'no-store',signal:abort.signal}).then(async response=>{if(!response.ok)throw Error('Image unavailable');return response.blob();}).then(blob=>{
   if(abort.signal.aborted)return;
   const reader=new FileReader();
   reader.onload=()=>{if(!abort.signal.aborted&&typeof reader.result==='string')setEmailImage(reader.result);};
   reader.readAsDataURL(blob);
  }).catch(()=>{});
  return()=>abort.abort();
 },[imageUrl]);
 const firstDay=new Date(month.getFullYear(),month.getMonth(),1).getDay();
 const daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
 const squares=Array.from({length:Math.ceil((firstDay+daysInMonth)/7)*7},(_,i)=>i-firstDay+1);
 const scheduled=notes.filter(n=>n.state==='scheduled'&&n.scheduled_at);
 return <div data-focus={focus} className="notes-studio-workspace mt-2 overflow-hidden rounded-2xl border border-[#ded3c3] bg-[#f8f4ed] text-[#172d42] shadow-[0_16px_46px_rgba(21,37,50,0.05)]">
  <div className="notes-studio-ribbon flex flex-wrap items-center justify-between gap-3 border-b border-[#ded3c3] bg-[#fffdf8] px-4 py-3 md:px-6">
   <p className="flex items-center gap-2 text-xs font-medium text-[#665c4b]"><StudioIcon name="lock"/>Private editorial workspace · Drafts stay private until you publish</p>
   <div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-full border border-[#ded3c3] bg-[#faf3e7] px-3 py-1.5 text-[11px] font-medium text-[#755e42]"><StudioIcon name="lock"/>{deliveryEnabled?'Public delivery enabled':'Public delivery off'}</span><button type="button" className={primary+' studio-new-note gap-2'} onClick={fresh}><StudioIcon name="plus"/>New Note</button></div>
  </div>
  <nav aria-label="Notes Studio sections" className="studio-section-switcher">
 {([['notes','All Notes','notes'],['calendar','Publication Calendar','calendar'],['delivery','Delivery & Status','mail']] as const).map(([key,label,icon])=><button key={key} type="button" onClick={()=>openView(key)} aria-current={view===key?'page':undefined}><StudioIcon name={icon}/>{label}</button>)}
 </nav><div><div className="min-w-0">
   {view==='notes'&&<div className="studio-editorial-grid">
    <section className={panel+' notes-studio-notes-panel self-start p-4'}>
     <div className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-serif text-xl"><StudioIcon name="notes" className="text-[#967743]"/>My Notes</h3><button type="button" className={primary+' studio-new-note'} disabled={busy||saveState==='saving'} onClick={fresh}><StudioIcon name="plus"/> New Note</button></div>
     <label htmlFor="studio-search" className="sr-only">Search Notes</label>
     <input id="studio-search" className={field+' text-sm'} placeholder="Search title or narrator…" value={search} onChange={e=>setSearch(e.target.value)}/>
     <p className="studio-archive-intro">A personal and editorial archive of shared memories, in progress.</p>
 <div className="studio-archive-filters">{(['all','draft','review','ready','scheduled','published'] as const).map(key=><button key={key} type="button" aria-pressed={filter===key} onClick={()=>setFilter(key)}>{key==='all'?'All':key==='scheduled'?'Scheduled':key==='published'?'Published':editorialLabels[key]} ({notes.filter(n=>key==='all'||(n.state==='draft'?(n.editorial_stage??'draft')===key:n.state===key)).length})</button>)}</div>
 <div className="studio-archive-list mt-4 space-y-2 overflow-y-auto">
     {searched.length===0?<div className="rounded-lg border border-dashed border-[#d6cbb9] p-5 text-center"><p className="font-serif text-lg">{notes.length?'No matching Notes':'Your Notes will appear here'}</p><p className="mt-2 text-xs text-[#81766a]">Choose New Note to begin a draft.</p></div>:searched.map(note=><button key={note.id} type="button" onClick={()=>choose(note)} aria-current={selection===note.id?'true':undefined} className={'studio-note-card flex w-full gap-3 rounded-lg border p-3.5 text-left transition '+(selection===note.id?'border-[#af8b58] bg-[#f7efe1]':'border-[#ebe2d6] bg-white hover:border-[#bdab92]')}>
       {note.photo_id?<img className="studio-archive-thumb" src={'/api/admin/notes-studio/photo?noteId='+encodeURIComponent(note.id)+'&assetId='+encodeURIComponent(note.photo_id)} alt=""/>:<span className="studio-archive-thumb studio-photo-placeholder" aria-hidden="true"><StudioIcon name="pen"/></span>}
       <div className="min-w-0"><strong className="block break-words font-serif text-lg leading-snug">{titleFor(note)}</strong><p className="mt-2 text-sm">{note.narrator??'Behzad'} <Pill note={note}/></p><p className="mt-2 text-xs text-[#81766a]">{savedTime(note.updated_at??note.created_at)??'Saved time unavailable'}</p></div>
      </button>)}
     </div>
    </section>
    <section className={panel+' notes-studio-editor-panel min-w-0 p-4 md:p-6'}>
     <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5daca] pb-5">
      <div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9b7a43]">{selection?'NOTE EDITOR · REVISION '+revision:'NEW DRAFT'}</p><h3 className="mt-1 flex items-center gap-2 font-serif text-[26px] leading-tight"><StudioIcon name="note" className="h-6 w-6 text-[#a58554]"/>{draft.title||'An unwritten Note'}</h3></div>
      <div className="studio-save-state"><span role="status" aria-live="polite">{saveState==='saving'?'Saving…':saveState==='failed'?'Save failed':dirty?'Unsaved changes':selection?'All changes saved':'New draft'}</span><span>Word count: {countWords(draft.body).toLocaleString()} · Revision {revision??'—'}</span><button type="button" onClick={()=>setFocus(v=>!v)} aria-pressed={focus}>{focus?'Exit Focus Mode':'Focus Mode'}</button></div>
     </div>

     <div role="tablist" aria-label="Draft views" className="mt-5 flex flex-wrap gap-1.5 border-b border-[#ded1ba]">
      {([['edit','Editor'],['website','Website preview'],['email','Email preview']] as const).map(([key,label],index,tabs)=><button key={key} type="button" role="tab" id={'studio-tab-'+key} aria-controls={'studio-panel-'+key} aria-selected={editorTab===key} tabIndex={editorTab===key?0:-1} onClick={()=>setEditorTab(key)} onKeyDown={event=>{const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:-1;if(next>=0){event.preventDefault();setEditorTab(tabs[next][0]);document.getElementById('studio-tab-'+tabs[next][0])?.focus();}}} className={'min-h-11 rounded-t border border-b-0 px-4 py-2.5 text-[13px] font-semibold transition '+(editorTab===key?'studio-tab-active border-[#17232c] bg-[#17232c] text-[#faf6ee]':'studio-tab-inactive border-[#d5c7ae] bg-[#fffdf8] text-[#606364] hover:bg-[#f0e8da]')}><StudioIcon name={key==='edit'?'pen':key==='website'?'monitor':'mail'} className="mr-2"/>{label}</button>)}
     </div>
     <section id="studio-panel-edit" role="tabpanel" aria-labelledby="studio-tab-edit" hidden={editorTab!=='edit'} className="pt-6">
      <div className="studio-manuscript-fields">
       <div className="min-w-0 space-y-4">
        <label className="block text-[13px] font-semibold">Title<input className={field} maxLength={160} value={draft.title} disabled={!editable||busy} onChange={e=>setDraft(v=>({...v,title:e.target.value,slug:(!v.slug||v.slug===slugFromTitle(v.title))?slugFromTitle(e.target.value):v.slug}))}/></label>
        <label className="block text-[13px] font-semibold">Narrator<select className={field} value={draft.narrator} disabled={!editable||busy} onChange={e=>edit('narrator',e.target.value as 'Behzad'|'Steven')}><option value="Behzad">Behzad</option><option value="Steven">Steven</option></select></label>
        <label className="block text-[13px] font-semibold">Exact Note text<textarea className={field+' studio-editor-textarea min-h-[450px] resize-y font-serif text-[19px] font-normal leading-[1.75]'} rows={15} maxLength={15000} spellCheck={false} autoCorrect="off" autoCapitalize="off" value={draft.body} disabled={!editable||busy} onChange={e=>edit('body',e.target.value)}/></label>
        <p className="text-xs text-[#86796a]">{draft.body.length.toLocaleString()} characters · {countWords(draft.body)} words · {dirty?'Unsaved changes':'Saved draft'}</p>
        <div className="notes-studio-preview-strip" aria-label="Live excerpt preview"><div className="notes-studio-preview-strip-header"><span className="inline-flex items-center gap-2"><StudioIcon name="monitor"/>Live excerpt · unsaved changes included</span><button type="button" onClick={()=>setEditorTab('website')} className="font-semibold underline-offset-2 hover:underline">Full website preview →</button></div><div className="notes-studio-preview-strip-body"><p className="notes-studio-preview-strip-title">{draft.title.trim()||'Untitled Note'}</p><p className="mt-1 text-xs italic text-[#746c5c]">A note by {draft.narrator==='Steven'?'Steven Jones':'Behzad Gharehjanloo'}</p><p className="notes-studio-preview-strip-excerpt mt-3">{draft.body.trim()?draft.body.trim().slice(0,220)+(draft.body.trim().length>220?'…':''):'Your opening lines will appear here as you write.'}</p></div></div>
       </div>
       <aside className="min-w-0 space-y-3">
        <section className="studio-photograph-panel rounded-xl border border-[#e0d3c0] bg-[#fffdfa] p-3 shadow-[0_3px_16px_rgba(21,37,50,0.025)]">
         <h4 className="mb-3 flex items-center gap-2 font-serif text-xl text-[#172d42]"><StudioIcon name="image" className="text-[#967743]"/>Photograph</h4>
         <div className="flex min-h-[165px] items-center justify-center overflow-hidden rounded-lg bg-[#f2ede5]">
          {displayImage?<img className="block max-h-[270px] w-full object-contain" src={displayImage} alt={draft.imageAlt||'Selected photograph'}/>:<div className="flex flex-col items-center gap-2 py-12 text-xs text-[#8b8071]"><StudioIcon name="camera" className="h-8 w-8"/>No photograph</div>}
         </div>
         <label className="mt-3 block text-[12px] font-semibold text-[#172d42]"><span className="flex items-center gap-2"><StudioIcon name="upload"/>Choose photograph</span>
          <input type="file" accept="image/jpeg,image/png" className={field+' min-w-0 cursor-pointer px-2 py-2 text-xs file:mr-2 file:rounded file:border file:border-[#d1c1aa] file:bg-[#fbf6ef] file:px-2 file:py-1 file:text-xs'} disabled={!editable||busy||photoReading} onChange={e=>{
           const file=e.currentTarget.files?.[0];e.currentTarget.value='';
           if(file)void selectPhotograph(file);
          }}/>
         </label>
         {photoReading&&<p className="mt-2 text-xs text-[#305267]" role="status">Checking photograph…</p>}
         {photoProblem&&<p className="mt-2 rounded-md border border-[#c7ae8b] bg-[#fff8e8] px-3 py-2 text-xs leading-5 text-[#775125]" role="status">{photoProblem}</p>}
         {pendingPhoto&&<div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#695c4c]">
          <span className="min-w-0 break-all"><StudioIcon name="check" className="mr-1 text-[#4b755b]"/>{pendingPhoto.name} · Not saved</span>
          <button className="underline underline-offset-2" type="button" disabled={busy} onClick={()=>{photoValidationController.current?.abort();setPendingPhoto(null);setPendingPhotoUrl(undefined);setPendingEmailData(undefined);setPhotoProblem('');}}>Remove</button>
         </div>}
        </section>
        {displayImage&&<PrivatePhotographFraming image={displayImage} value={draft.framing} onChange={framing=>edit('framing',framing)} disabled={!editable||busy}/>}
        <details className="group rounded-xl border border-[#e0d3c0] bg-[#fffdf9] p-3">
         <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 font-serif text-lg [&::-webkit-details-marker]:hidden"><StudioIcon name="type"/><span>Alt text</span>{draft.imageAlt&&<StudioIcon name="check" className="ml-1 text-[#4b755b]"/>}<StudioIcon name="chevron" className="ml-auto transition-transform group-open:rotate-180"/></summary>
         <label className="mt-2 block text-xs font-semibold">Photograph description<textarea className={field+' text-sm'} rows={3} maxLength={250} disabled={!editable||busy} value={draft.imageAlt} onChange={e=>edit('imageAlt',e.target.value)}/></label>
        </details>
        <details className="group rounded-xl border border-[#e0d3c0] bg-[#fffdf9] p-3">
         <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 font-serif text-lg [&::-webkit-details-marker]:hidden"><StudioIcon name="settings"/><span>Advanced / SEO</span><StudioIcon name="chevron" className="ml-auto transition-transform group-open:rotate-180"/></summary>
         <div className="mt-3 space-y-3">
          <label className="block text-xs font-semibold">Page URL slug<input className={field+' text-sm'} value={draft.slug} disabled={!editable||busy} onChange={e=>edit('slug',e.target.value)} placeholder="my-note-title"/></label>
          <label className="block text-xs font-semibold">Caption (optional)<input className={field+' text-sm'} value={draft.imageCaption} maxLength={1000} disabled={!editable||busy} onChange={e=>edit('imageCaption',e.target.value)}/></label>
          <label className="block text-xs font-semibold">Archive excerpt<textarea className={field+' text-sm'} rows={3} maxLength={1000} value={draft.excerpt} disabled={!editable||busy} onChange={e=>edit('excerpt',e.target.value)}/></label>
          <label className="block text-xs font-semibold">Search description<textarea className={field+' text-sm'} rows={3} maxLength={500} value={draft.seoDescription} disabled={!editable||busy} onChange={e=>edit('seoDescription',e.target.value)}/></label>
         </div>
        </details>
       </aside>
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[#ded1ba] pt-5">
       <button type="button" className={primary} disabled={!editable||busy||saveState==='saving'} onClick={()=>void saveDraft()}><StudioIcon name="save" className="mr-2"/>{busy?'Saving…':'Save Draft'}</button>
       {selection&&savedTime(selected?.updated_at)&&<p className="min-w-0 flex-1 text-xs leading-5 text-[#675a48]" aria-live="polite"><time className="font-semibold text-[#203347]" dateTime={selected?.updated_at}>{savedTime(selected?.updated_at)}</time><span className="block text-[#776f63]">Private revision · Nothing published or sent{dirty?' · Unsaved changes remain':''}</span></p>}
      </div>
     </section>
     <section id="studio-panel-website" role="tabpanel" aria-labelledby="studio-tab-website" hidden={editorTab!=='website'} className="pt-6">
      <p className="mb-4 text-xs leading-5 text-[#606364]">Current editor text, including unsaved changes. Private preview only.</p>
      <StudioReadingPreview draft={draft} image={displayImage}/>
     </section>
     <section id="studio-panel-email" role="tabpanel" aria-labelledby="studio-tab-email" hidden={editorTab!=='email'} className="pt-6">
      <p className="mb-4 text-xs leading-5 text-[#606364]">Current editor text, including unsaved changes. No email is sent from this preview.</p>
      <StudioEmailPreview draft={draft} image={pendingEmailData??emailImage}/>
     </section>
    </section>
    <aside className="studio-live-previews">
     <div className="studio-preview-device" role="group" aria-label="Preview size">{(['desktop','mobile'] as const).map(size=><button type="button" key={size} aria-pressed={device===size} onClick={()=>setDevice(size)}>{size==='desktop'?'Desktop':'Mobile'}</button>)}</div>
     <section className={panel+' studio-mini-preview'}><header><h3><StudioIcon name="monitor"/> Website Preview</h3><button type="button" onClick={()=>{setPreviewMode('website');setPreviewOpen(true);}}>Expand ↗</button></header><div className="studio-preview-window" data-device={device}><StudioReadingPreview draft={draft} image={displayImage}/></div></section>
     <section className={panel+' studio-mini-preview'}><header><h3><StudioIcon name="mail"/> Email Preview</h3><button type="button" onClick={()=>{setPreviewMode('email');setPreviewOpen(true);}}>Expand ↗</button></header><div className="studio-preview-window" data-device={device}><StudioEmailPreview draft={draft} image={pendingEmailData??emailImage}/></div></section>
    </aside>
    <section className={panel+' studio-publication-panel p-4'}>
     <h3 className="font-serif text-xl"><StudioIcon name="pen"/> Publication Workflow</h3>
     <div className="studio-workflow-actions"><button className={primary} disabled={!editable||busy||saveState==='saving'} onClick={()=>void saveDraft()}><StudioIcon name="save"/> Save Draft</button>
     <label className="block text-sm">Editorial Review<select className={field} value={selected?.editorial_stage??'draft'} disabled={!selection||!editable||dirty||busy||saveState==='saving'} onChange={e=>void run(async()=>{const result=await action({action:'editorial',id:selection,revision,stage:e.target.value});incorporate(result.note);setMessage('Editorial status updated. Nothing published or sent.');})}>{Object.entries(editorialLabels).map(([value,label])=><option key={value} value={value}>{label==='Ready'?'Ready to Publish':label}</option>)}</select></label>
     <button className={primary} disabled={!selection||!editable||dirty||busy||saveState==='saving'||!deliveryEnabled||selected?.editorial_stage!=='ready'} onClick={()=>void run(async()=>{if(!window.confirm('Publish this saved Note now and queue delivery to all active subscribers?'))return;const result=await action({action:'publishNow',id:selection,revision,confirm:true});incorporate(result.note);setMessage('Note published. Delivery is queued for the existing worker.');})}>Publish Now</button>
     {!deliveryEnabled&&<p className="text-xs text-[#6b6658]">Public delivery is off. Publishing and scheduling remain locked.</p>}
     {state!=='published'&&<button className={secondary} disabled>Pause Delivery</button>}</div>
     {selection&&editable&&<details className="mt-7 border-t border-[#e5daca] pt-5"><summary className="cursor-pointer font-serif text-xl">Send a test email</summary>
       <p className="mt-3 text-xs text-[#786e61]">One manually entered recipient. Test delivery requires reviewing the exact address and a second confirmation.</p>
       <label className="mt-4 block text-xs font-semibold">Test recipient<input type="email" className={field} value={testEmail} onChange={e=>{setTestEmail(e.target.value);setTest(null);}} disabled={busy} placeholder="your-test-email@example.com"/></label>
       {!test?<button className={secondary+' mt-3'} disabled={!testEmail||busy||dirty} onClick={()=>run(async()=>{const x=await action({action:'testPrepare',id:selection,recipient:testEmail});setTest(x.test);setMessage('Check the recipient and subject before sending.');})}>Review test</button>:
       <div className="mt-4 rounded-lg border border-[#dac9b2] bg-[#faf4e9] p-4 text-sm"><p>To: <strong>{test.recipient}</strong></p><p className="mt-1">Subject: {test.subject}</p><button className={primary+' mt-4'} disabled={busy} onClick={()=>run(async()=>{const x=await action({action:'testConfirm',testId:test.id,recipient:test.recipient,confirm:true});setMessage('Test attempt: '+x.test.state+'. Check the recipient inbox. Do not retry uncertain attempts.');setTest(null);})}>Confirm one TEST email</button></div>}
      </details>}
     {selection&&editable&&<details className="mt-5 border-t border-[#e5daca] pt-5"><summary className="cursor-pointer font-serif text-xl">Schedule publication</summary>
       <p className="mt-3 text-xs text-[#786e61]">Scheduling locks the saved revision. Current Cron checks once daily at 03:00 UTC, not at the exact minute. Public delivery is {deliveryEnabled?'enabled':'disabled'}.</p>
       <label className="mt-3 block text-sm">New York date and time<input type="datetime-local" className={field} value={scheduleDate} onChange={e=>setScheduleDate(e.target.value)}/></label>
       <button className={secondary+' mt-3'} disabled={busy||dirty||!scheduleDate||!deliveryEnabled} onClick={()=>run(async()=>{if(!window.confirm('Lock the Note and schedule publication for all active subscribers?'))return;const x=await action({action:'schedule',id:selection,revision,scheduledAt:newYorkSchedule(scheduleDate),confirm:true});incorporate(x.note);setMessage('Note scheduled.');})}>Confirm schedule</button>
       {!deliveryEnabled&&<p className="mt-2 text-xs text-[#9a6e35]">Scheduling is temporarily locked while public delivery is disabled. Drafts, previews and individual tests are available.</p>}
      </details>}
     {selection&&state==='scheduled'&&<div className="mt-6 border-t border-[#e5daca] pt-5"><p className="text-sm">Scheduled for {displayDate(selected?.scheduled_at)}</p><button className={secondary+' mt-3'} disabled={busy} onClick={()=>run(async()=>{const x=await action({action:'cancel',id:selection});incorporate(x.note);setMessage('Schedule cancelled.');})}>Cancel schedule</button></div>}
     {selection&&state==='published'&&<div className="mt-6 border-t border-[#e5daca] pt-5"><button className={secondary} disabled={busy} onClick={()=>run(async()=>{const x=await action({action:'pause',id:selection,paused:!paused});incorporate(x.note);setMessage(x.note.paused?'Remaining delivery paused.':'Remaining delivery resumed.');})}>{paused?'Resume remaining delivery':'Pause remaining delivery'}</button></div>}
     {selection&&<section className="mt-7 border-t border-[#e5daca] pt-5">
       <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h4 className="font-serif text-xl">Revision history</h4><p className="mt-1 text-xs text-[#766c60]">Read-only snapshots of successfully saved drafts. Older saves from before history was enabled cannot be reconstructed.</p></div>
        <button type="button" className={secondary} disabled={busy} onClick={()=>{if(historyOpen){setHistoryOpen(false);}else{void showHistory();}}}>{historyOpen?'Close history':'View All Revisions'}</button>
       </div>
       {historyOpen&&<div className="mt-4 grid gap-4 rounded-lg border border-[#ddd1be] bg-[#faf7f1] p-4 md:grid-cols-[minmax(165px,.65fr)_minmax(0,1.35fr)]">
        <div className="max-h-[340px] space-y-2 overflow-y-auto">
         {history===null?<p className="text-sm">Loading saved revisions…</p>:history.length===0?<p className="text-sm">No revision snapshots yet.</p>:history.slice(0,allHistory?history.length:5).map(item=><button type="button" key={item.revision} onClick={()=>setHistorySelected(item.revision)} aria-pressed={historySelected===item.revision} className={'block w-full rounded border p-3 text-left text-xs '+(historySelected===item.revision?'border-[#967849] bg-[#eee2cd]':'border-[#ded1bf] bg-[#fffdf9] hover:bg-[#f1e9da]')}>
          <strong className="block text-sm">Revision {item.revision}</strong><span className="mt-1 block">{savedTime(item.saved_at)??'Saved date unavailable'}</span>
         </button>)}
        </div>
        <div className="min-w-0 border-t border-[#ddd1be] pt-4 md:border-l md:border-t-0 md:pl-4 md:pt-0">
         {history?.find(item=>item.revision===historySelected)?((item)=> <article className="max-h-[400px] overflow-y-auto">
          <p className="text-xs text-[#766c60]">Read-only historical revision · Narrator: {item.narrator}</p>
          <h5 className="mt-2 font-serif text-2xl">{item.title}</h5>
          {item.photo_id&&<img className="mt-3 max-h-[220px] max-w-full object-contain" src={'/api/admin/notes-studio/photo?noteId='+encodeURIComponent(item.note_id)+'&assetId='+encodeURIComponent(item.photo_id)} alt={item.image_alt}/>}
          <div className="mt-4 whitespace-pre-wrap border-t border-[#ddd1be] pt-4 font-serif text-lg leading-[1.7]">{item.body}</div>
          <p className="mt-5 text-xs text-[#766c60]">Restoration creates a new revision and preserves this snapshot.</p><button className={secondary+' mt-3'} disabled={!editable||dirty||busy||saveState==='saving'} onClick={()=>setConfirmation({title:'Restore revision '+item.revision+' as a new draft revision, including its photograph?',execute:async()=>{const result=await action({action:'restore',id:selection,revision,sourceRevision:item.revision,confirm:true});incorporate(result.note);setHistoryOpen(false);setMessage('Revision restored as a new private draft.');}})}>Restore Revision {item.revision}</button>
         </article>)(history.find(item=>item.revision===historySelected)!):<p className="text-sm text-[#766c60]">Choose a saved revision to review its original text.</p>}
        </div>
       </div>}
     </section>}
     <StudioPublicationCalendar notes={notes} month={month} onMonth={setMonth} onChoose={choose} onExpand={()=>openView('calendar')}/>
     {saveState==='failed'&&selection&&<button type="button" className={secondary+' mt-3'} disabled={busy} onClick={()=>setConfirmation({title:'Discard your unsaved editor changes and reload the latest saved Note? Copy any text you need first.',execute:async()=>{const result=await action({action:'read',id:selection});incorporate(result.note);setPendingPhoto(null);setPendingPhotoUrl(undefined);setPendingEmailData(undefined);setSaveBlocked(false);setSaveState('idle');setMessage('Latest saved draft loaded.');}})}>Reload saved draft</button>}
     <p role="status" aria-live="polite" className="mt-6 text-sm text-[#8b6535]">{message}</p>
    </section>
   </div>}
   {view==='calendar'&&<section className={panel+' p-5 md:p-8'}>
     <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#967743]">PUBLICATION PLAN</p><h3 className="mt-1 font-serif text-3xl">Publication Calendar</h3></div><div className="flex items-center gap-2"><button className={secondary} aria-label="Previous month" onClick={()=>setMonth(v=>new Date(v.getFullYear(),v.getMonth()-1,1))}>‹</button><span className="min-w-[120px] text-center text-sm font-medium">{month.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</span><button className={secondary} aria-label="Next month" onClick={()=>setMonth(v=>new Date(v.getFullYear(),v.getMonth()+1,1))}>›</button></div></div>
     <p className="mt-3 text-sm text-[#84766a]">Scheduled Notes show planned New York dates; published Notes show actual publication dates. The daily Cron does not promise exact-minute delivery.</p>
     <div className="mt-6 grid grid-cols-7 border-l border-t border-[#ded3c3] text-center text-[10px] font-semibold uppercase tracking-[0.1em] text-[#857a6b]">{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><div key={d} className="border-b border-r border-[#ded3c3] bg-[#f4eee5] py-3">{d}</div>)}
       {squares.map((day,i)=>{const active=day>0&&day<=daysInMonth;const dayString=active?month.getFullYear()+'-'+String(month.getMonth()+1).padStart(2,'0')+'-'+String(day).padStart(2,'0'):'';const items=active?notes.filter(n=>{const date=n.state==='published'?n.published_at:n.scheduled_at;return date&&dateKey(date)===dayString;}):[];return <div key={i} className={'min-h-[85px] border-b border-r border-[#ded3c3] p-1.5 text-left md:min-h-[108px] md:p-2 '+(active?'bg-[#fffdf9]':'bg-[#f7f2eb]')}><span className="text-xs font-normal">{active?day:''}</span>{items.map(n=><button key={n.id} onClick={()=>choose(n)} className="mt-1 block w-full truncate rounded bg-[#e9ddcb] px-1.5 py-1 text-left text-[10px] normal-case tracking-normal text-[#203347]" title={(n.state==='published'?'Published: ':'Planned: ')+n.title}>{n.state==='published'?'Published: ':'Planned: '}{n.title}</button>)}</div>;})}
     </div>
     <div className="mt-7"><h4 className="font-serif text-xl">Upcoming Notes</h4>{scheduled.length?<ul className="mt-3 divide-y divide-[#e7ddce]">{scheduled.map(n=><li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="font-serif">{n.title}</span><span className="text-sm text-[#766c60]">{displayDate(n.scheduled_at)}</span><button className={secondary} onClick={()=>choose(n)}>Review</button></li>)}</ul>:<p className="mt-3 rounded-lg border border-dashed border-[#ded3c3] p-6 text-sm text-[#807569]">No Notes have been scheduled yet.</p>}</div>
    </section>}
   {view==='delivery'&&<section className={panel+' p-5 md:p-8'}>
     <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#967743]">PUBLICATION OPERATIONS</p><h3 className="mt-1 font-serif text-3xl">Delivery &amp; Status</h3>
     <p className="mt-3 max-w-2xl text-sm text-[#81766a]">Public delivery is independently controlled. This area shows your Notes' publication states; it does not claim subscriber delivery totals without a verified delivery report.</p>
     <div className="mt-6 grid gap-3 sm:grid-cols-3">{[['Drafts',counts.drafts],['Scheduled',counts.scheduled],['Published',counts.published]].map(([label,count])=><div key={label} className="rounded-lg border border-[#e1d5c3] bg-[#f8f3eb] p-5"><p className="text-xs text-[#84786a]">{label}</p><p className="mt-2 font-serif text-4xl">{count}</p></div>)}</div>
     <div className="mt-6 rounded-lg border border-[#dbc9a8] bg-[#faf3e7] p-5"><strong className="block text-sm">{deliveryEnabled?'Public delivery is enabled':'Public delivery is paused at the system level'}</strong><p className="mt-2 text-sm text-[#756b5d]">This lock protects subscribers while scheduling precision and batch capacity are being reviewed. Welcome and confirmation emails are separate and unaffected.</p></div>
     <h4 className="mt-8 font-serif text-xl">Published Notes</h4>
     {notes.filter(n=>n.state==='published').length?<ul className="mt-3 divide-y divide-[#e7ddce]">{notes.filter(n=>n.state==='published').map(n=><li className="flex flex-wrap justify-between gap-3 py-3" key={n.id}><span>{n.title}</span><Pill note={n}/></li>)}</ul>:<p className="mt-3 text-sm text-[#8a7a6c]">No Notes have been published.</p>}
     <p className="mt-6 text-xs text-[#8a7a6c]">Individual recipient status reporting is not yet available in this interface. No automatic resend is performed for uncertain Gmail results.</p>
    </section>}
   </div>
  </div>
 <dialog ref={confirmDialog} className="studio-confirm-dialog" aria-labelledby="studio-confirm-title" onCancel={e=>{e.preventDefault();setConfirmation(null);}}><h3 id="studio-confirm-title" className="font-serif text-xl">{confirmation?.title}</h3><p className="my-4 text-sm">Historical revisions remain unchanged. Nothing is published or sent.</p><div className="flex justify-end gap-3"><button type="button" className={secondary} onClick={()=>setConfirmation(null)}>Cancel</button><button type="button" className={primary} onClick={()=>{const execute=confirmation?.execute;setConfirmation(null);if(execute)void run(execute);}}>Confirm</button></div></dialog>
 <dialog ref={previewDialog} className="studio-expanded-preview" aria-label="Expanded private preview" onCancel={e=>{e.preventDefault();setPreviewOpen(false);}}><button type="button" className={secondary} onClick={()=>setPreviewOpen(false)}>Close preview</button><p className="my-3 text-xs">Private live preview · Unsaved changes included</p><div data-device={device}>{previewOpen&&(previewMode==='website'?<StudioReadingPreview draft={draft} image={displayImage}/>:<StudioEmailPreview draft={draft} image={pendingEmailData??emailImage}/>)}</div></dialog>
 </div>;
}
