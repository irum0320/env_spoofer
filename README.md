# EnvSpoofer v2.4 (Chrome Extension MV3)

GPS 위치(직접 지정·저장 + 구글 지도 선택)·시간대, 접속 기기(2026 최신 모델명·Client Hints·WebGL GPU·터치/미디어쿼리·모바일 해상도 창), 네트워크 환경(실제 속도 제한·오프라인 차단·프록시·WebRTC IP 보호), 도메인별 제외를 지원하는 크롬 확장 프로그램입니다.

## 주요 기능

- **⭐ 내 저장 위치 & 🛡️ 사이트별 제외**: 구글 지도 선택기나 좌표 입력으로 원하는 위치에 이름을 붙여 저장하고, 팝업 상단 즐겨찾기 바에서 원클릭 전환 (현재 사이트만 위장 제외 가능)

1. **📍 GPS 위치 · 구글 지도 선택 · 시간대 · 언어**
   - **구글 지도 정밀 위치 선택기 (`map-picker.html`)**: Google 일반지도 / 위성지도 / OpenStreetMap 타일, 장소 검색, 구글 지도 URL 붙여넣기, 클릭 핀 지정 + 바로 즐겨찾기 저장
   - **열린 구글 지도 탭 좌표 원클릭 가져오기** + 사용자 지정 저장 위치 관리(추가/선택/삭제)
   - `navigator.geolocation.getCurrentPosition` / `watchPosition` / `navigator.permissions` 위장
   - 고도(`altitude`), 이동 속도(`speed` m/s), 방향(`heading`), 미세 흔들림(`jitter`) 및 실시간 이동 시뮬레이션
   - **시간대(Timezone) 자동 위장**: `Intl.DateTimeFormat`, `Date.prototype.getTimezoneOffset()`, `Date` 로컬 메서드까지 서머타임(DST) 포함 자동 위장
   - **언어(Locale) 위장(선택)**: `navigator.language`, `navigator.languages`, HTTP `Accept-Language` 헤더 동시 변경

2. **📱 접속 기기 · 실제 모델명 · WebGL GPU · 모바일 판별**
   - 2026 최신 기기 프리셋: iPhone 18 Pro / 18 Pro Max / 17 Pro (`iOS 27.3` Safari & Chrome), iPad Pro M4 (`iPadOS 27.3`), Galaxy S26 Ultra (`SM-S948N`, Android 16), Galaxy S25 Ultra (`SM-S938N`, 삼성 인터넷), Windows 11, macOS Tahoe 26, Linux Ubuntu
   - `sessionStorage` 동기 캐시로 새로고침 시 `0ms` 시점부터 즉시 위장
   - HTTP 헤더(`User-Agent`, `Sec-CH-UA*`) + JS `navigator` + `'ontouchstart' in window` + `navigator.standalone` + `matchMedia('(pointer: coarse)')` + `screen` / `DPR` + **WebGL GPU** 일괄 위장

3. **🌐 네트워크 · 실제 스로틀링 · 오프라인 차단 · 프록시 · WebRTC 보호**
   - `navigator.connection` (`type`, `effectiveType`, `downlink`, `rtt`, `saveData`) 및 `navigator.onLine` 위장
   - **실제 통신 지연/속도 제한**: `fetch()` 및 `XMLHttpRequest`에 RTT 지연시간과 다운로드 대역폭(Mbps) 스트림 스로틀링 실제 적용
   - **오프라인 시 실제 요청 차단**: 오프라인 모드 시 `declarativeNetRequest`로 `http/https/ws/wss` 요청 실제 차단
   - **프록시 서버 우회 (`chrome.proxy`)**: HTTP / HTTPS / SOCKS4 / SOCKS5 프록시로 실제 IP 변경 + **WebRTC 실제 IP 유출 방지** + **현재 공인 IP 확인 버튼**

## 크롬에 설치하는 방법

1. Chrome 주소창에 `chrome://extensions` 입력 후 이동
2. 우측 상단 **개발자 모드(Developer mode)** 활성화
3. 좌측 상단 **압축해제된 확장 프로그램을 로드합니다(Load unpacked)** 클릭
4. 이 프로젝트 폴더 선택
5. 브라우저 툴바에서 **EnvSpoofer** 아이콘을 클릭하여 사용 (`test.html`로 동작 확인 가능)
