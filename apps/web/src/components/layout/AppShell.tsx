import * as React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ChartBar,
  ClockCounterClockwise,
  GearSix,
  House,
  List,
  MagnifyingGlass,
  Package,
  Printer,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  SignOut,
  Storefront,
  Truck,
  UserCircle,
  Users,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { cn } from '@/lib/cn';
import { useAuth } from '@/hooks/useAuth';
import { escposManager } from '@/lib/escposPrinter';
import { Badge } from '@/components/ui/badge';
import { GlobalQuickSearch } from '@/components/layout/GlobalQuickSearch';
import { PrinterManagerModal } from '@/components/receipt/PrinterManagerModal';
import { HidScannerProvider } from '@/components/scanner/HidScannerContext';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{
    size?: number;
    weight?: 'regular' | 'bold' | 'fill';
    'aria-hidden'?: boolean;
  }>;
}

// Catatan sesuai ADR-002 & design-system: TIDAK ADA tab Kategori di sidebar.
const operationalNav: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: House },
  { label: 'Kasir (POS)', to: '/pos', icon: ShoppingCart },
  { label: 'Pembelian Baru', to: '/purchases/new', icon: ArrowDownLeft },
  { label: 'Produk', to: '/products', icon: Package },
  { label: 'Riwayat Transaksi', to: '/transactions', icon: Receipt },
  { label: 'Riwayat Pembelian', to: '/purchases', icon: ClockCounterClockwise },
  { label: 'Laporan', to: '/reports', icon: ChartBar },
];

const adminNav: NavItem[] = [
  { label: 'Supplier', to: '/suppliers', icon: Truck },
  { label: 'Pengguna', to: '/users', icon: Users },
  { label: 'Pengaturan Toko', to: '/settings', icon: GearSix },
  { label: 'Audit Log', to: '/audit-logs', icon: ShieldCheck },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Anda telah keluar.');
      navigate('/login', { replace: true });
    } catch {
      toast.error('Gagal melakukan logout.');
    }
  };

  const renderLink = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]',
            isActive
              ? 'bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary-cta)]'
              : 'text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]',
          )
        }
      >
        <Icon size={18} aria-hidden />
        <span>{item.label}</span>
      </NavLink>
    );
  };

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center gap-2.5 border-b border-[var(--color-border)] px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--color-primary-cta)] text-white">
          <Storefront size={18} weight="bold" aria-hidden="true" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold leading-tight tracking-tight text-[var(--color-foreground)]">
            KasirKu
          </span>
          <span className="text-[11px] font-medium leading-tight text-[var(--color-muted-foreground)]">
            POS Retail · WITA
          </span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Menu utama">
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Operasional
          </p>
          {operationalNav.map(renderLink)}
        </div>

        {isAdmin ? (
          <div className="mt-6 space-y-1">
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Administrasi
            </p>
            {adminNav.map(renderLink)}
          </div>
        ) : null}
      </nav>

      <div className="space-y-1 border-t border-[var(--color-border)] p-3">
        <NavLink
          to="/profile"
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]',
              isActive
                ? 'bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary-cta)]'
                : 'text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] hover:text-[var(--color-foreground)]',
            )
          }
        >
          <UserCircle size={18} aria-hidden="true" />
          <span>Profil Saya</span>
        </NavLink>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-[var(--color-destructive-text)] transition-colors hover:bg-[var(--color-destructive-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-destructive)]"
        >
          <SignOut size={18} aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [printerOpen, setPrinterOpen] = React.useState(false);
  const printerState = React.useSyncExternalStore(
    escposManager.subscribe,
    escposManager.getSnapshot,
    escposManager.getSnapshot,
  );
  const { user } = useAuth();

  return (
    <HidScannerProvider>
    <div className="flex min-h-screen bg-[var(--color-background)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-[var(--color-border)] lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-60 max-w-[80vw] flex-col border-r border-[var(--color-border)] bg-white shadow-xl">
            <button
              type="button"
              aria-label="Tutup menu navigasi"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 cursor-pointer rounded-md p-1 text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-white/95 px-4 backdrop-blur-xs lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileOpen(true)}
              className="cursor-pointer rounded-md p-1.5 text-[var(--color-muted-foreground)] hover:bg-[var(--color-muted)] lg:hidden"
            >
              <List size={20} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Pencarian cepat (Ctrl+K)"
              className="flex h-9 w-full max-w-xs cursor-pointer items-center justify-between gap-3 rounded-md border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 text-sm text-[var(--color-muted-foreground)] transition-colors hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] sm:w-72"
            >
              <span className="flex items-center gap-2 truncate">
                <MagnifyingGlass size={15} aria-hidden="true" />
                <span>Cari cepat...</span>
              </span>
              <kbd className="hidden rounded border border-[var(--color-border)] bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-500 sm:inline">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPrinterOpen(true)}
              title="Kelola Printer Thermal 58mm (ESC/POS)"
              className={cn(
                'hidden cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors sm:inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]',
                printerState.mode === 'disconnected'
                  ? 'border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-muted-foreground)] hover:bg-slate-200'
                  : 'border-emerald-200 bg-[var(--color-primary-soft)] text-emerald-800 hover:bg-emerald-100',
              )}
            >
              <Printer size={14} weight={printerState.mode === 'disconnected' ? 'regular' : 'bold'} aria-hidden="true" />
              <span>{printerState.mode === 'disconnected' ? '58mm' : `58mm (${printerState.mode.toUpperCase()})`}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2 rounded-md border border-[var(--color-border)] bg-white px-2.5 py-1 text-xs">
                <span className="max-w-32 truncate font-semibold text-[var(--color-foreground)]">
                  {user.name}
                </span>
                <Badge variant={user.role === 'ADMIN' ? 'success' : 'info'} className="font-mono text-[10px]">
                  {user.role}
                </Badge>
              </div>
            ) : null}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>

      <GlobalQuickSearch open={searchOpen} onOpenChange={setSearchOpen} />
      <PrinterManagerModal open={printerOpen} onOpenChange={setPrinterOpen} />
    </div>
    </HidScannerProvider>
  );
}
