# cal/ : 업무 캘린더 연동 파일 (지우거나 옮기지 마세요)

이 폴더는 김준범 교수님의 업무 캘린더(claude.ai 아티팩트, 비공개)와 이 저장소를 잇는 파일입니다. "학과 행정 및 세부 스케줄" 프로젝트의 예약 작업이 매일 12:00(KST)에 고칩니다.

## work.ics
- 네이버 캘린더가 https://bokjiman.github.io/airlab/cal/work.ics 를 URL 구독 중입니다. 경로나 파일명을 바꾸면 구독이 끊깁니다.
- `make_ics.js`가 업무 캘린더의 본인 할 일로 만듭니다. 손으로 고치지 마세요. 다음 갱신 때 덮어써집니다.

## Research Tracker 반영 (업무 캘린더 → research.html, 한 방향)
- `sync_tracker.js`가 업무 캘린더 항목 중 `rt` 필드가 있는 것만 research.html 의 `/*DATA-START*/ … /*DATA-END*/` 데이터에 사건(events)으로 더합니다.
- 더하기만 합니다. 트래커에서 고치거나 지운 내용은 되돌리지 않고, 같은 종류·학술지·날짜의 사건이 있으면 다시 넣지 않습니다.
- 사건을 새로 넣을 때만 `stage`·`round`를 바꿉니다. index.html 의 Publications 목록은 건드리지 않으니, 게재확정·게재처럼 홈페이지 목록에 영향을 주는 변화는 홈페이지 쪽에서 따로 반영합니다.
- 트래커에서 논문 `id`를 바꾸면 업무 캘린더의 `rt.id`도 같이 바꿔야 합니다.
- 커밋 메시지는 "Research Tracker: 업무 캘린더에서 … 반영" 으로 시작합니다.
