/** 쿼리도 규칙. 화면과 무관한 순수 함수만 둔다. */
export const SIZE = 9
export const DEFAULT_WALLS = 10
export const PLAYER_COUNTS = [2, 3, 4] as const
export const MAX_PLAYERS = 4

/** row 0은 화면 위쪽, row 8은 아래쪽 줄이다. */
export interface Cell { row: number; col: number }

/**
 * (row, col)과 (row+1, col+1) 칸 사이 교차점을 가운데에 둔 두 칸짜리 벽.
 * h는 위아래 이동을, v는 좌우 이동을 막는다.
 */
export interface Slot { row: number; col: number; dir: 'h' | 'v' }
export interface Wall extends Slot { player: number }

export interface PlayerConfig {
  name: string
  color: string
  design: string
  /** 처음 받는 벽 개수. 핸디캡으로 줄일 수 있다. */
  walls: number
}

export type Side = 'bottom' | 'left' | 'top' | 'right'

export interface GameState {
  players: PlayerConfig[]
  /** 순위가 정해져 판에서 내려온 말은 null */
  pawns: Array<Cell | null>
  walls: Wall[]
  turn: number
  /** 도착한 순서대로 플레이어 번호 */
  ranks: number[]
  /** won: 누군가 도착했고 남은 순위를 더 가릴 수 있다. over: 완전히 끝났다. */
  phase: 'play' | 'won' | 'over'
  notice: string
}

/** 차례는 아래쪽부터 시계 방향으로 돈다. 두 명이면 마주 앉는다. */
const SEATS: Record<number, readonly Side[]> = {
  2: ['bottom', 'top'],
  3: ['bottom', 'left', 'top'],
  4: ['bottom', 'left', 'top', 'right'],
}
export const seats = (players: number): readonly Side[] => SEATS[players]

const LAST = SIZE - 1
const MID = LAST / 2
const START: Record<Side, Cell> = {
  bottom: { row: LAST, col: MID },
  left: { row: MID, col: 0 },
  top: { row: 0, col: MID },
  right: { row: MID, col: LAST },
}

/** side에서 출발한 말이 닿아야 하는 맞은편 줄인지 */
export function isGoal(side: Side, { row, col }: Cell): boolean {
  if (side === 'bottom') return row === 0
  if (side === 'top') return row === LAST
  return side === 'left' ? col === LAST : col === 0
}

export function createGame(players: PlayerConfig[]): GameState {
  return {
    players,
    pawns: seats(players.length).map((side) => START[side]),
    walls: [],
    turn: 0,
    ranks: [],
    phase: 'play',
    notice: '',
  }
}

export const wallsLeft = (game: GameState, player: number) =>
  game.players[player].walls - game.walls.filter((w) => w.player === player).length

const STEPS = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const
const onBoard = ({ row, col }: Cell) => row >= 0 && row < SIZE && col >= 0 && col < SIZE
const same = (a: Cell, b: Cell) => a.row === b.row && a.col === b.col

/** 이웃한 두 칸 사이를 벽이 막고 있는지 */
function blocked(walls: readonly Slot[], a: Cell, b: Cell): boolean {
  const row = Math.min(a.row, b.row)
  const col = Math.min(a.col, b.col)
  return a.col === b.col
    ? walls.some((w) => w.dir === 'h' && w.row === row && (w.col === col || w.col === col - 1))
    : walls.some((w) => w.dir === 'v' && w.col === col && (w.row === row || w.row === row - 1))
}

const isRacing = (game: GameState, player: number) => !game.ranks.includes(player)

/** 이번 차례에 player의 말이 갈 수 있는 칸 */
export function pawnMoves(game: GameState, player = game.turn): Cell[] {
  const from = game.pawns[player]
  if (!from) return []
  const occupied = (cell: Cell) =>
    game.pawns.some((p, i) => i !== player && p !== null && isRacing(game, i) && same(p, cell))
  const open = (a: Cell, b: Cell) => onBoard(b) && !blocked(game.walls, a, b)
  const moves: Cell[] = []
  const add = (cell: Cell) => { if (!moves.some((m) => same(m, cell))) moves.push(cell) }

  for (const [dr, dc] of STEPS) {
    const next = { row: from.row + dr, col: from.col + dc }
    if (!open(from, next)) continue
    if (!occupied(next)) {
      add(next)
      continue
    }
    const beyond = { row: next.row + dr, col: next.col + dc }
    if (open(next, beyond) && !occupied(beyond)) {
      add(beyond)
      continue
    }
    // 바로 뒤로 넘을 수 없으면 상대 말의 양옆으로 비켜 간다.
    for (const [sr, sc] of [[dc, dr], [-dc, -dr]]) {
      const side = { row: next.row + sr, col: next.col + sc }
      if (open(next, side) && !occupied(side)) add(side)
    }
  }
  return moves
}

