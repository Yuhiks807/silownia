export type Route =
  | { name: 'home' }
  | { name: 'plans' }
  | { name: 'plan'; id: string }
  | { name: 'picker'; dayId: string }
  | { name: 'newExercise'; dayId: string }

export interface Nav {
  go: (r: Route) => void
  back: () => void
  replace: (r: Route) => void
}
