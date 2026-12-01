'use client';
import {useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {AudienceFlag} from './AudienceFlag';
import {countryName} from '@/lib/audience-presentation';
export function AudienceCountryPicker({countries,value,onSelect}:{countries:{code:string}[];value:string;onSelect:(code:string)=>void}){
 const [open,setOpen]=useState(false),[active,setActive]=useState(0);
 const container=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null);
 const id=useId();
 useEffect(()=>{if(!open)return;function outside(event:globalThis.PointerEvent){if(!container.current?.contains(event.target as Node))setOpen(false);}document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[open]);
 useEffect(()=>{const parent=list.current,option=parent?.children[active] as HTMLElement|undefined;if(!parent||!option)return;const top=option.offsetTop,bottom=top+option.offsetHeight;if(top<parent.scrollTop)parent.scrollTop=top;else if(bottom>parent.scrollTop+parent.clientHeight)parent.scrollTop=bottom-parent.clientHeight;},[active,open]);
 function choose(index:number){const country=countries[index];if(country)onSelect(country.code);setOpen(false);}
 function show(){setActive(Math.max(0,countries.findIndex(c=>c.code===value)));setOpen(v=>!v);}
 function keyboard(event:KeyboardEvent<HTMLButtonElement>){if(event.key==='Escape'){event.preventDefault();setOpen(false);return;}if(event.key==='Tab'){setOpen(false);return;}if((event.key==='Enter'||event.key===' ')&&open){event.preventDefault();choose(active);return;}if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();if(!open){setOpen(true);setActive(Math.max(0,countries.findIndex(c=>c.code===value)));}else setActive(index=>event.key==='Home'?0:event.key==='End'?countries.length-1:(index+(event.key==='ArrowDown'?1:-1)+countries.length)%countries.length);return;}if(open&&event.key.length===1&&!event.ctrlKey&&!event.metaKey){const key=event.key.toLowerCase();const index=countries.findIndex((c,i)=>i>active&&countryName(c.code).toLowerCase().startsWith(key));const first=index<0?countries.findIndex(c=>countryName(c.code).toLowerCase().startsWith(key)):index;if(first>=0){event.preventDefault();setActive(first);}}}
 return <div className="audience-country-picker" ref={container}>
 <button id="audience-country" type="button" role="combobox" aria-label="Explore Country" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-activedescendant={open?id+'-'+active:undefined} disabled={!countries.length} onClick={show} onKeyDown={keyboard} className="audience-country-trigger">{value?<span className="audience-country-label"><AudienceFlag code={value}/><span>{countryName(value)}</span></span>:<span>No countries available</span>}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m6 9 6 6 6-6"/></svg></button>
 {open&&<div ref={list} id={id} role="listbox" aria-label="Countries" className="audience-country-options" onMouseDown={event=>event.preventDefault()}>{countries.map((country,index)=><div id={id+'-'+index} role="option" key={country.code} aria-selected={country.code===value} className={active===index?'is-active':''} onPointerMove={event=>{if(event.pointerType==='mouse')setActive(index);}} onClick={()=>choose(index)}><AudienceFlag code={country.code}/><span>{countryName(country.code)}</span></div>)}</div>}
 </div>;
}
