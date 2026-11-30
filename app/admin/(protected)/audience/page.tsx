import {requireAdmin} from '@/lib/auth';
import {loadGlobalAudienceReport} from '@/lib/global-audience-report';
import {GlobalAudienceReport} from '@/components/admin/GlobalAudienceReport';
import {GlobalAudienceState} from '@/components/admin/GlobalAudienceState';
import {redirect} from 'next/navigation';
import './audience.css';
export const dynamic='force-dynamic';export const revalidate=0;
export const metadata={title:'Global Audience · Admin',robots:{index:false,follow:false}};
export default async function AudiencePage(){await requireAdmin();const report=await loadGlobalAudienceReport();if(report.status==='unauthorized')redirect('/admin/login');return <section className="audience-admin"><header><p className="audience-kicker">AROUND THE WORLD</p><h1>Global Audience</h1><p>Where your readers are, in the US and around the world.</p></header>{report.status==='available'?<GlobalAudienceReport report={report}/>:<GlobalAudienceState status={report.status}/>}<footer>Location is an approximate original signup estimate, not verified residence. Unknown locations remain separate. Small groups are withheld under the existing privacy policy; repeated reports do not guarantee anonymity.</footer></section>;}
