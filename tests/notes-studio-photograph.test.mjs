import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadProject} from './helpers/load-project.mjs';
const env={NOTES_STUDIO_ENABLED:'1',VERCEL_ENV:'production',NODE_ENV:'production'};
const id='11111111-1111-4111-8111-111111111111';
test('removal detaches the current photo with optimistic revision protection and a new snapshot',async()=>{
 let sql,params;const api=loadProject('lib/notes-photo-store.ts',{'./database':{query:async(s,p)=>{sql=s;params=p;return [{id,revision:4,photo_id:null}];}}},{process:{env}});
 assert.equal((await api.removeStudioPhotograph(id,3)).photo_id,null);
 assert.deepEqual(Array.from(params),[id,3]);
 for(const token of ['photo_id=NULL','photo_framing=NULL',"editorial_stage='draft'",'revision=$2',"state='draft'",'INSERT INTO studio_note_revisions'])assert.ok(sql.includes(token));
 assert.doesNotMatch(sql,/DELETE|UPDATE studio_note_images|UPDATE studio_note_revisions|studio_deliveries/);
});
test('stale removal and invalid identifiers cannot detach a photo',async()=>{
 let calls=0;const api=loadProject('lib/notes-photo-store.ts',{'./database':{query:async()=>{calls++;return [];}}},{process:{env}});
 await assert.rejects(api.removeStudioPhotograph('bad',3),/Invalid/);assert.equal(calls,0);
 await assert.rejects(api.removeStudioPhotograph(id,3),/draft changed/);assert.equal(calls,1);
});
test('removal requires explicit confirmation after authentication and origin checks',async()=>{
 let calls=0;const route=loadProject('app/api/admin/notes-studio/route.ts',{'@/lib/auth':{isAdminAuthenticatedReadOnly:async()=>true},'@/lib/notes-studio':{studioEnabled:()=>true},'@/lib/notes-photo-store':{removeStudioPhotograph:async()=>{calls++;return {id};}}});
 const req=confirm=>new Request('https://www.behzadgh.com/api/admin/notes-studio',{method:'POST',headers:{host:'www.behzadgh.com',origin:'https://www.behzadgh.com','content-type':'application/json'},body:JSON.stringify({action:'removePhoto',id,revision:3,confirm})});
 assert.equal((await route.POST(req(false))).status,400);assert.equal(calls,0);
 assert.equal((await route.POST(req(true))).status,200);assert.equal(calls,1);
});
test('new ratios validate and crop consistently across all existing presentations',()=>{
 const f=loadProject('lib/notes-framing.ts');for(const [ratio,expected] of [['wide',16/9],['standard',4/3]]){
 const value=f.validateFraming({version:1,default:{ratio,zoom:1.4,x:.2,y:.8}});
 for(const context of ['reading','email','archive']){const crop=f.cropRectangle(1600,1200,f.frameFor(value,context));assert.ok(Math.abs(crop.width/crop.height-expected)<.005);assert.ok(crop.left>=0&&crop.top>=0&&crop.left+crop.width<=1600&&crop.top+crop.height<=1200);}}
});
test('caption is escaped inside the existing email photograph template',()=>{
 const render=loadProject('lib/notes-email.ts').renderStudioEmail;
 const html=render({title:'Test',rawText:'Exact text.',imageAlt:'Alt',imageCaption:'<script>caption</script>'},'data:image/png;base64,AAAA').html;
 assert.ok(html.includes('&lt;script&gt;caption&lt;/script&gt;'));assert.ok(!html.includes('<script>'));
});
