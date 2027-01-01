// Field names match the existing campaign JSON and player protocol.
export type Id = string | number
type Flag = boolean | number
export interface Condition {
  n: string
  d?: number | null
  cc?: Id
  s?: string
  x?: string
}
export interface Actor {
  id: Id
  pid?: Id
  name: string
  base?: string
  type: 'pc' | 'en'
  hp: number
  max: number
  temp: number
  init: number
  dx?: number
  ox?: number
  lm?: number
  la?: number
  hn?: Flag
  dead?: Flag
  stab?: Flag
  fled?: Flag
  ok?: number
  fl?: number
  dr?: number
  dl?: string
  rdy?: boolean
  conds: Condition[]
}
export interface LogEntry {
  src: string
  tgt: string
  ty: string
  amt: number
  act?: string
  ff?: Flag
  gz?: Flag
  kill?: Flag
  crit?: Flag
}
export interface Battle {
  round: number
  turn: Id | null
  cs: Actor[]
  log: LogEntry[]
  fx?: unknown
  won?: boolean
  rc?: boolean
}
export type Party = { name: string }[]
export interface Campaign {
  party: Party
  battles: { log: LogEntry[] }[]
  cur: Battle | null
  img?: Record<string, string>
  gfx?: unknown
}
