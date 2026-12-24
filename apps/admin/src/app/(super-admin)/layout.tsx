import Link from "next/link";
import { Toaster } from "sonner";
import { 
  Building2, 
  LayoutDashboard, 
  Users, 
  CreditCard, 
  Settings, 
  ShieldCheck,
  LogOut
} from "lucide-react";
import { requireSuperAdmin } from "@/lib/super-admin-auth";
import { logoutSuperAdminAction } from "@/app/admin-login/actions";

const navigation = [
  { name: "Overview", href: "/", icon: LayoutDashboard },
  { name: "Client Stores", href: "/stores", icon: Building2 },
  { name: "Tenant Admins", href: "/tenants", icon: Users },
  { name: "Platform Billing", href: "/billing", icon: CreditCard },
  { name: "System Settings", href: "/settings", icon: Settings },
];

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSuperAdmin();
  return (
    <div className="flex min-h-screen bg-zinc-100/60">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-zinc-200/80 bg-white flex flex-col justify-between">
        <div>
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-6 h-16 border-b border-zinc-200/80">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-zinc-900 leading-none">
                Vanij Console
              </p>
              <span className="text-[11px] font-medium text-indigo-600 tracking-wide uppercase">
                Ninthwave Core
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-0.5">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
                >
                  <Icon className="h-4 w-4 text-zinc-500" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Footer Account Status */}
        <div className="p-4 border-t border-zinc-200/80 space-y-2">
          <div className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-zinc-50 transition-colors">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center text-xs font-semibold shadow-sm">
              {(session.name || session.email || "V").charAt(0).toUpperCase()}
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold text-zinc-900 leading-tight truncate">{session.name || "Master Control"}</p>
              <p className="text-[11px] text-zinc-500 font-mono truncate">{session.email}</p>
            </div>
          </div>
          <form action={logoutSuperAdminAction}>
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* Main Screen Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-zinc-200/80 bg-white px-8 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
            <span>Vanij Core</span>
            <span>/</span>
            <span className="text-zinc-900 font-semibold">Master Operations</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
              Ninthwave Cloud Active
            </span>
          </div>
        </header>

        {/* Full-width container with professional edge padding */}
        <main className="flex-1 p-8 w-full overflow-y-auto">
          {children}
        </main>
        <Toaster richColors position="bottom-right" />
      </div>
    </div>
  );
}
