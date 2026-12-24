import {
  DEFAULT_WALLS, MAX_PLAYERS, PLAYER_COUNTS, SIZE,
  type GameState, type PlayerConfig,
} from './engine'

// 같은 주소(github.io)를 쓰는 다른 게임과 섞이지 않게 이름을 붙인다.
const SETTINGS_KEY = 'quoridor:settings:v1'
const GAME_KEY = 'quoridor:game:v1'
const SOUND_KEY = 'quoridor:sound:v1'

export interface Settings {
  playerCount: number
  /** 항상 4명분을 보관해 인원을 줄였다 늘려도 이름과 색이 남는다. */
  players: PlayerConfig[]
}

const DEFAULT_COLORS = ['#d9402f', '#2f7fe0', '#f2b61f', '#8b4fc4']

export const defaultSettings = (): Settings => ({
  playerCount: 2,
  players: DEFAULT_COLORS.map((color, i) => ({
    name: `플레이어 ${i + 1}`, color, design: 'pawn', walls: DEFAULT_WALLS,
  })),
})

type Json = Record<string, unknown>
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const isInt = (v: unknown, min: number, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const isPlayer = (v: unknown): v is PlayerConfig =>
  isObject(v) && typeof v.name === 'string' && isColor(v.color) && typeof v.design === 'string' &&
  isInt(v.walls, 0, DEFAULT_WALLS)
const isCount = (v: unknown): v is number => PLAYER_COUNTS.some((n) => n === v)

export function parseSettings(raw: unknown): Settings {
  const base = defaultSettings()
  if (!isObject(raw)) return base
  const players = Array.isArray(raw.players) ? raw.players : []
  return {
    playerCount: isCount(raw.playerCount) ? raw.playerCount : base.playerCount,
    players: base.players.map((p, i) => (isPlayer(players[i]) ? players[i] : p)),
  }
}

/** 저장본이 망가졌거나 형식이 다르면 null */
export function parseGame(raw: unknown): GameState | null {
  if (!isObject(raw)) return null
  const { players, pawns, walls, ranks } = raw
  if (!Array.isArray(players) || !isCount(players.length) || !players.every(isPlayer)) return null
  const last = players.length - 1
  const inGrid = (v: unknown, max: number) => isObject(v) && isInt(v.row, 0, max) && isInt(v.col, 0, max)
  if (!Array.isArray(ranks) || !ranks.every((r) => isInt(r, 0, last)) || new Set(ranks).size !== ranks.length) return null
  if (!Array.isArray(pawns) || pawns.length !== players.length) return null
  if (!pawns.every((p, i) => (p === null ? ranks.includes(i) : inGrid(p, SIZE - 1)))) return null
  if (!Array.isArray(walls) || walls.length > MAX_PLAYERS * DEFAULT_WALLS) return null
  if (!walls.every((w) => inGrid(w, SIZE - 2) && (w.dir === 'h' || w.dir === 'v') && isInt(w.player, 0, last))) return null
  if (players.some((p, i) => walls.filter((w) => w.player === i).length > p.walls)) return null
  if (!isInt(raw.turn, 0, last) || !['play', 'won', 'over'].includes(raw.phase as string)) return null
  if (raw.phase === 'play' && ranks.includes(raw.turn)) return null
  if (raw.phase !== 'play' && ranks.length === 0) return null
  if (typeof raw.notice !== 'string') return null
  return raw as unknown as GameState
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 사생활 보호 모드 등에서 저장이 막혀도 게임은 계속한다.
  }
}

export const loadSettings = () => parseSettings(read(SETTINGS_KEY))
export const saveSettings = (settings: Settings) => write(SETTINGS_KEY, settings)
export const loadGame = () => parseGame(read(GAME_KEY))
export const saveGame = (game: GameState) => write(GAME_KEY, game)
/** 끈 적이 없으면 켜져 있다. */
export const loadSound = () => read(SOUND_KEY) !== false
export const saveSound = (on: boolean) => write(SOUND_KEY, on)
