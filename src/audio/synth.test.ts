import { expect, it } from 'vitest'
import { synthesize, type SoundName } from './synth'

it.each<SoundName>(['lift', 'step', 'wall'])('%s: 찢어지지 않고 들리며, 끝에서 0으로 잦아든다', (name) => {
  const samples = synthesize(name, 48000)
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  expect(samples.every(Number.isFinite)).toBe(true)
  expect(peak).toBeGreaterThan(0.2)
  expect(peak).toBeLessThanOrEqual(1)
  expect(Math.abs(samples[0])).toBeLessThan(0.01)
  expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.001)
})
