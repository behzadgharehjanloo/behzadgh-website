import codes from './audience-flag-codes.json';
const supported=new Set(codes);
export function audienceFlagAsset(code:string):string|undefined {
 const normalized=code.toUpperCase();
 if(normalized==='IR')return '/flags/iran-lion-and-sun.svg';
 return supported.has(normalized)?'/flags/'+normalized.toLowerCase()+'.svg':undefined;
}
