import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { BoxGeometry, Color, Matrix4, MeshBasicMaterial, MeshLambertMaterial, SRGBColorSpace, type Group, type InstancedMesh } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { isGoal, pawnMoves, seats, SIZE, wallProblem, type Cell, type GameState, type Slot } from '../game/engine'
import { CameraRig } from './CameraRig'
import { MAX_DPR, SHADOW_MAP_SIZE } from './device'
import { BOARD_HALF, CELL, cellPoint, RACK_DEPTH, rackPose, sceneLayout, slotAt, slotPose, WALL, type Pose, type Rack } from './layout'
import { Moving } from './Moving'
import { getDesign } from './pieceDesigns'
import { nameTexture } from './textures'

/** 이보다 많이 끌면 누른 것이 아니라 시점을 돌린 것으로 본다. */
const TAP_SLOP = 8
/** 말을 칸보다 조금 작게 해 둘레의 홈과 벽이 보이게 한다. */
const PAWN_SCALE = 0.86

const CELLS: Cell[] = Array.from({ length: SIZE * SIZE }, (_, i) => ({ row: Math.floor(i / SIZE), col: i % SIZE }))
const CELL_GEOMETRY = new RoundedBoxGeometry(CELL, 0.16, CELL, 2, 0.05).translate(0, -0.08, 0)
const CELL_MATERIAL = new MeshLambertMaterial()

function Board() {
  const cells = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = cells.current!
    const matrix = new Matrix4()
    const color = new Color()
    CELLS.forEach((cell, i) => {
      const { x, z } = cellPoint(cell)
      mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, z))
      // 나무토막마다 색이 조금씩 다르다.
      mesh.setColorAt(i, color.set('#a86a40').offsetHSL(0, 0, (((i * 37) % 11) - 5) * 0.006))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [])
  return (
    <>
      <mesh position-y={-0.27} castShadow receiveShadow>
        <boxGeometry args={[BOARD_HALF * 2, 0.34, BOARD_HALF * 2]} />
        <meshLambertMaterial color="#40220f" />
      </mesh>
      <instancedMesh ref={cells} args={[CELL_GEOMETRY, CELL_MATERIAL, CELLS.length]} receiveShadow />
    </>
  )
}

const WALL_GEOMETRY = new RoundedBoxGeometry(WALL.length, WALL.height, WALL.thickness, 2, 0.035).translate(0, WALL.height / 2, 0)
const WALL_MATERIAL = new MeshLambertMaterial({ color: '#f3dfb6' })
const CAP_GEOMETRY = new BoxGeometry(WALL.length - 0.06, 0.07, WALL.thickness + 0.02).translate(0, WALL.height - 0.02, 0)

/** 누가 세웠는지 알 수 있게 윗면에 플레이어 색을 두른 벽 */
function WallView({ pose, color }: { pose: Pose; color: string }) {
  return (
    <Moving pose={pose} hop={1.4}>
      <mesh geometry={WALL_GEOMETRY} material={WALL_MATERIAL} castShadow receiveShadow />
      <mesh geometry={CAP_GEOMETRY}>
        <meshLambertMaterial color={color} />
      </mesh>
    </Moving>
  )
}

function Walls({ game, racks }: { game: GameState; racks: Rack[] }) {
  return game.players.map((p, player) => {
    const placed = game.walls.filter((w) => w.player === player)
    return Array.from({ length: p.walls }, (_, i) => {
      // 이름표에 가까운 벽부터 꺼내 쓴다.
      const wall = placed[p.walls - 1 - i]
      return <WallView key={`${player}-${i}`} color={p.color} pose={wall ? slotPose(wall) : rackPose(racks[player], i)} />
    })
  })
}

function RackView({ rack, name, color, active }: { rack: Rack; name: string; color: string; active: boolean }) {
  const map = useMemo(() => nameTexture(name), [name])
  useEffect(() => () => map.dispose(), [map])
  return (
    <group position={[rack.x, 0, rack.z]} rotation-y={rack.turn}>
      <mesh position-y={-0.06} receiveShadow>
        <boxGeometry args={[BOARD_HALF * 2, 0.1, RACK_DEPTH]} />
        <meshLambertMaterial color={active ? '#3f6f5f' : '#24453b'} />
      </mesh>
      <mesh position={[0, 0, RACK_DEPTH / 2 - 0.05]}>
        <boxGeometry args={[BOARD_HALF * 2, 0.1, 0.1]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* 맞은편 이름표는 화면에서 거꾸로 보이지 않게 돌린다. */}
      <mesh position={[3.35, 0.01, -0.04]} rotation={[-Math.PI / 2, 0, rack.side === 'top' ? Math.PI : 0]}>
        <planeGeometry args={[2.3, 0.72]} />
        <meshBasicMaterial map={map} transparent />
      </mesh>
    </group>
  )
}

