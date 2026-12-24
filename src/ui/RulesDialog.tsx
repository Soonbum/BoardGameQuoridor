import type { Ref } from 'react'

export function RulesDialog({ ref }: { ref: Ref<HTMLDialogElement> }) {
  return (
    <dialog ref={ref} aria-labelledby="rules-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
      <form method="dialog">
        <h2 id="rules-title">규칙</h2>
        <ul>
          <li>맞은편 끝줄에 먼저 닿으면 이깁니다. 내 차례에는 닿아야 할 줄이 내 색으로 칠해집니다.</li>
          <li>차례마다 말을 한 칸 움직이거나 벽을 하나 세웁니다. 벽을 다 쓰면 말만 움직입니다.</li>
          <li>말은 앞뒤와 좌우로만 가고, 벽은 넘지 못합니다.</li>
          <li>바로 옆에 다른 말이 있으면 뛰어넘습니다. 그 뒤가 벽이나 판 끝, 또 다른 말로 막혔으면 그 말의 양옆으로 비켜 갈 수 있습니다.</li>
          <li>벽은 두 칸 길이입니다. 겹치거나 교차할 수 없고, 한번 세우면 옮기지 못합니다.</li>
          <li>누구든 목표까지 가는 길을 완전히 막는 벽은 세울 수 없습니다.</li>
        </ul>
        <h2>벽 세우기</h2>
        <ul>
          <li>&lsquo;벽 세우기&rsquo;를 누르고 판의 홈을 누르면 벽이 미리 보입니다. 끌거나 다른 홈을 눌러 옮기고, 방향은 &lsquo;돌리기&rsquo;로만 바뀝니다.</li>
          <li>&lsquo;여기에 세우기&rsquo;를 눌러야 확정됩니다. 마우스로는 미리 보이는 벽을 한 번 더 눌러도 됩니다.</li>
          <li>키보드: W 벽 세우기, R 돌리기, Enter 확정, Esc 취소</li>
        </ul>
        <h2>시점</h2>
        <ul>
          <li>마우스: 왼쪽 끌기로 회전, 휠로 줌, 오른쪽 끌기로 이동</li>
          <li>터치: 한 손가락으로 회전, 두 손가락으로 줌과 이동</li>
        </ul>
        <button className="primary">닫기</button>
      </form>
    </dialog>
  )
}
