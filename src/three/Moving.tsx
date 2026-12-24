import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, type Group } from 'three'
import { TRAVEL_MS } from '../game/useGame'
import type { Pose } from './layout'

/** pose가 바뀌면 지금 자리에서 새 자리까지 포물선을 그리며 옮겨 간다. */
export function Moving({ pose, hop, children }: { pose: Pose; hop: number; children: ReactNode }) {
  const ref = useRef<Group>(null)
  const trip = useRef<{ from: Pose; to: Pose; startedAt: number | null } | null>(null)
  const current = useRef<Pose | null>(null)
  const invalidate = useThree((s) => s.invalidate)
  const shadowMap = useThree((s) => s.gl.shadowMap)
  const { x, y, z, turn, scale } = pose

  useLayoutEffect(() => {
    const to = { x, y, z, turn, scale }
    const from = current.current
    if (from) trip.current = { from: { ...from }, to, startedAt: null }
    else {
      current.current = to
      const g = ref.current!
      g.position.set(x, y, z)
      g.rotation.y = turn
      g.scale.setScalar(scale)
      g.visible = scale > 0
    }
  }, [x, y, z, turn, scale])
  useEffect(() => invalidate(), [invalidate, x, y, z, turn, scale])

  useFrame(() => {
    const g = ref.current
    if (!g || !trip.current) return
    // 첫 프레임이 늦어도 앞부분을 건너뛰지 않게 실제로 그리기 시작한 때부터 잰다.
    trip.current.startedAt ??= performance.now()
    const { from, to, startedAt } = trip.current
    const t = Math.min(1, (performance.now() - startedAt) / TRAVEL_MS)
    const k = MathUtils.smoothstep(t, 0, 1)
    const now: Pose = {
      x: MathUtils.lerp(from.x, to.x, k),
      y: MathUtils.lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * hop,
      z: MathUtils.lerp(from.z, to.z, k),
      turn: MathUtils.lerp(from.turn, to.turn, k),
      scale: MathUtils.lerp(from.scale, to.scale, k),
    }
    if (t >= 1) now.y = to.y
    current.current = now
    g.position.set(now.x, now.y, now.z)
    g.rotation.y = now.turn
    g.scale.setScalar(now.scale)
    g.visible = now.scale > 0.01
    shadowMap.needsUpdate = true
    // 요청할 때만 그리므로, 도착할 때까지 매 프레임 다음 그리기를 요청한다.
    if (t < 1) invalidate()
    else trip.current = null
  })

  return <group ref={ref}>{children}</group>
}
