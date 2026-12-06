import {
  ChartLineUpIcon,
  HandbagIcon,
  ReceiptIcon,
  SignOutIcon,
  SquaresFourIcon,
  UsersThreeIcon,
  type Icon,
} from '@phosphor-icons/react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useEffect } from 'react'
import { useAuth } from '@/lib/auth'
import { firstLetter } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Menu, MenuItem } from '@/components/ui/overlay'
import { Wordmark } from './Wordmark'

interface NavItem {
  to: string
  label: string
  short: string
  icon: Icon
  end?: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'ภาพรวม', short: 'ภาพรวม', icon: SquaresFourIcon, end: true },
  { to: '/products', label: 'สินค้า', short: 'สินค้า', icon: HandbagIcon },
  { to: '/sales', label: 'ข้อมูลการขาย', short: 'การขาย', icon: ReceiptIcon },
  { to: '/reports', label: 'รายงานการขาย', short: 'รายงาน', icon: ChartLineUpIcon },
  { to: '/customers', label: 'ลูกค้า', short: 'ลูกค้า', icon: UsersThreeIcon },
]

function UserChip({ compact }: { compact?: boolean }) {
  const { user, signOut } = useAuth()
  const letter = firstLetter(user?.name ?? 'A')
  return (
    <Menu
      trigger={
        <button
          type="button"
          className={cn(
            'flex items-center gap-3 rounded-xl text-left transition-colors hover:bg-sunken',
            compact ? 'p-1' : 'w-full p-2',
          )}
          aria-label="บัญชีผู้ใช้"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink font-display text-sm text-surface">
            {letter}
          </span>
          {!compact && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">{user?.name}</span>
              <span className="block truncate text-xs text-ink-3">{user?.email}</span>
            </span>
          )}
        </button>
      }
    >
      <MenuItem onSelect={signOut} icon={<SignOutIcon size={16} />}>
        ออกจากระบบ
      </MenuItem>
    </Menu>
  )
}

function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-canvas px-4 pb-4 pt-7 lg:flex">
      <div className="px-3">
        <Wordmark />
      </div>
      <nav className="mt-10 flex flex-col gap-0.5" aria-label="เมนูหลัก">
        <p className="eyebrow mb-2 px-3">เมนู</p>
        {NAV.map(({ to, label, icon: Ico, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14.5px] transition-colors',
                isActive
                  ? 'bg-surface font-medium text-ink shadow-[0_1px_2px_rgb(26_23_20/0.06),0_0_0_1px_var(--color-line)]'
                  : 'text-ink-2 hover:bg-sunken hover:text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'absolute -left-4 h-5 w-[3px] rounded-r-full bg-accent transition-opacity',
                    isActive ? 'opacity-100' : 'opacity-0',
                  )}
                  aria-hidden
                />
                <Ico size={19} weight={isActive ? 'fill' : 'regular'} className={isActive ? 'text-accent' : ''} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto border-t border-line pt-3">
        <UserChip />
      </div>
    </aside>
  )
}

function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur-md lg:hidden">
      <Wordmark size="sm" />
      <UserChip compact />
    </header>
  )
}

function MobileTabBar() {
  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV.map(({ to, short, icon: Ico, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                  isActive ? 'font-medium text-ink' : 'text-ink-3',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'grid h-7 w-12 place-items-center rounded-full transition-colors',
                      isActive && 'bg-accent-soft',
                    )}
                  >
                    <Ico size={20} weight={isActive ? 'fill' : 'regular'} className={isActive ? 'text-accent' : ''} />
                  </span>
                  {short}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function AppShell() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])
  // full-screen tasks (product form) have their own bottom action bar on mobile
  const focusedTask = /^\/products\/(new|\d+)$/.test(pathname)

  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-14 lg:pt-10">
          <Outlet />
        </main>
      </div>
      {!focusedTask && <MobileTabBar />}
    </div>
  )
}
