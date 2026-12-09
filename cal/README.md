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

## 등재지가 아닌 기관 간행물 (2026-12-09 교수님 지시)
- 『충북학』(충북학연구소) 논문은 공식 등재지가 아니므로 『충북사회서비스연구』(충청북도사회서비스원) 논문과 똑같이 처리합니다.
- 홈페이지 index.html 의 PUB_DATA 에서는 `status:"informal"`(비공식 실적, Other Articles)로 둡니다. All과 전체 편수에는 넣고 SSCI/KCI 수에는 넣지 않습니다. 소식(News)에 올릴 때는 제목을 "New Publication (비공식)"으로 씁니다.
- Research Tracker 에서는 등재 구분을 "기타"로 두고 round 에 "비공식"을 붙입니다.
- 『충북학』 제28집은 2026-12-20 발행 예정입니다. 발행되면 PUB_DATA 의 reviewStage 를 "Published"로, citation 의 "(in press)"를 연도로 바꿉니다.

## 아직 홈페이지 첫 화면에 올리지 않는 논문 (2026-12-09 교수님 지시)
- 『사회복지연구』 고립은둔 중장년 논문(박규범, 김준범, 이재은)은 최종 게재 전이라 index.html 의 Publications·소식에 넣지 않습니다. Research Tracker 에만 게재확정으로 있습니다. 최종 게재가 확정되면 교수님이 따로 말씀하십니다.
