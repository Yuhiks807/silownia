import { Dumbbell, History, ListChecks, Trophy } from 'lucide-react'
import type { Nav, Route } from '../lib/nav'
import { t } from '../texts'

const TABS: { name: 'home' | 'history' | 'records' | 'plans'; label: string; Icon: typeof Dumbbell }[] = [
  { name: 'home', label: t.tabWorkout, Icon: Dumbbell },
  { name: 'history', label: t.tabHistory, Icon: History },
  { name: 'records', label: t.tabRecords, Icon: Trophy },
  { name: 'plans', label: t.plans, Icon: ListChecks },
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
