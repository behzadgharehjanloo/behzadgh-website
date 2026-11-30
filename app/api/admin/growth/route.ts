import {isAdminAuthenticatedReadOnly} from '@/lib/auth';
import {query} from '@/lib/database';
import {loadAdminDashboard,parseAdminFilters} from '@/lib/admin-dashboard.mjs';
import {adminGrowthData} from '@/lib/admin-growth';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function GET(request:Request){
 if(!await isAdminAuthenticatedReadOnly())return Response.json({error:'Unauthorized'},{status:401,headers});
 const url=new URL(request.url);
 const filters=parseAdminFilters({range:url.searchParams.get('range')??undefined,compare:url.searchParams.get('compare')??undefined});
 try{
  const dashboard=await loadAdminDashboard((text,params)=>query<Record<string,unknown>>(text,params),filters);
  return Response.json(adminGrowthData(dashboard),{headers});
 }catch{return Response.json({error:'Unable to load audience growth'},{status:500,headers});}
}
