import { seats, type Cell, type Side, type Slot } from '../game/engine'

/** 칸 사이 간격이 1이고, 판 한가운데가 원점이다. */
export const CELL = 0.84
export const BOARD_HALF = 4.62
export const WALL = { length: 1.84, height: 0.62, thickness: 0.13 }
/** 벽이 홈에 박히는 깊이 */
const WALL_SINK = -0.07

const RACK_GAP = 0.18
export const RACK_DEPTH = 1.2
const RACK_CENTER = BOARD_HALF + RACK_GAP + RACK_DEPTH / 2
const RACK_WALL_SCALE = 0.56

export interface Pose { x: number; y: number; z: number; turn: number; scale: number }

/** side는 보관대가 놓인 쪽으로, 세로 화면에서는 앉은 자리와 다를 수 있다. */
export interface Rack { side: Side; x: number; z: number; turn: number }
export interface SceneLayout {
  racks: Rack[]
  /** 카메라가 담아야 할 바닥 범위 */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
}

const TURN: Record<Side, number> = { bottom: 0, right: Math.PI / 2, top: Math.PI, left: -Math.PI / 2 }

export const cellPoint = ({ row, col }: Cell) => ({ x: col - 4, z: row - 4 })

export const slotPose = ({ row, col, dir }: Slot): Pose => ({
  x: col - 3.5, y: WALL_SINK, z: row - 3.5, turn: dir === 'h' ? 0 : Math.PI / 2, scale: 1,
})

const nearest = (v: number) => Math.min(7, Math.max(0, Math.round(v + 3.5)))

/** 판 위 한 점에서 가장 가까운 벽 자리. 방향을 주지 않으면 가까운 홈을 따른다. */
export function slotAt(x: number, z: number, dir?: Slot['dir']): Slot {
  const row = nearest(z)
  const col = nearest(x)
  const alongX = Math.abs(x - (col - 3.5)) > Math.abs(z - (row - 3.5))
  return { row, col, dir: dir ?? (alongX ? 'h' : 'v') }
}

/** 보관대에 세워 둔 index번째 벽의 자리 */
export function rackPose({ x, z, turn }: Rack, index: number): Pose {
  const along = -4.1 + index * 0.62
  return {
    x: x + along * Math.cos(turn),
    y: 0,
    z: z - along * Math.sin(turn),
    turn: turn + Math.PI / 2,
    scale: RACK_WALL_SCALE,
  }
}

/**
 * 보관대는 플레이어가 앉은 쪽에 붙인다. 세로 화면은 폭이 좁으므로
 * 왼쪽, 오른쪽 보관대를 아래와 위의 둘째 줄로 보내 판을 크게 보여준다.
 */
export function sceneLayout(players: number, portrait: boolean): SceneLayout {
  const lines: Record<Side, number> = { bottom: 0, left: 0, top: 0, right: 0 }
  const racks = seats(players).map((seat): Rack => {
    const side = portrait && seat === 'left' ? 'bottom' : portrait && seat === 'right' ? 'top' : seat
    const turn = TURN[side]
    const out = RACK_CENTER + lines[side]++ * (RACK_DEPTH + RACK_GAP)
    return { side, turn, x: Math.sin(turn) * out, z: Math.cos(turn) * out }
  })
  const reach = (side: Side) => BOARD_HALF + lines[side] * (RACK_DEPTH + RACK_GAP)
  return {
    racks,
    bounds: { minX: -reach('left'), maxX: reach('right'), minZ: -reach('top'), maxZ: reach('bottom') },
  }
}
