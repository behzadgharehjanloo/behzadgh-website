import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadProject} from './helpers/load-project.mjs';
const env={NOTES_STUDIO_ENABLED:'1',VERCEL_ENV:'production',NODE_ENV:'production',NOTES_STUDIO_DELIVERY_ENABLED:'0'};
const id='11111111-1111-4111-8111-111111111111';
const draft={slug:'saved-note',title:'Saved Note',body:'  Exact manuscript.\n\nNever rewritten.  ',imageAlt:'',narrator:'Behzad',excerpt:'',imageCaption:'',seoDescription:'',framing:null};
const note={id,...draft,image_alt:'',image_caption:'',seo_description:'',photo_framing:null,photo_id:null,revision:3,state:'draft',editorial_stage:'draft'};
function backend(query,extra={}){return loadProject('lib/notes-studio.ts',{'./database':{query},'./notes-email':{renderStudioEmail:()=>({})}},{process:{env:{...env,...extra}}});}
const editorial=loadProject('lib/notes-studio-editorial.ts');
test('New York scheduling is independent of host timezone in winter and summer',()=>{
 assert.equal(editorial.newYorkSchedule('2027-01-15T09:30'),'2027-01-15T14:30:00.000Z');
 assert.equal(editorial.newYorkSchedule('2027-07-15T09:30'),'2027-07-15T13:30:00.000Z');
 assert.equal(editorial.newYorkInput('2027-07-15T13:30:00Z'),'2027-07-15T09:30');
 for(const value of ['2027-03-14T02:30','2027-11-07T01:30','bad','2027-02-30T12:00'])assert.throws(()=>editorial.newYorkSchedule(value));
});
test('autosave accepts valid manuscripts only without modifying whitespace',()=>{
 assert.equal(editorial.validAutosave(draft),true);assert.equal(draft.body,'  Exact manuscript.\n\nNever rewritten.  ');
 for(const change of [{title:''},{slug:'Invalid Slug'},{body:' '},{body:'x'.repeat(15001)},{excerpt:'x'.repeat(1001)}])assert.equal(editorial.validAutosave({...draft,...change}),false);
});
test('unchanged save does not create duplicate revisions',async()=>{
 const calls=[];const api=backend(async(sql,params)=>{calls.push({sql,params});return [note];});
 assert.equal((await api.saveStudioDraft(draft,id,3)).revision,3);assert.equal(calls.length,1);assert.match(calls[0].sql,/^SELECT/);
});
test('stale revisions fail before writes even when text is identical',async()=>{
 const calls=[];const api=backend(async sql=>{calls.push(sql);return [note];});await assert.rejects(api.saveStudioDraft(draft,id,2),/draft changed/);assert.equal(calls.length,1);
});
test('changed save uses optimistic predicate, records immutable snapshot, resets editorial approval',async()=>{
 const calls=[];const api=backend(async(sql,params)=>{calls.push({sql,params});return [calls.length===1?note:{...note,revision:4}];});
 await api.saveStudioDraft({...draft,body:'New exact text.\n '},id,3);assert.equal(calls.length,2);assert.match(calls[1].sql,/state='draft' AND revision=\$6/);assert.match(calls[1].sql,/editorial_stage='draft'/);assert.match(calls[1].sql,/INSERT INTO studio_note_revisions/);assert.equal(calls[1].params[3],'New exact text.\n ');
});
test('concurrent update between read and write is rejected',async()=>{
 let calls=0;const api=backend(async()=>++calls===1?[note]:[]);await assert.rejects(api.saveStudioDraft({...draft,body:'Changed'},id,3),/draft changed/);
});
test('editorial transitions only update draft approval, never publish or enroll',async()=>{
 let sql='';const api=backend(async text=>{sql=text;return [note];});await api.setEditorialStage(id,3,'review');assert.match(sql,/state='draft'/);assert.match(sql,/revision=\$2/);assert.doesNotMatch(sql,/studio_deliveries|published_at|scheduled_at|state='published'/);await assert.rejects(api.setEditorialStage(id,3,'published'),/Invalid/);
});
test('restore creates a new immutable revision with original text, photo and framing',async()=>{
 let sql='';const api=backend(async text=>{sql=text;return [{...note,revision:4}];});assert.equal((await api.restoreStudioRevision(id,3,1)).revision,4);for(const phrase of ['body=r.body','photo_id=r.photo_id','photo_framing=r.photo_framing','revision=n.revision+1','n.revision=$2',"n.state='draft'",'INSERT INTO studio_note_revisions'])assert.ok(sql.includes(phrase));assert.doesNotMatch(sql,/UPDATE studio_note_revisions|DELETE|studio_deliveries/);
});
test('disabled delivery rejects schedule and publish before database access',async()=>{
 const api=backend(async()=>{throw Error('Unexpected database access');});await assert.rejects(api.scheduleStudioNote(id,new Date(Date.now()+86400000).toISOString(),3),/independently disabled/);await assert.rejects(api.publishStudioNoteNow(id,3),/independently disabled/);
});
test('publish now targets one Ready note and preserves active consent enrollment',async()=>{
 let sql='';const api=backend(async text=>{sql=text;return [note];},{NOTES_STUDIO_DELIVERY_ENABLED:'1'});await api.publishStudioNoteNow(id,3);assert.match(sql,/id=\$1 AND revision=\$2/);assert.match(sql,/editorial_stage='ready'/);assert.match(sql,/unsubscribe_nonce IS NOT NULL/);assert.match(sql,/ON CONFLICT/);
});
test('new editorial migration is additive and isolated from records and email workflows',()=>{
 const sql=fs.readFileSync('db/notes-studio-migrations/0007_editorial_stage.sql','utf8');assert.match(sql,/ADD COLUMN IF NOT EXISTS editorial_stage/);assert.doesNotMatch(sql,/DROP|DELETE|UPDATE|subscribers|deliveries/);
});
test('restore and publish API require explicit confirmation after authentication',()=>{
 const route=fs.readFileSync('app/api/admin/notes-studio/route.ts','utf8');assert.ok(route.indexOf('isAdminAuthenticatedReadOnly()')<route.indexOf("body.action==='restore'"));for(const action of ['restore','publishNow'])assert.match(route,new RegExp("body.action==='"+action+"'\\)\\{\\s*if\\(body.confirm!==true\\)"));
});

test('new Note supplies every SQL parameter including photograph framing and preserves exact manuscript',async()=>{
 let captured;const api=backend(async(sql,params)=>{captured={sql,params};return [note];});await api.saveStudioDraft(draft,null,null);assert.equal(captured.params.length,10);assert.equal(captured.params[3],draft.body);assert.equal(captured.params[9],null);assert.match(captured.sql,/\$10::jsonb/);assert.match(captured.sql,/INSERT INTO studio_note_revisions/);
});
