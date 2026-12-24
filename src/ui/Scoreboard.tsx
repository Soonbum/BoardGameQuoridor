import { wallsLeft, type GameState } from '../game/engine'
import { inkOn } from '../three/textures'

/** 플레이어별로 남은 벽 개수 */
export function Scoreboard({ game }: { game: GameState }) {
  return (
    <ol className="score" aria-label="남은 벽">
      {game.players.map((p, i) => {
        const rank = game.ranks.indexOf(i)
        return (
          <li key={i} aria-current={(game.phase === 'play' && i === game.turn) || undefined} title={p.name}>
            <span className="coin" style={{ background: p.color, color: inkOn(p.color) }}>{i + 1}</span>
            <span className="name">{p.name}</span>
            {rank >= 0
              ? <span className="rank">{rank + 1}등</span>
              : <span className="count">벽 <b>{wallsLeft(game, i)}</b></span>}
          </li>
        )
      })}
    </ol>
  )
}
