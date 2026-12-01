import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadProject} from './helpers/load-project.mjs';

const studio=loadProject('lib/notes-studio.ts',{
 './database':{query:async()=>{throw Error('Database must not be accessed in pure tests');}},
 './notes-email':{renderStudioEmail:()=>({subject:'test',text:'test',html:'<p>test</p>'})}
});
test('Studio cannot run from Preview, development, or with missing Production opt-in',()=>{
 for(const env of [{},{NOTES_STUDIO_ENABLED:'1',VERCEL_ENV:'preview',NODE_ENV:'production'},{NOTES_STUDIO_ENABLED:'0',VERCEL_ENV:'production',NODE_ENV:'production'},{NOTES_STUDIO_ENABLED:'1',VERCEL_ENV:'production',NODE_ENV:'development'}]){
  assert.equal(studio.studioEnabled(env),false);
 }
 assert.equal(studio.studioEnabled({NOTES_STUDIO_ENABLED:'1',VERCEL_ENV:'production',NODE_ENV:'production'}),true);
});
test('Note validator requires authentic nonempty content and rejects bad slugs',()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(studio.validateDraft({slug:'my-note',title:' The Window ',body:'A real paragraph.\n\nAnother.',imageAlt:''}))),
 {slug:'my-note',title:'The Window',body:'A real paragraph.\n\nAnother.',imageAlt:'',narrator:'Behzad',excerpt:'',imageCaption:'',seoDescription:'',framing:null});
 for(const draft of [
  {slug:'My-Note',title:'Okay',body:'Original'},
  {slug:'valid',title:'',body:'Original'},
  {slug:'valid',title:'Okay',body:'   '},
  {slug:'valid',title:'Okay',body:'a'.repeat(15001)}
 ])assert.throws(()=>studio.validateDraft(draft));
});
test('New campaign tables are isolated from existing subscriber and welcome flows',()=>{
 const migration=fs.readFileSync('db/notes-studio-migrations/0001_notes_studio.sql','utf8');
 assert.match(migration,/UNIQUE\(note_id,subscriber_id\)/);
 assert.match(migration,/studio_test_sends/);
 assert.doesNotMatch(migration,/ALTER TABLE subscribers|DELETE FROM subscribers|DROP TABLE|UPDATE subscribers/);
 const worker=fs.readFileSync('lib/notes-studio-worker.ts','utf8');
 assert.match(worker,/SKIP LOCKED/);
 assert.match(worker,/needs_review/);
 assert.match(worker,/subscriber_status!=='active'/);
 const cron=fs.readFileSync('app/api/cron/notes-studio/route.ts','utf8');
 assert.match(cron,/CRON_SECRET/);
 assert.match(cron,/!studioEnabled\(\)/);
});

test('original local Editor, Website preview and Email preview are restored as live tabs',()=>{
 const component=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 for(const tab of ['Editor','Website preview','Email preview'])assert.ok(component.includes(tab));
 assert.match(component,/StudioReadingPreview draft=\{draft\}/);
 assert.match(component,/StudioEmailPreview draft=\{draft\}/);
 assert.match(component,/Narrator/);
 assert.match(component,/Advanced \/ SEO/);
 assert.match(component,/disabled=\{editorTab!=='edit'\}|hidden=\{editorTab!=='edit'\}/);
 const migration=fs.readFileSync('db/notes-studio-migrations/0002_original_editor_fields.sql','utf8');
 assert.match(migration,/ADD COLUMN narrator/);
 assert.doesNotMatch(migration,/DELETE FROM|DROP TABLE|UPDATE subscribers/);
});

test('original local editor protects unsaved text and keyboard preview tabs',()=>{
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 assert.match(editor,/beforeunload/);
 assert.match(editor,/Unsaved changes will be lost/);
 assert.match(editor,/ArrowRight/);
 assert.match(editor,/ArrowLeft/);
 assert.match(editor,/event.key==='Home'/);
 assert.match(editor,/event.key==='End'/);
 assert.match(editor,/tabIndex=\{editorTab===key\?0:-1\}/);
});

