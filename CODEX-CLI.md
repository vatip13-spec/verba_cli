# 베르바 Codex CLI · 0.6.148-cli.1

- 수정일: 2026-11-26
- 원본: 담은(foreverharibo-boop)의 https://github.com/foreverharibo-boop/verba
- 원본 버전: 0.6.148, 커밋 `5d0e255b2d5208687542e2ecf41f1f702229f3b0`
- CLI 기능 출처: https://github.com/vatip13-spec/verba_cli 의 `f6ede57f26ad1293d8a55a50d1245402cd3fb324`
- 원본 최신 코드에 CLI 연결, 모델·리즈닝 선택과 필요한 서버 전달만 추가했습니다.
- 라이선스: AGPL-3.0-only. 원작자 고지는 NOTICE와 LICENSE를 참고하세요.

## 설치·업데이트

1. SillyTavern을 실행하는 환경의 같은 계정에서 Codex CLI 설치와 `codex login`을 완료합니다.
2. SillyTavern을 종료합니다. 기존 베르바 확장과 `plugins/verba-server`를 백업할 경우, 확장·플러그인 경로 밖에 보관하세요.
3. 압축파일의 `verba_cli` 내용으로 기존 베르바 CLI 확장 폴더를 교체합니다. 신규 설치는 `data/default-user/extensions/verba_cli`에 둡니다. 별도 사용자·데이터 경로를 쓰면 해당 계정의 확장 폴더를 사용하세요. 같은 베르바가 두 폴더에서 중복 로드되지 않게 합니다.
4. 압축파일의 `verba_cli/server-plugin` 내용으로 `SillyTavern/plugins/verba-server`를 교체합니다. 최종 경로는 `plugins/verba-server/index.cjs`입니다. **확장과 서버 플러그인 둘 다 이번 버전으로 교체해야 합니다.**
5. `config.yaml`에서 `enableServerPlugins: true`를 확인하고 SillyTavern을 재시작한 뒤 브라우저를 새로고침합니다.

이 ZIP은 수동 설치용입니다. 원본의 `install-server.sh`와 SERVER.md의 원본 자동 설치 경로는 CLI가 없는 원본 서버를 내려받으므로 이번 ZIP 설치에는 사용하지 마세요. 기존 서버 폴더가 Git 자동 업데이트 대상이면, 자동 업데이트로 CLI 파일이 덮어써지지 않도록 이번 ZIP의 `server-plugin` 폴더로 교체하세요.

Codex 실행 파일을 찾지 못하면 `VERBA_CODEX_EXECUTABLE`에 서버 환경의 실행 파일 경로를 지정할 수 있습니다. Windows에서는 `codex.exe` 또는 Codex의 Node 실행 파일 자동 탐색을 지원합니다.

## 사용

1. 베르바 설정 → 번역 엔진·연결 프로필 → **Codex CLI 사용**을 켭니다.
2. Codex에서 제공하는 **GPT 모델**과 **리즈닝 강도**를 선택합니다.
3. **현재 AI 연결 테스트**를 누르고 테스트 번역문을 확인합니다.
4. 기존 입력·출력 번역과 선택 재번역 버튼을 사용합니다. CLI를 끄면 저장된 기존 엔진·프로필을 다시 사용합니다.

CLI는 브라우저 번역 모드에서도 SillyTavern 서버에서 실행됩니다. 서버 번역 모드도 지원합니다. 최신 원본의 시간 경과에 따른 자동 중단 제거와 사용자 취소 처리, 원문 병기·display_text 저장, 번역 프롬프트 및 기본 설정을 유지했습니다.

## 검증

- CLI 관련 검증 9개 통과: 브라우저·재생성 엔진 전달, 모델 목록, 입력·모델·리즈닝 인수, 취소, 잘못된 설정 거부, 서버 CLI/프로필 분기.
- 관련 기존 회귀 검증 64개 통과: 원문 병기, 취소·대기, 토큰 설정, 연결·서버 작업 등.
- 전체 기존 테스트: 수정 전과 수정 후 모두 1,019개 중 980개 통과, 39개 실패. 실패 항목은 정확히 동일하며 새 실패는 없습니다. 기존 실패를 고치기 위한 번역 로직 변경은 하지 않았습니다.
- CLI 프로세스 검증은 모의 실행 파일을 사용했습니다. 실제 로그인된 계정의 모델 응답과 SillyTavern 화면에서의 최종 사용 확인은 설치 후 연결 테스트로 진행하세요.
