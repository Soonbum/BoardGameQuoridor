/** 나무 소리를 계산으로 만든다. 음원 파일이 없어 내려받을 것도, 라이선스도 없다. */
export type SoundName = 'lift' | 'step' | 'wall'

interface Knock {
  /** 시작 시각(초) */
  at: number
  /** 두드린 물체의 울림: [진동수(Hz), 크기, 잦아드는 시간(초)] */
  modes: ReadonlyArray<readonly [number, number, number]>
  /** 부딪치는 순간의 거친 소리 */
  click: number
}

const SOUNDS: Record<SoundName, { length: number; gain: number; knocks: readonly Knock[] }> = {
  // 말을 집어 들 때: 짧고 가볍게
  lift: { length: 0.09, gain: 0.28, knocks: [{ at: 0, modes: [[1450, 0.6, 0.012], [2300, 0.3, 0.008]], click: 0.25 }] },
  // 말이 나무 칸에 놓일 때
  step: { length: 0.28, gain: 0.8, knocks: [{ at: 0, modes: [[430, 1, 0.045], [905, 0.55, 0.028], [1720, 0.3, 0.014]], click: 0.5 }] },
  // 벽이 홈에 닿고 이어서 바닥까지 끼워질 때
  wall: {
    length: 0.42,
    gain: 0.95,
    knocks: [
      { at: 0, modes: [[620, 0.5, 0.025], [1310, 0.35, 0.016]], click: 0.55 },
      { at: 0.065, modes: [[175, 1, 0.08], [345, 0.7, 0.055], [760, 0.35, 0.025]], click: 0.6 },
    ],
  },
}

export function synthesize(name: SoundName, sampleRate: number): Float32Array<ArrayBuffer> {
  const { length, gain, knocks } = SOUNDS[name]
  const out = new Float32Array(Math.ceil(length * sampleRate))
  // 늘 같은 소리가 나도록 난수도 고정한다.
  let seed = 1
  for (const { at, modes, click } of knocks) {
    let smooth = 0
    for (let i = Math.floor(at * sampleRate); i < out.length; i++) {
      const t = i / sampleRate - at
      seed = (seed * 16807) % 2147483647
      smooth += ((seed / 1073741823.5 - 1) - smooth) * 0.35
      // 1ms에 걸쳐 커지게 해 '틱' 하는 잡음을 막는다.
      let v = smooth * click * Math.exp(-t / 0.006)
      for (const [hz, level, decay] of modes) v += Math.sin(2 * Math.PI * hz * t) * level * Math.exp(-t / decay)
      out[i] += v * Math.min(1, t / 0.001)
    }
  }
  let peak = 0
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  const fade = Math.floor(0.01 * sampleRate)
  for (let i = 0; i < out.length; i++) out[i] *= (gain / peak) * Math.min(1, (out.length - 1 - i) / fade)
  return out
}
