// Shared seams for new providers, storage, presentations and advisory tools.
export type Mode = "Permanent" | "Temporary" | "Guest";
export interface Exchange {
  id: string
  user: string
  aida: string
  at: string
  archiveOnly?: boolean
  references?: string[]
}
export interface Review {
  sources: string[]
  short: string | null
  long: string | null
  reason: string
}
export interface Room {
  room: string
  log: Exchange[]
  revision: number
  short: string
  long: string
  through: number
  reviews: object[]
}
export interface RoomStorage {
  read(room: string): Promise<Room>
  write(next: Room, expectedRevision: number): Promise<Room>
}
export interface Request {
  task: "chat" | "review" | "excluded"
  id?: string
  room: string
  mode: Mode
  revision: number
  message: string
  short: string
  long: string
  everyday?: Pick<Room,"short"|"long">
  recent: Exchange[]
  matches: Exchange[]
  pending: Exchange[]
}
export type Model = (input: Request) => Promise<{reply:string,review?:Review}>
export type Presenter = (phase:"welcome"|"thinking"|"reply"|"sleep",enabled:boolean)=>void
