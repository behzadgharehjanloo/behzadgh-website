import {AdminSectionNav} from "@/components/AdminSectionNav";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <div className="mx-auto max-w-[1540px] px-3 sm:px-6"><AdminSectionNav />{children}</div>;
}
