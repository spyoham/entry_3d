# 멀티터치 시연

작품의 원리와 쓰는 법은 루트의 `멀티터치 시연 v1.0 설명서.md`.

- `main.js` 코드(EJS), `work.mjs` 오브젝트, `build.mjs` → `../../멀티터치 시연 v1.0.ent`. 빌더는 `entry-ai-kit/tools`(따로 된 저장소 spyoham/entry-ai-kit)를 씁니다.
- `art.mjs` → `img/`, `sounds.mjs` → `snd/`(mp3, ffmpeg 필요). 그림·소리를 바꿨을 때만.
- 시험: `node test/touch.mjs panel | chord | pong | editor | slow`. 앞의 넷은 동시에 돌려도 되고, `slow`(속도)는 혼자 돌립니다. 실제 playentry.org의 재생 화면에 파일을 불러와 터치 이벤트를 넣습니다(로그인·저장 없음). 화면은 `test/shots/`.

시험을 고칠 때:

- CDP `Input.dispatchTouchEvent`의 `touchEnd`에는 **뗀 손가락**을 적습니다. 남은 손가락을 적으면 그것들이 떼어지고, `touchMove`에서 빼는 것으로는 아무 일도 없습니다.
- 재생 화면(iframe)만 따로 열 때 창이 낮으면 조작 막대가 무대 아래를 덮습니다. 작품 페이지가 이 폰에서 주는 크기는 658 × 421.
- 만들기 화면은 첫 방문 안내(`tooltipGuide`)가 무대를 덮습니다.