function Pawns({ game, racks }: { game: GameState; racks: Rack[] }) {
  // 판에서 내려온 말은 마지막 자리에서 작아지며 사라진다.
  const last = useRef<Cell[]>([])
  return game.players.map((p, i) => {
    const cell = game.pawns[i] ?? last.current[i]
    if (cell) last.current[i] = cell
    const { x, z } = cell ? cellPoint(cell) : racks[i]
    const { Model } = getDesign(p.design)
    return (
      <Moving key={i} pose={{ x, y: 0, z, turn: 0, scale: game.pawns[i] ? PAWN_SCALE : 0 }} hop={0.9}>
        <Model color={p.color} label={String(i + 1)} variant={i} castShadow />
      </Moving>
    )
  })
}

/** 지금 차례인 플레이어가 닿아야 하는 줄 */
function GoalLine({ game }: { game: GameState }) {
  const side = seats(game.players.length)[game.turn]
  const { color } = game.players[game.turn]
  return CELLS.filter((c) => isGoal(side, c)).map((c) => {
    const { x, z } = cellPoint(c)
    return (
      <mesh key={`${c.row}-${c.col}`} position={[x, 0.006, z]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[CELL - 0.1, CELL - 0.1]} />
        <meshBasicMaterial color={color} transparent opacity={0.82} />
      </mesh>
    )
  })
}

// 차례마다 새로 만들면 셰이더를 다시 컴파일하느라 움직임이 멈칫한다.
const moveMaterials = new Map<string, MeshBasicMaterial>()
/** 이동점은 플레이어 색을 밝게 한 색이라 누구 차례인지 바로 보인다. */
function moveMaterial(color: string) {
  let material = moveMaterials.get(color)
  if (!material) {
    // 색상은 그대로 두고 밝기만 올려야 노랑이 살구색으로 바뀌지 않는다.
    const { h, s, l } = new Color(color).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace)
    const light = new Color().setHSL(h, s, l + (1 - l) * 0.32, SRGBColorSpace)
    material = new MeshBasicMaterial({ color: light, toneMapped: false })
    moveMaterials.set(color, material)
  }
  return material
}
const MOVE_EDGE_MATERIAL = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
const HIDDEN = new MeshBasicMaterial({ visible: false })
const GHOST_MATERIAL = new MeshBasicMaterial({ color: '#fff0a0', transparent: true, opacity: 0.88 })
const GHOST_BAD_MATERIAL = new MeshBasicMaterial({ color: '#ff4a3d', transparent: true, opacity: 0.8 })

function MoveMarker({ cell, color, onPick }: { cell: Cell; color: string; onPick: () => void }) {
  const disc = useRef<Group>(null)
  const invalidate = useThree((s) => s.invalidate)
  useFrame(({ clock }) => {
    if (!disc.current) return
    disc.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 5) * 0.08)
    invalidate()
  })
  const { x, z } = cellPoint(cell)
  return (
    <group position={[x, 0, z]}>
      <group ref={disc} position-y={0.02} rotation-x={-Math.PI / 2}>
        <mesh material={moveMaterial(color)}>
          <circleGeometry args={[0.26, 32]} />
        </mesh>
        <mesh material={MOVE_EDGE_MATERIAL}>
          <ringGeometry args={[0.26, 0.3, 32]} />
        </mesh>
      </group>
      {/* 손가락으로도 누르기 쉽게 칸 전체를 판정 범위로 쓴다. */}
      <mesh
        position-y={0.02}
        rotation-x={-Math.PI / 2}
        material={HIDDEN}
        onClick={(e) => {
          if (e.delta > TAP_SLOP) return
          e.stopPropagation()
          onPick()
        }}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  )
}

interface WallPlannerProps {
  game: GameState
  slot: Slot | null
  dir: Slot['dir']
  onSlot: (slot: Slot) => void
  onBuild: () => void
}

