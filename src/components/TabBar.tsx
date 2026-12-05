import { Dumbbell, History, ListChecks, TrendingUp, Users } from 'lucide-react'
import type { Nav, Route } from '../lib/nav'
import { t } from '../texts'

const TABS: { name: 'home' | 'history' | 'records' | 'plans' | 'pair'; label: string; Icon: typeof Dumbbell }[] = [
  { name: 'home', label: t.tabWorkout, Icon: Dumbbell },
  { name: 'history', label: t.tabHistory, Icon: History },
  { name: 'records', label: t.tabRecords, Icon: TrendingUp },
  { name: 'plans', label: t.plans, Icon: ListChecks },
  { name: 'pair', label: t.tabPair, Icon: Users },
]

export default function TabBar({ current, nav }: { current: Route['name']; nav: Nav }) {
  return (
    <nav className="tabbar">
      {TABS.map(({ name, label, Icon }) => (
        <button key={name} className={current === name ? 'on' : ''} onClick={() => nav.tab({ name })}>
          <Icon size={22} strokeWidth={1.75} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  )
}
