import { describe, expect, it } from 'vitest'
import {
  continueForRanks, createGame, movePawn, pawnMoves, placeWall, wallProblem, wallsLeft,
  type Cell, type GameState, type PlayerConfig, type Wall,
} from './engine'

const players = (n: number, walls = 10): PlayerConfig[] =>
  Array.from({ length: n }, (_, i) => ({ name: `P${i + 1}`, color: '#112233', design: 'pawn', walls }))
const at = (row: number, col: number): Cell => ({ row, col })
const wall = (row: number, col: number, dir: 'h' | 'v', player = 1): Wall => ({ row, col, dir, player })
const setup = (pawns: Cell[], walls: Wall[] = [], patch: Partial<GameState> = {}): GameState =>
  ({ ...createGame(players(pawns.length)), pawns, walls, ...patch })
const cells = (list: Cell[]) => list.map((c) => `${c.row},${c.col}`).sort()

describe('말 이동', () => {
  it('상하좌우 한 칸씩 간다', () => {
    expect(cells(pawnMoves(setup([at(4, 4), at(0, 0)])))).toEqual(['3,4', '4,3', '4,5', '5,4'])
  })
  it('판 밖으로 나가지 않는다', () => {
    expect(cells(pawnMoves(createGame(players(2))))).toEqual(['7,4', '8,3', '8,5'])
  })
  it('벽은 걸친 두 칸을 모두 막고 그 옆은 막지 않는다', () => {
    const h = [wall(3, 4, 'h')]
    expect(cells(pawnMoves(setup([at(4, 4), at(0, 0)], h)))).not.toContain('3,4')
    expect(cells(pawnMoves(setup([at(4, 5), at(0, 0)], h)))).not.toContain('3,5')
    expect(cells(pawnMoves(setup([at(4, 6), at(0, 0)], h)))).toContain('3,6')
    const v = [wall(4, 4, 'v')]
    expect(cells(pawnMoves(setup([at(4, 4), at(0, 0)], v)))).not.toContain('4,5')
    expect(cells(pawnMoves(setup([at(5, 5), at(0, 0)], v)))).not.toContain('5,4')
    expect(cells(pawnMoves(setup([at(3, 4), at(0, 0)], v)))).toContain('3,5')
  })
  it('붙어 있는 말은 뛰어넘는다', () => {
    expect(cells(pawnMoves(setup([at(4, 4), at(3, 4)])))).toEqual(['2,4', '4,3', '4,5', '5,4'])
  })
  it('사이에 벽이 있으면 뛰어넘지 못한다', () => {
    expect(cells(pawnMoves(setup([at(4, 4), at(3, 4)], [wall(3, 4, 'h')])))).toEqual(['4,3', '4,5', '5,4'])
  })
  it('뒤가 벽, 판 끝, 다른 말이면 양옆으로 비켜 간다', () => {
    const expected = ['3,3', '3,5', '4,3', '4,5', '5,4']
    expect(cells(pawnMoves(setup([at(4, 4), at(3, 4)], [wall(2, 4, 'h')])))).toEqual(expected)
    expect(cells(pawnMoves(setup([at(4, 4), at(3, 4), at(2, 4)])))).toEqual(expected)
    expect(cells(pawnMoves(setup([at(1, 4), at(0, 4)])))).toEqual(['0,3', '0,5', '1,3', '1,5', '2,4'])
  })
  it('비켜 갈 옆이 벽으로 막혔으면 그쪽은 못 간다', () => {
    const moves = cells(pawnMoves(setup([at(4, 4), at(3, 4)], [wall(2, 4, 'h'), wall(3, 4, 'v')])))
    expect(moves).toContain('3,3')
    expect(moves).not.toContain('3,5')
  })
})

