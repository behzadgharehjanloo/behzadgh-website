"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
const destinations=[["/admin","Overview","◫"],["/admin/notes-studio","Notes Studio","✎"],["/admin/subscribers","Subscribers","◎"],["/admin/activity","Activity","◷"]] as const;
export function AdminSectionNav(){const path=usePathname();return <nav aria-label="Administration" className="flex flex-wrap gap-2 border-b border-line py-3">{destinations.map(([href,label,icon])=><Link key={href} href={href} aria-current={path===href?'page':undefined} className={"rounded-lg px-3 py-2 text-xs focus-visible:outline focus-visible:outline-2 "+(path===href?'bg-[#f2e8d8] text-[#0b1d33]':'text-muted hover:bg-[#fbf8f2]')}><span aria-hidden="true" className="mr-2">{icon}</span>{label}</Link>)}</nav>}