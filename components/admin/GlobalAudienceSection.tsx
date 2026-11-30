import Link from 'next/link';
import {redirect} from 'next/navigation';
import {loadGlobalAudienceReport} from '@/lib/global-audience-report';
import '@/app/admin/(protected)/audience/audience.css';
export async function GlobalAudienceSection(){const report=await loadGlobalAudienceReport();if(report.status==='unauthorized')redirect('/admin/login');return <section id="global-audience" aria-labelledby="global-audience-heading" className="audience-summary"><h2 id="global-audience-heading">Global Audience</h2><p>{report.status==='available'?report.total.toLocaleString()+' active subscribers · '+report.countries.length+' reportable countries · '+report.unknown+' unknown locations':report.status==='withheld'?'Geographic statistics are privacy-withheld.':report.status==='disabled'?'Geographic reporting is disabled.':'Geographic reporting is unavailable.'}</p><Link href="/admin/audience">View Global Audience →</Link></section>;}