describe('벽', () => {
  it('겹치거나 교차할 수 없고, 끝을 맞대거나 T자로는 놓인다', () => {
    const game = setup([at(8, 4), at(0, 4)], [wall(4, 4, 'h')])
    for (const [r, c, d] of [[4, 4, 'h'], [4, 4, 'v'], [4, 3, 'h'], [4, 5, 'h']] as const)
      expect(wallProblem(game, wall(r, c, d))).toBe('overlap')
    for (const [r, c, d] of [[4, 2, 'h'], [4, 6, 'h'], [4, 3, 'v'], [3, 4, 'v'], [5, 4, 'h']] as const)
      expect(wallProblem(game, wall(r, c, d))).toBeNull()
  })
  it('누구든 길이 완전히 막히면 놓을 수 없다', () => {
    // 0행 4열의 말을 왼쪽, 오른쪽에서 가두고 아래만 남긴다.
    const cage = [wall(0, 3, 'v'), wall(0, 4, 'v'), wall(1, 2, 'h')]
    const game = setup([at(8, 4), at(0, 4)], cage)
    expect(wallProblem(game, wall(1, 4, 'h'))).toBe('closes-path')
    expect(placeWall(game, wall(1, 4, 'h'))).toBe(game)
  })
  it('핸디캡만큼 적게 받고 다 쓰면 못 놓는다', () => {
    const list = players(2)
    list[0].walls = 1
    let game = placeWall(createGame(list), { row: 0, col: 0, dir: 'h' })
    expect(wallsLeft(game, 0)).toBe(0)
    expect(wallsLeft(game, 1)).toBe(10)
    expect(game.turn).toBe(1)
    game = placeWall(game, { row: 7, col: 0, dir: 'h' })
    expect(wallProblem(game, { row: 4, col: 4, dir: 'h' })).toBe('none-left')
  })
})

describe('차례와 승부', () => {
  it('인원수마다 맞은편에 닿으면 이긴다', () => {
    const cases: Array<[number, number, Cell, Cell]> = [
      [2, 0, at(1, 0), at(0, 0)], [2, 1, at(7, 0), at(8, 0)],
      [3, 1, at(2, 7), at(2, 8)], [4, 3, at(2, 1), at(2, 0)],
    ]
    for (const [n, turn, from, to] of cases) {
      const base = createGame(players(n))
      const game = { ...base, turn, pawns: base.pawns.map((p, i) => (i === turn ? from : p)) }
      const next = movePawn(game, to)
      expect(next.ranks[0]).toBe(turn)
      expect(next.phase).toBe(n === 2 ? 'over' : 'won')
    }
  })
  it('갈 수 없는 칸은 무시한다', () => {
    const game = createGame(players(2))
    expect(movePawn(game, at(0, 0))).toBe(game)
  })
  it('순위를 이어서 가리면 도착한 플레이어는 빠진다', () => {
    const start = setup([at(1, 0), at(2, 7), at(7, 8)])
    const won = movePawn(start, at(0, 0))
    expect(won.phase).toBe('won')
    const more = continueForRanks(won)
    expect(more).toMatchObject({ phase: 'play', turn: 1 })
    expect(more.pawns[0]).toBeNull()
    const over = movePawn(more, at(2, 8))
    expect(over).toMatchObject({ phase: 'over', ranks: [0, 1, 2] })
  })
  it('둘 수 있는 것이 없는 플레이어는 건너뛴다', () => {
    // 구석의 P2는 위가 벽으로, 옆이 나란히 선 두 말로 막힌다.
    const list = players(4)
    list[1].walls = 0
    const game: GameState = { ...createGame(list), pawns: [at(8, 1), at(8, 0), at(3, 3), at(8, 2)] }
    const next = placeWall(game, { row: 7, col: 0, dir: 'h' })
    expect(next.turn).toBe(2)
    expect(next.notice).toContain('P2')
  })
  it('무작위로 끝까지 두어도 멈추지 않는다', () => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let round = 0; round < 40; round++) {
      let game = createGame(players(2 + (round % 3)))
      for (let i = 0; i < 20000 && game.phase !== 'over'; i++) {
        if (game.phase === 'won') { game = continueForRanks(game); continue }
        const slot = { row: Math.floor(random() * 8), col: Math.floor(random() * 8), dir: random() < 0.5 ? 'h' : 'v' } as const
        const moves = pawnMoves(game)
        if ((random() < 0.4 || !moves.length) && !wallProblem(game, slot)) game = placeWall(game, slot)
        else if (moves.length) game = movePawn(game, moves[Math.floor(random() * moves.length)])
      }
      expect(game.phase).toBe('over')
      expect([...game.ranks].sort()).toEqual(game.players.map((_, i) => i))
    }
  })
})
