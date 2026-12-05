export type Route =
  | { name: 'home' }
  | { name: 'history' }
  | { name: 'records' }
  | { name: 'plans' }
  | { name: 'pair' }
  | { name: 'plan'; id: string }
  | { name: 'picker'; dayId: string }
  | { name: 'newExercise'; dayId: string }
  | { name: 'workout'; id: string }
  | { name: 'run'; id?: string; planDayId?: string }
  | { name: 'body'; partner?: boolean }
  | { name: 'measure'; id?: string }
  | { name: 'goal'; id?: string }

export interface Nav {
  go: (r: Route) => void
  back: () => void
  replace: (r: Route) => void
  tab: (r: Route) => void // przełącza zakładkę i czyści historię nawigacji
}
