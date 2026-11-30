import {countryFlag} from '@/lib/audience-presentation';
export function AudienceFlag({code}:{code:string}){let content:React.ReactNode;
 if(code==='US')content=<><rect width="30" height="20" fill="#fff"/>{Array.from({length:7},(_,i)=><rect key={i} y={i*40/13} width="30" height={20/13} fill="#a9474f"/>)}<rect width="13" height="11" fill="#344d79"/>{Array.from({length:9},(_,row)=>Array.from({length:row%2?5:6},(_,col)=><circle key={row+"-"+col} cx={(row%2?2.5:1.5)+col*2} cy={1+row} r=".35" fill="#fff"/>))}</>;
 else if(code==='CA')content=<><rect width="30" height="20" fill="#fff"/><path d="M0 0h7v20H0z M23 0h7v20h-7z M15 3l2 4 3-1-1 4 3 1-6 4v3h-2v-3l-6-4 3-1-1-4 3 1z" fill="#b74b50"/></>;
 else if(code==='GB')content=<><rect width="30" height="20" fill="#304a77"/><path d="m0 0 30 20 M30 0 0 20" stroke="#fff" strokeWidth="5"/><path d="m0 0 30 20 M30 0 0 20" stroke="#b54d55" strokeWidth="2"/><path d="M15 0v20 M0 10h30" stroke="#fff" strokeWidth="7"/><path d="M15 0v20 M0 10h30" stroke="#b54d55" strokeWidth="4"/></>;
 else if(code==='DE')content=<><rect width="30" height="7" fill="#303030"/><rect y="7" width="30" height="6" fill="#b34a49"/><rect y="13" width="30" height="7" fill="#d8b954"/></>;
 else if(code==='FR'||code==='IT')content=<><rect width="10" height="20" fill={code==='FR'?'#3d557e':'#4b8069'}/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#b74b50"/></>;
 else return <span aria-hidden="true">{countryFlag(code)}</span>;
 return <svg className="audience-flag" aria-hidden="true" width="24" height="16" viewBox="0 0 30 20">{content}</svg>;
}