/** 판을 누르면 가까운 홈에 벽을 미리 놓아 보고, 그 벽을 끌어 옮길 수 있다. */
function WallPlanner({ game, slot, dir, onSlot, onBuild }: WallPlannerProps) {
  const [pointed, setPointed] = useState<Slot | null>(null)
  const hover = pointed && { ...pointed, dir }
  const controls = useThree((s) => s.controls) as OrbitControls | null
  const drag = useRef<{ dx: number; dz: number } | null>(null)

  useEffect(() => {
    const end = () => {
      drag.current = null
      if (controls) controls.enabled = true
    }
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
    return () => {
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      end()
    }
  }, [controls])

  const shown = slot ?? hover
  const same = (a: Slot | null, b: Slot) => a?.row === b.row && a.col === b.col && a.dir === b.dir
  const pose = shown && slotPose(shown)

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (drag.current && slot) {
      const next = slotAt(e.point.x + drag.current.dx, e.point.z + drag.current.dz, dir)
      if (!same(slot, next)) onSlot(next)
    } else if (!slot && e.pointerType === 'mouse' && e.buttons === 0) {
      const next = slotAt(e.point.x, e.point.z, dir)
      if (!same(hover, next)) setPointed(next)
    }
  }
  const onTap = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > TAP_SLOP) return
    if (Math.max(Math.abs(e.point.x), Math.abs(e.point.z)) > BOARD_HALF) return
    setPointed(null)
    onSlot(slotAt(e.point.x, e.point.z, dir))
  }

  return (
    <>
      <mesh position-y={0.01} rotation-x={-Math.PI / 2} material={HIDDEN} onPointerMove={onMove} onClick={onTap}>
        <planeGeometry args={[40, 40]} />
      </mesh>
      {shown && pose && (
        <group position={[pose.x, pose.y, pose.z]} rotation-y={pose.turn}>
          <mesh geometry={WALL_GEOMETRY} material={wallProblem(game, shown) ? GHOST_BAD_MATERIAL : GHOST_MATERIAL} scale={[1.01, 1.02, 1.1]} />
          {slot && (
            <mesh
              position-y={0.32}
              material={HIDDEN}
              onPointerDown={(e) => {
                // 바닥 기준으로 잡은 자리와 벽 사이의 거리를 기억해 끌 때 튀지 않게 한다.
                const t = (0.01 - e.ray.origin.y) / e.ray.direction.y
                drag.current = {
                  dx: pose.x - (e.ray.origin.x + e.ray.direction.x * t),
                  dz: pose.z - (e.ray.origin.z + e.ray.direction.z * t),
                }
                if (controls) controls.enabled = false
              }}
              onClick={(e) => {
                if (e.delta > TAP_SLOP) return
                e.stopPropagation()
                // 터치는 실수로 두 번 누르기 쉬우므로 버튼으로만 확정한다.
                if ((e.nativeEvent as PointerEvent).pointerType === 'mouse') onBuild()
              }}
            >
              <boxGeometry args={[WALL.length, 0.7, 0.5]} />
            </mesh>
          )}
        </group>
      )}
    </>
  )
}

export interface SceneProps {
  game: GameState
  /** 지금 차례인 사람이 둘 수 있는 때 */
  active: boolean
  walling: boolean
  slot: Slot | null
  /** 새로 놓아 볼 벽의 방향 */
  dir: Slot['dir']
  resetKey: number
  onSlot: (slot: Slot) => void
  onMove: (to: Cell) => void
  onBuild: () => void
}

function World({ game, active, walling, slot, dir, resetKey, onSlot, onMove, onBuild }: SceneProps) {
  const count = game.players.length
  const portrait = useThree((s) => s.size.width < s.size.height)
  const layout = useMemo(() => sceneLayout(count, portrait), [count, portrait])
  const { gl, invalidate } = useThree()

  // 그림자는 무언가 움직일 때만 다시 그린다. (움직이는 쪽에서 needsUpdate를 켠다)
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate, game, layout])

  return (
    <>
      <color attach="background" args={['#1b3830']} />
      <hemisphereLight args={['#fff6e4', '#35564b', 1.9]} />
      <directionalLight
        position={[-6, 14, 5]}
        intensity={2.2}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <CameraRig layout={layout} resetKey={resetKey} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.44} receiveShadow>
        <planeGeometry args={[160, 160]} />
        <meshLambertMaterial color="#1f4238" />
      </mesh>
      <Board />
      {layout.racks.map((rack, i) => (
        <RackView
          key={i}
          rack={rack}
          name={game.players[i].name}
          color={game.players[i].color}
          active={game.phase === 'play' && i === game.turn}
        />
      ))}
      <Walls game={game} racks={layout.racks} />
      <Pawns game={game} racks={layout.racks} />
      {game.phase === 'play' && <GoalLine game={game} />}
      {active && !walling && pawnMoves(game).map((cell) => (
        <MoveMarker key={`${cell.row}-${cell.col}`} cell={cell} color={game.players[game.turn].color} onPick={() => onMove(cell)} />
      ))}
      {active && walling && <WallPlanner game={game} slot={slot} dir={dir} onSlot={onSlot} onBuild={onBuild} />}
    </>
  )
}

export function Scene(props: SceneProps) {
  return (
    <Canvas
      shadows="percentage"
      frameloop="demand"
      dpr={[1, MAX_DPR]}
      camera={{ fov: 38, near: 0.5, far: 200 }}
      onCreated={({ gl }) => {
        gl.shadowMap.autoUpdate = false
        gl.shadowMap.needsUpdate = true
      }}
    >
      <World {...props} />
    </Canvas>
  )
}
