# 바로엑셀 MVP

사진과 PDF 속 표를 브라우저에서 인식해 XLSX·CSV로 변환하는 GitHub Pages용 정적 웹사이트입니다.

## 현재 기능

- JPG, PNG, WEBP 이미지 업로드
- PDF 앞쪽 최대 5페이지 처리
- 한국어·영어 OCR
- 행·열 자동 추정
- 표 미리보기와 셀 직접 수정
- XLSX·CSV 다운로드
- 모바일 반응형 화면
- 파일을 자체 서버로 전송하지 않는 브라우저 처리 방식

## 파일 구성

- `index.html`: 메인 페이지
- `styles.css`: 전체 디자인
- `app.js`: PDF 렌더링, OCR, 표 추정, 엑셀 다운로드
- `privacy.html`: 개인정보 처리 안내 초안
- `.nojekyll`: GitHub Pages에서 Jekyll 처리를 끄는 파일

## GitHub Pages 배포

1. GitHub에서 새 공개 저장소를 만듭니다. 추천 저장소 이름은 `baroexcel`입니다.
2. 이 폴더의 파일을 저장소 최상위에 업로드합니다.
3. 저장소의 `Settings` → `Pages`로 이동합니다.
4. `Build and deployment`에서 `Deploy from a branch`를 선택합니다.
5. 브랜치는 `main`, 폴더는 `/(root)`를 선택한 뒤 저장합니다.
6. 배포가 끝나면 `https://trier442.github.io/baroexcel/`에서 확인합니다.

## 공개 전 반드시 교체할 항목

- `contact@example.com`을 실제 문의 이메일로 교체
- 광고를 사용할 경우 각 HTML `<head>`의 광고 주석 위치에 공통 광고 스크립트 삽입
- 실제 도메인을 구입한 뒤 GitHub Pages 사용자 지정 도메인 연결
- 서비스명과 상표 중복 확인
- 개인정보 처리 안내를 실제 운영 방식에 맞게 수정

## 현재 한계

브라우저 OCR을 사용하므로 다음 문서에서는 정확도가 떨어질 수 있습니다.

- 병합 셀이 많은 복잡한 표
- 표 선이 없고 열 간격이 좁은 문서
- 흐릿하거나 기울어진 사진
- 손글씨
- 한국어 OCR 학습 파일을 처음 내려받는 환경

실제 유료 서비스로 발전시킬 때는 서버 OCR, 문서별 전용 파서, 로그인·결제·사용량 제한, 파일 자동 삭제 정책을 추가하는 것이 좋습니다.
