'use client';
import {useMemo,useRef,useState} from 'react';
import type {AudienceReport} from '@/lib/global-audience-report';
import {createAudienceDemo} from '@/lib/global-audience-demo';
import {GlobalAudienceReport} from './GlobalAudienceReport';
import {GlobalAudienceState} from './GlobalAudienceState';
export function GlobalAudienceMode({realReport}:{realReport:Exclude<AudienceReport,{status:'unauthorized'}>}){
 const [demo,setDemo]=useState(false),[height,setHeight]=useState(0);
 const container=useRef<HTMLDivElement>(null);
 const fictional=useMemo(()=>createAudienceDemo(),[]);
 const report=demo?fictional:realReport;
 function switchMode(){setHeight(h=>Math.max(h,container.current?.getBoundingClientRect().height??0));setDemo(value=>!value);}
 return <div ref={container} style={{minHeight:height}} data-audience-mode={demo?'demo':'real'}>
 <div className={'audience-mode-banner '+(demo?'is-demo':'')} role="status"><div><strong>{demo?'Demo Mode — Fictional Data':'Real Data'}</strong><p>{demo?'8 fictional active subscribers across the United States, Italy and Iran. No real subscriber locations are used or changed.':'Live reporting follows the existing geographic privacy and withholding rules.'}</p></div><button type="button" onClick={switchMode}>{demo?'Switch Back to Real Data':'Enter Demo Mode'}</button></div>
 {report.status==='available'?<GlobalAudienceReport key={demo?'demo':'real'} report={report} demo={demo}/>:report.status==='unauthorized'?null:<GlobalAudienceState status={report.status}/>}
 </div>;
}
