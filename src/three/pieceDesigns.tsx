import { useEffect, useMemo, type ComponentType } from 'react'
import { BufferGeometry, Float32BufferAttribute, LatheGeometry, Vector2 } from 'three'
import cubePetsUrl from '../assets/cube-pets.glb?url'
import miniCharactersUrl from '../assets/mini-characters.glb?url'
import { figureModel, preloadFigures, type FigureSet } from './figureModel'
import { pieceFaceTexture } from './textures'

/** 모든 말은 이 반지름 안에, 바닥이 y=0에 오도록 그린다. */
export const PIECE_RADIUS = 0.44

export interface PieceModelProps {
  color: string
  /** 플레이어 번호. 색이 비슷해도 구분할 수 있게 표시한다. */
  label: string
  /** 플레이어마다 다른 번호. 모델 묶음에서 서로 다른 모습을 고르는 데 쓴다. */
  variant: number
  castShadow: boolean
}

/**
 * 말 디자인 하나. 새 디자인은 PIECE_DESIGNS에 추가하면
 * 설정 화면의 선택 목록과 게임에 바로 나타난다. (README 참고)
 */
export interface PieceDesign {
  id: string
  name: string
  /** 모델 파일을 미리 받는다. 설정 화면에서 이 디자인을 고르면 부른다. */
  preload?: () => void
  Model: ComponentType<PieceModelProps>
}

/** 회전체 말. 위에서 본 평면 좌표를 UV로 써서 메시 하나로 윗면 무늬까지 그린다. */
function lathe(profile: Array<[number, number]>, segments: number): BufferGeometry {
  const raw = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), segments)
  // 각진 모양은 면마다 법선을 따로 둔다.
  const geometry = segments <= 8 ? raw.toNonIndexed() : raw
  if (segments <= 8) geometry.computeVertexNormals()
  const position = geometry.getAttribute('position')
  const uv: number[] = []
  for (let i = 0; i < position.count; i++) {
    uv.push(0.5 + position.getX(i) / (2 * PIECE_RADIUS), 0.5 - position.getZ(i) / (2 * PIECE_RADIUS))
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geometry
}

function latheModel(geometry: BufferGeometry): ComponentType<PieceModelProps> {
  return function LatheModel({ color, label, castShadow }) {
    const map = useMemo(() => pieceFaceTexture(color, label), [color, label])
    useEffect(() => () => map.dispose(), [map])
    return (
      <mesh geometry={geometry} castShadow={castShadow} receiveShadow>
        <meshStandardMaterial map={map} roughness={0.42} metalness={0.08} />
      </mesh>
    )
  }
}

const PAWN = lathe(
  [[0, 0], [0.4, 0], [0.43, 0.04], [0.42, 0.11], [0.35, 0.17], [0.24, 0.24], [0.17, 0.42], [0.15, 0.6], [0.23, 0.64], [0.23, 0.68], [0.18, 0.7], [0.27, 0.8], [0.29, 0.92], [0.25, 1.04], [0.15, 1.12], [0, 1.14]],
  32,
)
const TOWER = lathe(
  [[0, 0], [0.42, 0], [0.42, 0.12], [0.31, 0.2], [0.27, 0.66], [0.35, 0.74], [0.35, 0.94], [0.27, 0.94], [0.27, 0.88], [0, 0.88]],
  8,
)

const figureDesign = (id: string, name: string, set: FigureSet): PieceDesign => ({
  id,
  name,
  preload: () => preloadFigures(set),
  Model: figureModel(set),
})

export const PIECE_DESIGNS: readonly PieceDesign[] = [
  { id: 'pawn', name: '기본 말', Model: latheModel(PAWN) },
  { id: 'tower', name: '탑', Model: latheModel(TOWER) },
  figureDesign('character', '미니캐릭터', { url: miniCharactersUrl, scale: 1.35, z: -0.07 }),
  figureDesign('cubepet', '큐브펫', { url: cubePetsUrl, scale: 0.5, z: -0.12 }),
]

export const getDesign = (id: string): PieceDesign =>
  PIECE_DESIGNS.find((d) => d.id === id) ?? PIECE_DESIGNS[0]
