export const audiencePalette=['#EAE5DC','#DCD0BF','#CBB99F','#B7A082','#917C60'];
import englishNames from './audience-country-names.json';
// Stable English labels avoid server/browser ICU-version hydration differences.
export const countryName=(code:string)=>(englishNames as Record<string,string>)[code]??'Unknown country';
const aliases:Record<string,string>={'United States of America':'US','The Bahamas':'BS','The Gambia':'GM','Ivory Coast':'CI','Republic of the Congo':'CG','Democratic Republic of the Congo':'CD',"People's Republic of China":'CN','East Timor':'TL','French Southern and Antarctic Lands':'TF','Falkland Islands':'FK','Turkey':'TR','Czech Republic':'CZ','Palestine':'PS'};
const lookup=new Map<string,string>(Object.entries(englishNames).map(([code,label])=>[label,code]));
export function mapCountryCode(label:string){return aliases[label]??lookup.get(label)??null;}
export function audienceColor(count:number|undefined,maximum:number){if(count===undefined||count===0)return audiencePalette[0];const ratio=count/Math.max(1,maximum);return audiencePalette[ratio<=.25?1:ratio<=.5?2:ratio<=.75?3:4];}
export const audienceShare=(value:number,total:number)=>total>0?(value/total*100).toFixed(1)+'%':'—';
