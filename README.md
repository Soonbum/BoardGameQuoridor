# 쿼리도 (BoardGameQuoridor)

three.js와 React로 만든 3D 쿼리도입니다. 한 기기에서 2명, 3명, 4명이 돌아가며 둡니다.

## 실행

Node.js 22 이상이 필요합니다.

```bash
npm install
npm run dev      # 개발 서버
npm test         # 규칙·저장 테스트
npm run build    # dist/에 정적 파일 생성
```

## 배포

`main`에 올라간 코드는 테스트와 빌드를 통과하면 GitHub Actions가 <https://soonbum.github.io/BoardGameQuoridor/>에 배포합니다.
처음 한 번은 저장소 Settings → Pages → Source를 **GitHub Actions**로 바꿔야 합니다.

## 기능

- 플레이어 2명, 3명, 4명
- 벽(차단용 보드)은 한 사람당 10개가 기본이고, 플레이어별로 0개까지 줄여 핸디캡을 줄 수 있습니다.
- 플레이어별 이름, 말 색, 말 모양(기본 말·탑·미니캐릭터·큐브펫)
- 벽은 미리 놓아 보고 끌어서 옮기거나 돌린 뒤 확정합니다.
- 시점 회전·줌·이동 (마우스, 터치)
- 말이 움직일 때와 벽을 세울 때 효과음 (끄기 가능, 음원 파일 없이 `src/audio/synth.ts`에서 합성)
- 설정과 진행 중인 게임을 local storage에 자동 저장
- 세로·가로 화면에 맞춰 벽 보관대 배치 변경

## 적용한 규칙

[Gigamic 공식 규칙](https://export.gigamic.com/wp-content/uploads/2021/01/INS-RULES-QUORIDOR_10-2016.pdf)을 바탕으로, 다르거나 정해지지 않은 부분은 다음과 같이 정했습니다.

- 벽은 인원수와 상관없이 한 사람당 10개가 기본입니다. 공식 규칙은 4명일 때 5개씩입니다.
- 3명은 공식 규칙에 없습니다. 아래, 왼쪽, 위에서 출발하고 각자 맞은편으로 갑니다.
- 1번 플레이어부터 시계 방향으로 둡니다.
- 붙어 있는 말을 뛰어넘을 때 그 뒤가 벽이면 양옆으로 비켜 갑니다. 뒤가 판 끝이거나 다른 말일 때도 같습니다.
- 길이 막혔는지 볼 때 다른 말은 무시하고 벽만 봅니다.
- 말도 벽도 둘 수 없으면 차례를 넘깁니다.
- 3명, 4명이면 1등이 나온 뒤 남은 순위를 이어서 가릴 수 있습니다. 도착한 말은 판에서 내려옵니다.

## 구조

| 경로 | 내용 |
| --- | --- |
| `src/game/engine.ts` | 게임 규칙 (화면과 무관한 순수 함수) |
| `src/game/storage.ts` | local storage 저장과 검증 |
| `src/game/useGame.ts` | 규칙과 화면 연결 |
| `src/audio/` | 효과음 합성과 재생 |
| `src/three/` | 3D 화면 |
| `src/three/pieceDesigns.tsx` | 말 디자인 목록 |
| `src/ui/` | 설정, 점수판, 조작 화면 |

## 말 디자인 추가하기

`src/three/pieceDesigns.tsx`의 `PIECE_DESIGNS`에 항목을 추가하면 설정 화면에 바로 나타납니다.
미니캐릭터와 큐브펫은 [Kenney](https://www.kenney.nl)의 Mini Characters 2.0과 Cube Pets 3.0(모두 CC0)이며, `src/assets/`의 GLB는 [BoardGameYut](https://github.com/Soonbum/BoardGameYut)의 `scripts/bake-figures.mjs`로 만든 것입니다.
