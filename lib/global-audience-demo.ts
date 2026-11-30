import type {AudienceReport} from './global-audience-report';
// Fictional presentation data only. Never imported by geographic reporting or writes.
export function createAudienceDemo():Extract<AudienceReport,{status:'available'}>&{kind:'fictional-demo'} {
 return {kind:'fictional-demo',status:'available',total:8,known:8,unknown:0,
  countries:[{code:'US',count:4,regions:[]},{code:'IT',count:2,regions:[]},{code:'IR',count:2,regions:[]}],
  regionsAvailable:false,monthsAvailable:false,months:[]};
}