/** 다른 말은 무시하고 목표 줄까지 길이 있는지 */
function hasPath(walls: readonly Slot[], from: Cell, side: Side): boolean {
  const seen = new Set([from.row * SIZE + from.col])
  const queue = [from]
  for (const cell of queue) {
    if (isGoal(side, cell)) return true
    for (const [dr, dc] of STEPS) {
      const next = { row: cell.row + dr, col: cell.col + dc }
      const key = next.row * SIZE + next.col
      if (!onBoard(next) || seen.has(key) || blocked(walls, cell, next)) continue
      seen.add(key)
      queue.push(next)
    }
  }
  return false
}

export type WallProblem = 'none-left' | 'overlap' | 'closes-path'

/** 벽을 세울 수 없는 까닭. 세울 수 있으면 null */
export function wallProblem(game: GameState, slot: Slot): WallProblem | null {
  if (wallsLeft(game, game.turn) <= 0) return 'none-left'
  const overlaps = game.walls.some((w) => {
    if (w.row === slot.row && w.col === slot.col) return true
    if (w.dir !== slot.dir) return false
    return slot.dir === 'h'
      ? w.row === slot.row && Math.abs(w.col - slot.col) === 1
      : w.col === slot.col && Math.abs(w.row - slot.row) === 1
  })
  if (overlaps) return 'overlap'
  const walls = [...game.walls, slot]
  const sides = seats(game.players.length)
  const closes = game.pawns.some((pawn, i) => pawn && isRacing(game, i) && !hasPath(walls, pawn, sides[i]))
  return closes ? 'closes-path' : null
}

function canPlaceAnyWall(game: GameState): boolean {
  if (wallsLeft(game, game.turn) <= 0) return false
  for (let row = 0; row < LAST; row++)
    for (let col = 0; col < LAST; col++)
      for (const dir of ['h', 'v'] as const)
        if (!wallProblem(game, { row, col, dir })) return true
  return false
}

/** 다음 차례로 넘긴다. 말도 벽도 둘 수 없는 플레이어는 건너뛴다. */
function advance(game: GameState): GameState {
  const count = game.players.length
  const skipped: string[] = []
  for (let step = 1; step <= count; step++) {
    const turn = (game.turn + step) % count
    if (!isRacing(game, turn)) continue
    const next = { ...game, turn }
    if (pawnMoves(next).length > 0 || canPlaceAnyWall(next))
      return { ...next, notice: skipped.length ? `${skipped.join(', ')}: 둘 곳이 없어 차례를 넘깁니다.` : '' }
    skipped.push(game.players[turn].name)
  }
  return game
}

/** 먼저 도착한 말은 다음 행동 때 판에서 내린다. */
const clearFinished = (game: GameState): GameState => ({
  ...game,
  pawns: game.pawns.map((p, i) => (isRacing(game, i) ? p : null)),
})

export function movePawn(state: GameState, to: Cell): GameState {
  if (state.phase !== 'play' || !pawnMoves(state).some((m) => same(m, to))) return state
  const cleared = clearFinished(state)
  const { turn } = state
  const game = { ...cleared, notice: '', pawns: cleared.pawns.map((p, i) => (i === turn ? to : p)) }
  const count = game.players.length
  if (!isGoal(seats(count)[turn], to)) return advance(game)

  const ranks = [...game.ranks, turn]
  if (ranks.length === count - 1) {
    const last = game.players.findIndex((_, i) => !ranks.includes(i))
    return { ...game, ranks: [...ranks, last], phase: 'over' }
  }
  const finished: GameState = { ...game, ranks }
  if (ranks.length === 1) return { ...finished, phase: 'won' }
  return { ...advance(finished), notice: `${game.players[turn].name} ${ranks.length}등으로 도착!` }
}

export function placeWall(state: GameState, { row, col, dir }: Slot): GameState {
  if (state.phase !== 'play' || wallProblem(state, { row, col, dir })) return state
  const game = clearFinished(state)
  return advance({ ...game, walls: [...game.walls, { row, col, dir, player: game.turn }] })
}

/** 1등이 나온 뒤 남은 플레이어끼리 계속한다. */
export function continueForRanks(state: GameState): GameState {
  if (state.phase !== 'won') return state
  return advance({ ...clearFinished(state), phase: 'play' })
}
