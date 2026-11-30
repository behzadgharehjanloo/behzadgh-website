import {AdminAudienceGrowth} from '@/components/admin/AdminAudienceGrowth';
import {fixture} from '@/tests/fixtures/growth-scroll-data';
export default function TestPage(){return <><div style={{height:1000}}>Local browser regression fixture — synthetic test records only</div><AdminAudienceGrowth initialData={fixture()} endpoint="/scroll-regression/data"/><div style={{height:1400}}>Below chart</div></>;}
