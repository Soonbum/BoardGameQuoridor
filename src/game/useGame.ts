import { useCallback, useEffect, useRef, useState } from 'react'
import { continueForRanks, movePawn, placeWall, type Cell, type GameState, type Slot } from './engine'
import { saveGame } from './storage'

/** 말과 벽이 제자리로 가는 시간 */
export const TRAVEL_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 420

/** 행동은 바로 확정해 저장하고, 움직임이 끝날 때까지만 다음 입력을 막는다. */
export function useGame(initial: GameState) {
  const [game, setGame] = useState(initial)
  const [moving, setMoving] = useState(false)
  const locked = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    locked.current = false
  }, [])

  const commit = useCallback((next: GameState) => {
    if (next === game || locked.current) return
    locked.current = true
    saveGame(next)
    setGame(next)
    setMoving(true)
    timer.current = window.setTimeout(() => {
      locked.current = false
      setMoving(false)
    }, TRAVEL_MS + 60)
  }, [game])

  return {
    game,
    moving,
    move: (to: Cell) => commit(movePawn(game, to)),
    build: (slot: Slot) => commit(placeWall(game, slot)),
    playOn: () => commit(continueForRanks(game)),
  }
}
