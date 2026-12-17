# EnvSpoofer v3.0 (Chrome Extension MV3)

GPS 위치(직접 지정·저장 + 구글 지도 선택)·시간대, 접속 기기(2026 최신 모델명·Client Hints·WebGL GPU·배터리·다크모드·모바일 해상도 창), 네트워크(실제 속도 제한·오프라인 차단·프록시·WebRTC IP 보호), 통합 프로필 및 화이트리스트 모드를 지원하는 크롬 확장 프로그램입니다.

## 주요 기능

1. **📍 GPS 위치 · 구글 지도 선택 · 저장 위치 · 시간대 · 언어**
   - **구글 지도 정밀 위치 선택기 (`map-picker.html`)**: Google 일반지도 / 위성지도 / OpenStreetMap 타일, 장소 검색, 구글 지도 URL 붙여넣기, 클릭 핀 지정 + 바로 즐겨찾기 저장
   - **내 저장 위치**: 자주 쓰는 좌표를 이름 붙여 저장·삭제하고 팝업 상단 즐겨찾기 바에서 원클릭 전환
   - `navigator.geolocation` + 고도(`altitude`)·이동 속도(`speed`)·방향(`heading`)·미세 흔들림(`jitter`) + **시간대(Timezone, DST 자동)** & **언어(`Accept-Language`)** 연동

2. **📱 접속 기기 · 실제 모델명 · WebGL GPU · 배터리 · 다크모드**
   - 2026 최신 프리셋: iPhone 18 Pro / 18 Pro Max / 17 Pro (`iOS 27.3` Safari & Chrome), iPad Pro M4 (`iPadOS 27.3`), Galaxy S26 Ultra (`SM-S948N`, Android 16), Galaxy S25 Ultra (`SM-S938N`, 삼성 인터넷), Windows 11, macOS Tahoe 26, Linux Ubuntu
   - **🔋 `navigator.getBattery()` 위장**: iPhone / macOS Safari / Firefox는 실제처럼 `undefined`로 숨기고, Android/Chrome 기기는 지정한 잔량(%)·충전 상태로 응답
   - **🌗 `prefers-color-scheme` 강제**: 다크모드 / 라이트모드 / 브라우저 기본 선택
   - **📱 기기 해상도 창 열기**: 현재 페이지를 선택한 기기의 CSS 논리 해상도 크기의 크롬 창으로 즉시 오픈

3. **🌐 네트워크 · 실제 스로틀링 · 오프라인 차단 · 프록시 · WebRTC 보호**
   - `navigator.connection` (`wifi`, `cellular`, `ethernet`, `4g`/`3g`/`2g`, `downlink`, `rtt`, `saveData`) 및 `navigator.onLine`
   - 실제 `fetch()` / `XMLHttpRequest` RTT 지연 및 다운로드 대역폭 스로틀링 + 오프라인 시 `declarativeNetRequest` 실제 차단
   - HTTP / HTTPS / SOCKS4 / SOCKS5 프록시 우회 + **WebRTC IP 유출 방지** + **현재 공인 IP 확인**

4. **📦 통합 프로필 · 화이트리스트 · JSON 백업 · 단축키**
   - **통합 프로필 저장**: GPS + 기기 + 네트워크 + 프록시 전체 설정을 세트로 저장하고 원클릭 전환
   - **화이트리스트 / 제외 목록 전환**: 전체 사이트 적용(특정 사이트 제외) 또는 **지정한 사이트에서만 작동(화이트리스트)** 선택
   - **JSON 내보내기 / 불러오기**, **변경 시 자동 새로고침**, **단축키 `Alt + Shift + E`**(전체 위장 ON/OFF 토글 + 직전 상태 복원)

## 크롬에 설치 및 업데이트 방법

1. Chrome 주소창에 `chrome://extensions` 입력 후 이동
2. 우측 상단 **개발자 모드(Developer mode)** 활성화
3. 처음 설치 시 **압축해제된 확장 프로그램을 로드합니다** 클릭 후 프로젝트 폴더 선택 (이미 설치했다면 확장 카드의 **새로고침 ↻** 클릭)
4. [test.html](test.html)을 열어 GPS · 시간대 · 모델명 · WebGL GPU · 배터리 · 테마 · 네트워크를 한눈에 확인 가능
