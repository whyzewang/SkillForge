import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { cn } from '../../lib/format'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppShell({ children }: { children: ReactNode }): React.JSX.Element {
  const { pathname } = useLocation()
  const wide = pathname === '/graph' || pathname.startsWith('/domains/')

  return (
    <div className="relative flex h-screen overflow-hidden bg-canvas">
      <div className="sf-ambient pointer-events-none absolute inset-0" />
      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div
            className={cn(
              'mx-auto w-full px-7 py-6',
              wide ? 'max-w-[1680px]' : 'max-w-[1180px]'
            )}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
