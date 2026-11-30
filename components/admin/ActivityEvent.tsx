const events:Record<string,{label:string;path:string;color:string}>={
 subscriber_joined:{label:'Subscriber Joined',path:'M12 5v14 M5 12h14',color:'text-[#315537]'},
 activated:{label:'Activated',path:'m5 12 4 4L19 6',color:'text-[#315537]'},
 welcome_sent:{label:'Welcome Sent',path:'M3 5h18v14H3z m0 0 9 8 9-8',color:'text-[#334f73]'},
 unsubscribed:{label:'Unsubscribed',path:'M5 12h14',color:'text-[#92683c]'},
 subscriber_unsubscribed:{label:'Subscriber Unsubscribed',path:'M5 12h14 M12 5l7 7-7 7',color:'text-[#92683c]'},
 welcome_failed:{label:'Welcome Failed',path:'m5 5 14 14 M19 5 5 19',color:'text-[#9c4f43]'},
 suppressed:{label:'Suppressed',path:'M4 4l16 16 M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',color:'text-[#786a60]'}
};
export function activityLabel(type:string){return events[type]?.label??type.replaceAll('_',' ');}
export function ActivityEvent({type}:{type:string}){const event=events[type];return <span className={'inline-flex items-center gap-2 whitespace-nowrap font-medium '+(event?.color??'text-muted')}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={event?.path??'M12 5v14 M5 12h14'}/></svg>{activityLabel(type)}</span>}
