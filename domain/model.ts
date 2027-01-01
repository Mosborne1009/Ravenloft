// Field names match the existing campaign JSON and player protocol.
export type Id = string | number
type Flag = boolean | number
export interface Condition {
  n: string
  d?: number | null
  cc?: Id | null
  s?: string
  x?: string | null
}
export interface Loot {
  n: string
  d?: string
  e?: string
}
export type Template = [number, number, number?, string?]
export interface Actor {
  note?: string
  ac?: number
  lr?: number
  loot?: Loot[]
  ir?: { r: number; b: number } | null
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
  res?: string
  r?: number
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
  id: Id
  date: number
  spare?: Loot[]
  fx?: { id: Id; k: string; c?: string }
  won?: boolean
  rc?: boolean
}
export interface Member {
  id: Id
  name: string
  hp?: number
  dead?: Flag
  max: number
  ac: number
  pp?: number
  dc?: number
  sp?: number
  rs?: string
}
export type Party = Member[]
export interface Campaign {
  party: Party
  battles: { id: Id; date: number; rounds: number; names: string[]; log: LogEntry[] }[]
  tpl: Record<string, Template>
  enc: Record<string, [string, number][]>
  loot?: Record<string, Loot[]>
  chest?: unknown
  cur: Battle | null
  img?: Record<string, string>
  gfx?: Battle['fx']
}
