import { CanvasTexture, SRGBColorSpace } from 'three'

const FONT = `"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif`

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** 배경색 위에서 읽히는 글자색 */
export function inkOn(color: string): string {
  const n = parseInt(color.slice(1), 16)
  const luma = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)
  return luma > 150 ? '#1d2329' : '#ffffff'
}

const labelTexture = (color: string, label: string, size: number, y: number) =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 128, 128)
    ctx.fillStyle = inkOn(color)
    ctx.font = `800 ${size}px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, 64, y)
  })

/** 위에서 본 말의 색과 플레이어 번호 */
export const pieceFaceTexture = (color: string, label: string) => labelTexture(color, label, 46, 67)

/** 모델을 세우는 받침 윗면. 모델에 가리지 않게 번호를 앞쪽에 적는다. */
export const figureBaseTexture = (color: string, label: string) => labelTexture(color, label, 34, 108)

/** 벽 보관대 이름표 */
export const nameTexture = (name: string) =>
  canvasTexture(320, 100, (ctx) => {
    ctx.fillStyle = '#f6eedc'
    ctx.font = `700 50px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(name, 160, 53, 308)
  })
