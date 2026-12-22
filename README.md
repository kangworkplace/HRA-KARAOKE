# HRA 송년회 노래방 가사 영상

HRA 20기 송년회 무대(칵테일 사랑, A Million Dreams)용 노래방식 가사 영상 도구입니다.
원본 작업은 HRA-HAPPY-YEAR 저장소의 `송년회 리얼/karaoke` 브랜치 `karaoke-lyrics-video`에 있습니다.

## 출연자용
- 주소: https://kangworkplace.github.io/HRA-KARAOKE/
- 노래를 고르고, 노래를 들으며 가사가 시작될 때마다 큰 버튼을 누른 뒤 "결과 보내기"로 카톡에 보내 주세요.
- 블루투스 이어폰 말고 휴대폰 스피커나 유선 이어폰으로 해 주세요.

## 운영자용
- 받은 결과(JSON)를 `karaoke/timings/<곡id>.json`에 저장합니다. (`cocktail`, `million`)
- 미리보기: `node karaoke/serve.js` → http://localhost:5180/karaoke/index.html?song=cocktail
- 녹화: `…index.html?song=cocktail&record=1` (녹화 중엔 그 탭을 계속 띄워 두기)
