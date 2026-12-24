import { synthesize, type SoundName } from './synth'

let context: AudioContext | null = null
const buffers = new Map<SoundName, AudioBuffer>()

function bufferFor(ctx: AudioContext, name: SoundName): AudioBuffer {
  let buffer = buffers.get(name)
  if (!buffer) {
    const samples = synthesize(name, ctx.sampleRate)
    buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate)
    buffer.copyToChannel(samples, 0)
    buffers.set(name, buffer)
  }
  return buffer
}

/** 누른 직후에 불러야 브라우저가 소리를 허락한다. delayMs 뒤에 들린다. */
export async function playSound(name: SoundName, delayMs = 0) {
  try {
    const calledAt = performance.now()
    context ??= new AudioContext()
    // 처음이거나 다른 앱에 다녀온 뒤에는 멈춰 있다.
    if (context.state !== 'running') await context.resume()
    const wait = delayMs - (performance.now() - calledAt)
    // 허락이 늦어 이미 지나간 움직임의 소리는 내지 않는다.
    if (wait < -200) return
    const source = context.createBufferSource()
    source.buffer = bufferFor(context, name)
    // 매번 똑같이 들리지 않게 높낮이를 조금 바꾼다.
    source.playbackRate.value = 0.95 + Math.random() * 0.1
    source.connect(context.destination)
    source.start(context.currentTime + Math.max(0, wait) / 1000)
  } catch {
    // 소리를 못 내는 기기에서도 게임은 계속한다.
  }
}
