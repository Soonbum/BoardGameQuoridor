import { useCallback, useEffect, useRef, useState } from 'react'
import { playSound } from '../audio/player'
import { continueForRanks, movePawn, placeWall, type Cell, type GameState, type Slot } from './engine'
import { saveGame } from './storage'

/** 말과 벽이 제자리로 가는 시간 */
export const TRAVEL_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 420

/** 행동은 바로 확정해 저장하고, 움직임이 끝날 때까지만 다음 입력을 막는다. */
export function useGame(initial: GameState, sound: boolean) {
  const [game, setGame] = useState(initial)
  const [moving, setMoving] = useState(false)
  const locked = useRef(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => {
    window.clearTimeout(timer.current)
    locked.current = false
  }, [])

  const commit = useCallback((next: GameState): boolean => {
    if (next === game || locked.current) return false
    locked.current = true
    saveGame(next)
    setGame(next)
    setMoving(true)
    timer.current = window.setTimeout(() => {
      locked.current = false
      setMoving(false)
    }, TRAVEL_MS + 60)
    return true
  }, [game])

  return {
    game,
    moving,
    move: (to: Cell) => {
      if (!commit(movePawn(game, to)) || !sound) return
      playSound('lift')
      playSound('step', TRAVEL_MS)
    },
    build: (slot: Slot) => {
      // 벽이 홈에 닿는 순간부터 소리가 나도록 도착보다 조금 앞당긴다.
      if (commit(placeWall(game, slot)) && sound) playSound('wall', Math.max(0, TRAVEL_MS - 50))
    },
    playOn: () => commit(continueForRanks(game)),
  }
}
