import { expect, it } from 'vitest'
import { createGame, movePawn, placeWall } from './engine'
import { defaultSettings, parseGame, parseSettings } from './storage'

const start = () => createGame(defaultSettings().players.slice(0, 3))

it('저장한 게임을 그대로 되살린다', () => {
  const game = movePawn(placeWall(start(), { row: 2, col: 3, dir: 'v' }), { row: 4, col: 1 })
  expect(game.turn).toBe(2)
  expect(parseGame(JSON.parse(JSON.stringify(game)))).toEqual(game)
})
it('망가진 저장본은 버린다', () => {
  const game = start()
  const bad = [
    null, 1, {}, { ...game, turn: 9 }, { ...game, pawns: [] }, { ...game, pawns: [null, ...game.pawns.slice(1)] },
    { ...game, walls: [{ row: 8, col: 0, dir: 'h', player: 0 }] }, { ...game, phase: 'over' },
  ]
  for (const raw of bad) expect(parseGame(raw)).toBeNull()
})
it('설정은 쓸 수 있는 값만 살린다', () => {
  const handicap = { name: '가', color: '#112233', design: 'pawn', walls: 4 }
  const s = parseSettings({ playerCount: 5, players: [handicap, { ...handicap, walls: 11 }] })
  expect(s.playerCount).toBe(2)
  expect(s.players).toHaveLength(4)
  expect(s.players[0]).toEqual(handicap)
  expect(s.players[1].walls).toBe(10)
})
