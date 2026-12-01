import type { ReactNode } from 'react'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppShell({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <div className="relative flex h-screen overflow-hidden bg-canvas">
      <div className="sf-ambient pointer-events-none absolute inset-0" />
      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1180px] px-7 py-6">{children}</div>
        </main>
      </div>
    </div>
  )
}
