import { useEffect } from 'react'
import { DEFAULT_WALLS, PLAYER_COUNTS, type PlayerConfig } from '../game/engine'
import type { Settings } from '../game/storage'
import { getDesign, PIECE_DESIGNS } from '../three/pieceDesigns'
import { inkOn } from '../three/textures'

interface Props {
  settings: Settings
  onChange: (settings: Settings) => void
  onStart: () => void
  onResume?: () => void
}

export function SetupScreen({ settings, onChange, onStart, onResume }: Props) {
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })
  const setPlayer = (index: number, patch: Partial<PlayerConfig>) =>
    set({ players: settings.players.map((p, i) => (i === index ? { ...p, ...patch } : p)) })
  const active = settings.players.slice(0, settings.playerCount)
  const designIds = active.map((p) => p.design).join()
  useEffect(() => {
    for (const id of designIds.split(',')) getDesign(id).preload?.()
  }, [designIds])
  const sameColor = (color: string) => active.filter((p) => p.color.toLowerCase() === color.toLowerCase()).length > 1

  return (
    <main className="setup">
      <header>
        <h1>쿼리도</h1>
        <p>벽으로 길을 막으며 맞은편에 먼저 닿으세요. 한 기기에서 돌아가며 둡니다.</p>
      </header>

      {onResume && (
        <section className="resume">
          <p>진행 중인 게임이 있습니다. 새로 시작하면 사라집니다.</p>
          <button type="button" onClick={onResume}>이어하기</button>
        </section>
      )}

      <section>
        <fieldset className="count">
          <legend>플레이어 수</legend>
          {PLAYER_COUNTS.map((n) => (
            <label key={n}>
              <input type="radio" name="count" checked={settings.playerCount === n} onChange={() => set({ playerCount: n })} />
              <span>{n}명</span>
            </label>
          ))}
        </fieldset>
      </section>

      <section>
        <h2>플레이어와 벽</h2>
        <p className="hint">벽은 한 사람당 {DEFAULT_WALLS}개가 기본입니다. 잘하는 사람의 벽을 줄여 핸디캡을 줄 수 있습니다.</p>
        <ol className="players">
          {active.map((p, i) => (
            <li key={i}>
              <label className="swatch" style={{ background: p.color, color: inkOn(p.color) }}>
                {i + 1}
                <input type="color" aria-label={`${i + 1}번 말 색`} value={p.color} onChange={(e) => setPlayer(i, { color: e.target.value })} />
              </label>
              <input
                type="text"
                aria-label={`${i + 1}번 이름`}
                value={p.name}
                maxLength={12}
                placeholder={`플레이어 ${i + 1}`}
                onChange={(e) => setPlayer(i, { name: e.target.value })}
              />
              <select aria-label={`${i + 1}번 말 모양`} value={getDesign(p.design).id} onChange={(e) => setPlayer(i, { design: e.target.value })}>
                {PIECE_DESIGNS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <div className="walls" role="group" aria-label={`${i + 1}번 벽 개수`}>
                <span>벽</span>
                <button type="button" aria-label="벽 줄이기" disabled={p.walls <= 0} onClick={() => setPlayer(i, { walls: p.walls - 1 })}>−</button>
                <output>{p.walls}개</output>
                <button type="button" aria-label="벽 늘리기" disabled={p.walls >= DEFAULT_WALLS} onClick={() => setPlayer(i, { walls: p.walls + 1 })}>+</button>
              </div>
              {sameColor(p.color) && <small>같은 색을 쓰는 플레이어가 있습니다.</small>}
            </li>
          ))}
        </ol>
      </section>

      <div className="start">
        <button type="button" className="primary" onClick={onStart}>게임 시작</button>
      </div>
    </main>
  )
}
