import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { playSound } from '../audio/player'
import { pawnMoves, wallProblem, wallsLeft, type GameState, type Slot, type WallProblem } from '../game/engine'
import { useGame } from '../game/useGame'
import { loadSound, saveSound } from '../game/storage'
import { Scene } from '../three/Scene'
import { inkOn } from '../three/textures'
import { RulesDialog } from './RulesDialog'
import { Scoreboard } from './Scoreboard'

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed
      ? <p className="no-webgl">이 브라우저에서 3D 화면을 열지 못했습니다. WebGL을 켜거나 다른 브라우저로 열어 주세요. 진행 중인 게임은 저장되어 있습니다.</p>
      : this.props.children
  }
}

const PROBLEMS: Record<WallProblem, string> = {
  'none-left': '남은 벽이 없습니다.',
  overlap: '이미 있는 벽과 겹치거나 교차합니다.',
  'closes-path': '누군가의 길이 완전히 막혀서 세울 수 없습니다.',
}

interface Props {
  initial: GameState
  onExit: () => void
  onRestart: () => void
}

export function GameScreen({ initial, onExit, onRestart }: Props) {
  const [sound, setSound] = useState(loadSound)
  const { game, moving, move, build, playOn } = useGame(initial, sound)
  const [walling, setWalling] = useState(false)
  const [spot, setSpot] = useState<Slot | null>(null)
  // 벽 방향은 돌리기로만 바뀌고, 자리를 옮기거나 새 벽을 꺼내도 그대로다.
  const [dir, setDir] = useState<Slot['dir']>('h')
  const slot = spot && { ...spot, dir }
  const [resetKey, setResetKey] = useState(0)
  const rules = useRef<HTMLDialogElement>(null)

  const player = game.players[game.turn]
  const left = wallsLeft(game, game.turn)
  const active = game.phase === 'play' && !moving
  const finished = game.phase !== 'play' && !moving
  const problem = slot && active ? wallProblem(game, slot) : null
  const canBuild = active && slot !== null && !problem

  const toggleSound = () => {
    setSound(!sound)
    saveSound(!sound)
    // 켰을 때는 소리가 나는지 바로 들려준다.
    if (!sound) playSound('step')
  }
  const startWall = () => { if (active && left > 0) setWalling(true) }
  const cancelWall = () => {
    setWalling(false)
    setSpot(null)
  }
  const rotate = () => setDir((d) => (d === 'h' ? 'v' : 'h'))
  const confirm = () => {
    if (!canBuild) return
    build(slot)
    cancelWall()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (rules.current?.open || e.ctrlKey || e.metaKey || e.altKey) return
      // 한글 입력 상태에서도 되도록 글자가 아니라 자판 위치로 본다.
      if (e.code === 'KeyW') startWall()
      else if (!walling) return
      else if (e.code === 'KeyR') rotate()
      else if (e.code === 'Escape') cancelWall()
      // 버튼에 초점이 있으면 Enter는 그 버튼의 것이다.
      else if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) confirm()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const hint = () => {
    if (game.notice) return game.notice
    if (left === 0) return '벽을 다 썼습니다. 밝은 원을 눌러 말을 움직이세요.'
    if (pawnMoves(game).length === 0) return '말이 갈 곳이 없습니다. 벽을 세우세요.'
    return '밝은 원을 눌러 말을 움직이거나, 벽을 세우세요.'
  }
  const wallHint = !slot
    ? '벽을 세울 홈을 누르세요.'
    : problem ? PROBLEMS[problem] : '벽을 끌어 옮기거나 돌릴 수 있습니다.'

  return (
    <div className="game">
      <header className="top">
        <Scoreboard game={game} />
        <nav>
          <button type="button" onClick={() => setResetKey((k) => k + 1)}>시점 초기화</button>
          <button type="button" onClick={toggleSound}>{sound ? '소리 끄기' : '소리 켜기'}</button>
          <button type="button" onClick={() => rules.current?.showModal()}>규칙</button>
          <button type="button" onClick={onExit}>나가기</button>
        </nav>
      </header>

      <div className="stage">
        <SceneBoundary>
          <Scene
            game={game}
            active={active}
            walling={walling}
            slot={slot}
            dir={dir}
            resetKey={resetKey}
            onSlot={setSpot}
            onMove={move}
            onBuild={confirm}
          />
        </SceneBoundary>
      </div>

      <footer className="panel">
        {finished ? (
          <div className="result">
            <h2>{game.players[game.ranks[0]].name} 승리!</h2>
            {game.phase === 'over' && game.ranks.length > 2 && (
              <ol>{game.ranks.map((i) => <li key={i}>{game.players[i].name}</li>)}</ol>
            )}
            <div className="buttons">
              {game.phase === 'won' && <button type="button" className="primary" onClick={playOn}>남은 순위 가리기</button>}
              <button type="button" className={game.phase === 'over' ? 'primary' : ''} onClick={onRestart}>같은 설정으로 다시</button>
              <button type="button" onClick={onExit}>설정 바꾸기</button>
            </div>
          </div>
        ) : (
          <>
            <div className="turn">
              <span className="coin" style={{ background: player.color, color: inkOn(player.color) }}>{game.turn + 1}</span>
              <strong>{player.name} 차례</strong>
            </div>
            <p className="notice" data-problem={(walling && problem !== null) || undefined} aria-live="polite">
              {walling ? wallHint : hint()}
            </p>
            <div className="actions">
              {walling ? (
                <>
                  <button type="button" onClick={cancelWall}>취소</button>
                  <button type="button" disabled={!slot} onClick={rotate}>돌리기</button>
                  <button type="button" className="primary" disabled={!canBuild} onClick={confirm}>여기에 세우기</button>
                </>
              ) : (
                <button type="button" className="primary" disabled={!active || left === 0} onClick={startWall}>
                  벽 세우기 ({left}개 남음)
                </button>
              )}
            </div>
          </>
        )}
      </footer>
      <RulesDialog ref={rules} />
    </div>
  )
}
