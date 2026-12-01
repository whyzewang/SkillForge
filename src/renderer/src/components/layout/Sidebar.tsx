import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Network, Settings, Sparkles, Trophy } from 'lucide-react'
import { cn } from '../../lib/format'
import { useAppStore } from '../../stores/appStore'

const NAV_ITEMS = [
  { to: '/', label: '首页', icon: LayoutDashboard, end: true },
  { to: '/graph', label: '全图', icon: Network, end: false },
  { to: '/achievements', label: '成就', icon: Trophy, end: false },
  { to: '/settings', label: '设置', icon: Settings, end: false }
]

export function Sidebar(): React.JSX.Element {
  const appVersion = useAppStore((store) => store.appVersion)

  return (
    <aside className="relative z-10 flex w-[216px] shrink-0 flex-col border-r border-line bg-surface/80 px-4 py-5">
      <div className="mb-8 flex items-center gap-3 px-2">
        <div className="grid h-9 w-9 place-items-center rounded-xl border border-accent-line bg-gradient-to-br from-accent-soft to-transparent text-accent-text">
          <Sparkles className="h-4.5 w-4.5" />
        </div>
        <div>
          <p className="text-sm font-semibold tracking-wide text-fg">SkillForge</p>
          <p className="text-[10px] uppercase tracking-[0.24em] text-fg-muted">skill atlas</p>
        </div>
      </div>

      <nav className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                  isActive
                    ? 'bg-accent-soft text-accent-text'
                    : 'text-fg-secondary hover:bg-surface-hover hover:text-fg'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'h-4 w-4',
                      isActive ? 'text-accent' : 'text-fg-muted'
                    )}
                  />
                  <span className="font-medium">{item.label}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="mt-auto space-y-3 px-2">
        <p className="text-[11px] leading-5 text-fg-subtle">
          本地优先 · 数据保存在你的电脑上
        </p>
        <p className="text-[10px] text-fg-subtle">v{appVersion || '0.1.0'}</p>
      </div>
    </aside>
  )
}
