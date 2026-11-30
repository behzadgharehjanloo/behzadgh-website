import {fixture} from '@/tests/fixtures/growth-scroll-data';
export async function GET(request:Request){await new Promise(resolve=>setTimeout(resolve,700));const url=new URL(request.url);return Response.json(fixture(url.searchParams.get('range')??'7',url.searchParams.get('compare')==='1'));}
