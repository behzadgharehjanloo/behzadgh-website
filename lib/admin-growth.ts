import type {loadAdminDashboard} from './admin-dashboard.mjs';
export type AdminGrowthData = Pick<Awaited<ReturnType<typeof loadAdminDashboard>>, 'growth'|'previousGrowth'|'growthKpis'|'growthGranularity'|'selectedRange'|'compareGrowth'|'velocity'> & {overview: Pick<Awaited<ReturnType<typeof loadAdminDashboard>>['overview'], 'total'|'firstSubscriberAt'>};
export function adminGrowthData(data: Awaited<ReturnType<typeof loadAdminDashboard>>): AdminGrowthData {
 const {growth,previousGrowth,growthKpis,growthGranularity,selectedRange,compareGrowth,velocity,overview}=data;
 return {growth,previousGrowth,growthKpis,growthGranularity,selectedRange,compareGrowth,velocity,overview:{total:overview.total,firstSubscriberAt:overview.firstSubscriberAt}};
}