test('private website preview uses actual Local Window Journey structure without changing raw text',()=>{
 const preview=fs.readFileSync('components/admin/notes/StudioReadingPreview.tsx','utf8');
 const css=fs.readFileSync('components/admin/notes/original-window-journey.css','utf8');
 assert.match(preview,/wj-reading-layout/);
 assert.match(preview,/wj-reading-text/);
 assert.match(preview,/wj-reading-photo/);
 assert.match(preview,/Private draft/);
 assert.doesNotMatch(preview,/Narrated by/);
 assert.match(preview,/draft.body/);
 assert.match(preview,/whiteSpace:'pre-wrap'/);
 assert.doesNotMatch(preview,/fetch\(|action\(|POST|sendMail/);
 assert.match(css,/grid-template-columns:minmax\(0,1.45fr\)/);
 assert.match(css,/studio-window-journey/);
});

test('reader preview does not expose narrator on website or mobile',()=>{
 const preview=fs.readFileSync('components/admin/notes/StudioReadingPreview.tsx','utf8');
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 assert.doesNotMatch(preview,/Narrated by|\{draft\.narrator\}/);
 assert.match(editor,/Narrator<select/);
 assert.match(editor,/StudioReadingPreview draft=\{draft\}/);
});
test('private draft save displays original Local New York date with no invented timestamp',()=>{
 const time=loadProject('lib/notes-studio-save-time.ts');
 assert.equal(time.savedTime('2026-11-18T17:00:00.000Z'),'Saved November 18, 2026 at 12:00 PM EST');
 assert.equal(time.savedTime('2026-07-20T16:30:00.000Z'),'Saved July 20, 2026 at 12:30 PM EDT');
 assert.equal(time.savedTime(undefined),null);
 assert.equal(time.savedTime('garbled'),null);
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 assert.match(editor,/savedTime\(selected\?\.updated_at\)/);
 assert.match(editor,/dateTime=\{selected\?\.updated_at\}/);
});

test('saved date appears immediately beside the private Save button',()=>{
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 const save=editor.indexOf("Save Draft");
 const date=editor.indexOf("savedTime(selected?.updated_at)",save);
 assert.ok(save>=0&&date>save&&date-save<2600);
 assert.match(editor,/items-center gap-x-5 gap-y-3 border-t/);
 assert.match(editor,/min-w-0 flex-1 text-xs/);
 assert.doesNotMatch(editor,/w-full text-xs leading-6 text-\[#766c60\]/);
});

test('history is append-only and saved atomically with each private Note revision',()=>{
 const backend=fs.readFileSync('lib/notes-studio.ts','utf8');
 const migration=fs.readFileSync('db/notes-studio-migrations/0004_private_revision_history.sql','utf8');
 const route=fs.readFileSync('app/api/admin/notes-studio/route.ts','utf8');
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 assert.match(backend,/WITH changed AS \(/);
 assert.match(backend,/WITH created AS \(/);
 assert.match(backend,/INSERT INTO studio_note_revisions/);
 assert.match(backend,/JOIN recorded ON recorded.note_id/);
 assert.match(migration,/PRIMARY KEY\(note_id,revision\)/);
 assert.match(migration,/BEFORE UPDATE OR DELETE ON studio_note_revisions/);
 assert.match(migration,/ON CONFLICT \(note_id,revision\) DO NOTHING/);
 assert.match(route,/body.action==='history'/);
 assert.match(editor,/Revision history/);
 assert.match(editor,/Read-only historical revision/);
 assert.match(editor,/View All Revisions/);
 assert.doesNotMatch(migration,/\b(DROP TABLE|DELETE FROM|UPDATE subscribers|ALTER TABLE subscribers)\b/i);
});

test('private photographs remain authenticated and separate from public delivery',()=>{
 const migration=fs.readFileSync('db/notes-studio-migrations/0005_private_photo_assets.sql','utf8');
 const route=fs.readFileSync('app/api/admin/notes-studio/photo/route.ts','utf8');
 const backend=fs.readFileSync('lib/notes-photo-store.ts','utf8');
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 assert.match(migration,/CREATE TABLE studio_note_images/);
 assert.match(migration,/ON DELETE RESTRICT/);
 assert.match(migration,/DEFERRABLE INITIALLY DEFERRED/);
 assert.doesNotMatch(migration,/ALTER TABLE subscribers|UPDATE subscribers|DELETE FROM subscribers|DROP TABLE/i);
 assert.match(route,/isAdminAuthenticatedReadOnly/);
 assert.match(route,/isSameOriginPost/);
 assert.match(route,/Cache-Control.*private, no-store/);
 assert.match(backend,/WITH locked AS/);
 assert.match(backend,/INSERT INTO studio_note_revisions/);
 assert.match(editor,/PrivatePhotographFraming/);
 assert.match(editor,/Upload \/ Replace Image/);
});

test('original Local photo picker is enabled before first save without requiring alt text',()=>{
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 const photo=fs.readFileSync('components/admin/notes/PrivatePhotographFraming.tsx','utf8');
 const backend=fs.readFileSync('lib/notes-photo-store.ts','utf8');
 assert.match(editor,/const \[pendingPhoto,setPendingPhoto\]/);
 assert.match(editor,/disabled=\{!editable\|\|busy\}/);
 assert.doesNotMatch(editor,/!draft.imageAlt.trim\(\)/);
 assert.match(editor,/setPendingPhoto\(file\)/);
 assert.match(editor,/const result=await action\(\{action:'save',id:selection,revision,draft:snapshot\}\)/);
 assert.match(editor,/form.set\('photograph',prepared.file\)/);
 assert.match(editor,/incorporate\(upload.note\)/);
 assert.match(editor,/pendingPhoto\.name/);
 assert.match(backend,/if\(typeof alt!=='string'\|\|alt.trim\(\).length>250\)/);
 assert.match(photo,/onPointerDown/);
 assert.match(photo,/onPointerMove/);
 assert.match(photo,/setPointerCapture/);
 assert.match(photo,/ArrowLeft/);
 assert.match(photo,/ArrowRight/);
 assert.match(photo,/ArrowUp/);
 assert.match(photo,/ArrowDown/);
 assert.match(photo,/Math.min\(3,frame.zoom\+\.1\)/);
 assert.match(photo,/Math.max\(1,frame.zoom-\.1\)/);
 assert.match(photo,/value=\{frame\[key\]\}/);
 assert.match(photo,/framing-context|Presentation/);
});

test('finalized Local photo selection validates and decodes images up to 10 MB with visible failures',()=>{
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 const local=fs.readFileSync('lib/notes-photo-local-preview.ts','utf8');
 assert.match(local,/MAX_LOCAL_PHOTO_BYTES=10_000_000/);
 assert.match(local,/file\.slice\(0,1_048_576\)/);
 assert.match(local,/width\*height>16_000_000/);
 assert.match(local,/URL\.createObjectURL\(file\)/);
 assert.match(local,/picture\.onerror/);
 assert.match(local,/signal\.aborted/);
 assert.match(local,/prepareLocalPhotoUpload/);
 assert.match(local,/blob\.size<=limit/);
 assert.match(editor,/readLocalPhotographPreview\(file,controller\.signal\)/);
 assert.match(editor,/localEmailPhotographPreview\(url\)/);
 assert.match(editor,/role="status">\{photoProblem\}/);
 assert.match(editor,/prepareLocalPhotoUpload\(pendingPhoto\)/);
 assert.match(editor,/Photo text was saved|Note text was saved/);
 assert.match(editor,/setPendingPhotoUrl\(url\)/);
 assert.doesNotMatch(editor,/if\(file\.size>3\*1024\*1024\|\|/);
});

test('the approved Local photo editor is visible immediately with usable zoom buttons',()=>{
 const framing=fs.readFileSync('components/admin/notes/PrivatePhotographFraming.tsx','utf8');
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 assert.match(framing,/<details open id="studio-image-editor" className=/);
 assert.match(framing,/aria-label="Photograph zoom controls"/);
 assert.match(framing,/aria-label="Zoom in"/);
 assert.match(framing,/aria-label="Zoom out"/);
 assert.match(framing,/Math.min\(3,Math.round\(\(frame.zoom\+0.1\)\*100\)\/100\)/);
 assert.match(framing,/Math.max\(1,Math.round\(\(frame.zoom-0.1\)\*100\)\/100\)/);
 assert.match(framing,/Math.round\(frame.zoom\*100\)/);
 assert.match(framing,/>Reset<\/button>/);
 assert.match(framing,/onPointerMove/);
 assert.match(framing,/onKeyDown/);
 assert.match(editor,/displayImage&&<PrivatePhotographFraming/);
});

test('original 10 MB cloud photos have private short lived tickets and immutable revision binding',()=>{
 const sig=fs.readFileSync('lib/notes-cloud-s3.ts','utf8');
 const cloud=fs.readFileSync('lib/notes-cloud-photo.ts','utf8');
 const migration=fs.readFileSync('db/notes-studio-migrations/0006_private_neon_original_photo_cloud.sql','utf8');
 const api=fs.readFileSync('app/api/admin/notes-studio/photo/cloud/route.ts','utf8');
 const ui=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 assert.match(sig,/NOTES_CLOUD_ENABLED==='1'/);
 assert.match(sig,/EXPECTED_BUCKET='notes-studio-private-originals'/);
 assert.match(sig,/expires>180/);
 assert.match(sig,/UNSIGNED-PAYLOAD/);
 assert.match(api,/isAdminAuthenticatedReadOnly/);
 assert.match(api,/isSameOriginPost/);
 assert.match(api,/action==='begin'/);
 assert.match(api,/action==='finalize'/);
 assert.match(cloud,/file_size/);
 assert.match(cloud,/10_000_000/);
 assert.match(cloud,/sha256/);
 assert.match(cloud,/validateNotePhoto\(bytes,record.mime_type,10_000_000\)/);
 assert.match(cloud,/quarantine/);
 assert.match(cloud,/putImmutableOriginal/);
 assert.match(cloud,/FOR UPDATE OF n,u/);
 assert.match(cloud,/INSERT INTO studio_note_revisions/);
 assert.match(migration,/ALTER COLUMN bytes DROP NOT NULL/);
 assert.match(migration,/bytes IS NOT NULL/);
 assert.match(migration,/bytes IS NULL/);
 assert.doesNotMatch(migration,/DROP TABLE|UPDATE subscribers|DELETE FROM subscribers/);
 assert.match(ui,/crypto.subtle.digest\('SHA-256'/);
 assert.match(ui,/action:'begin'/);
 assert.match(ui,/action:'finalize'/);
 assert.match(ui,/method:'PUT'/);
});

test('compact editorial workspace keeps exact source text, previews and safe upload intact',()=>{
 const page=fs.readFileSync('app/admin/notes-studio/page.tsx','utf8');
 const editor=fs.readFileSync('components/admin/NotesStudioEditor.tsx','utf8');
 const photo=fs.readFileSync('components/admin/notes/PrivatePhotographFraming.tsx','utf8');
 const header=fs.readFileSync('components/Header.tsx','utf8');
 assert.equal((page+editor).split('>Notes Studio<').length-1,1);
 assert.match(header,/Behzad Gharehjanloo/);
 assert.match(header,/Steven Jones/);
 assert.match(editor,/aria-label="Draft views"/);
 assert.match(editor,/Website preview/);
 assert.match(editor,/Email preview/);
 assert.match(editor,/value=\{draft.body\}/);
 assert.match(editor,/spellCheck=\{false\}/);
 assert.match(editor,/autoCorrect="off"/);
 assert.doesNotMatch(editor,/document\.execCommand|contentEditable|dangerouslySetInnerHTML/);
 assert.match(editor,/pendingPhoto&&/);
 assert.match(editor,/photoProblem&&/);
 assert.match(editor,/action:'finalize'/);
 assert.match(editor,/Saved draft|Unsaved changes/);
 assert.match(editor,/Alt Text \(for accessibility\)/);
 assert.match(editor,/Slug \(URL\)/);
 assert.match(editor,/Excerpt/);
 assert.match(editor,/Advanced \/ SEO/);
 assert.match(photo,/studio-image-editor/);
 assert.match(photo,/Crop &amp; Framing/);
 assert.match(photo,/<details open/);
});
