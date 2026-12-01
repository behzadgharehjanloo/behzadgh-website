import {audienceFlagAsset} from '@/lib/audience-flags';
import {countryName} from '@/lib/audience-presentation';
export function AudienceFlag({code}:{code:string}){
 const src=audienceFlagAsset(code);
 return src?<img className="audience-flag" src={src} alt="" aria-hidden="true" width="24" height="16" draggable={false} decoding="async" loading="lazy" title={code==='IR'?'Iran — historical Lion and Sun flag':countryName(code)+' flag'}/>:<span aria-hidden="true" className="audience-flag audience-flag-unavailable"/>;
}
