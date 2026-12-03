# Antigravity에 붙여 넣을 프롬프트

## 사용 방법
1. 이 폴더의 `assets/` 와 `models/` 폴더를 사이트 프로젝트 루트(`index.html`이 있는 곳)에 그대로 복사한다.
   (`models/building.glb`가 이미 있으면 덮어쓴다.)
2. `content.md`와 `panel_reference.jpg`도 프로젝트 루트에 복사한다. (참고용, 배포 후 지워도 됨)
3. 아래 프롬프트를 순서대로 하나씩 붙여 넣는다. 단계마다 미리보기로 확인하고 커밋한다.

---

### 1단계 — 메인 페이지 교체
```
프로젝트 루트의 content.md는 내 설계 프로젝트 RE:LIFE의 원고이고,
panel_reference.jpg는 이 프로젝트의 설계 패널이야. 둘 다 먼저 읽어 줘.

메인 페이지(index.html)의 예시 콘텐츠를 이 프로젝트로 교체해 줘.
기존 디자인, 레이아웃, 섹션 구조와 스타일은 유지하고 내용만 바꿔.

- Hero: 제목 "RE:LIFE", 부제 "지나치던 거리에서, 함께 머무는 쉼터로", 대표 이미지 assets/relife/hero.webp
  통계 숫자 중 사실이 아닌 항목(작품 수, 수상 수 등)은 내가 확인할 수 있게 TODO 주석을 달아 줘
- Selected Works: 첫 카드를 RE:LIFE (Cultural, 2026 Fall)로 교체, 썸네일 assets/relife/hero_thumb.webp,
  링크 projects/relife.html. 나머지 예시 카드와 Unsplash 이미지는 삭제
- 3D 뷰어: models/building.glb를 불러오고, 바운딩 박스 기준으로 카메라를 자동으로 맞추고,
  반투명 유리(alphaMode BLEND)가 제대로 보이게 해 줘
- Design Element: content.md의 건축개요 값으로 교체 (대지면적 1,711.7㎡, 연면적 5,400㎡ 등)
- Briefing 4개 관점: content.md의 Concept, Approach, Materials, Space Concept 내용으로 채워 줘
- Toolchain: Revit (BIM 모델링) / Twinmotion (렌더링) / Illustrator + Photoshop (패널 디자인)
```

### 2단계 — 상세 페이지 만들기
```
projects/relife.html 상세 페이지를 새로 만들어 줘. 메인 페이지와 같은 폰트, 색, 여백 체계를 써.
content.md의 섹션 순서(0~11)를 그대로 따르고, 각 섹션의 텍스트와 이미지 경로를 그대로 사용해.

규칙:
- 패널을 한 장 그림으로 넣지 말고, 섹션별 세로 스크롤 구조로 재구성해
- 글자는 이미지가 아니라 HTML 텍스트로 넣어
- Program Sequence와 기대효과는 SVG 파일을 <img>로 넣어
- Drawings와 Renders는 갤러리로 만들고 클릭하면 크게 볼 수 있게 해 줘
- 평면도는 1F~6F 탭이나 그리드로 보여 주고, 각 층의 테마와 실 구성을 함께 표시해
- 상단에 메인으로 돌아가는 링크, 하단에 다음 섹션으로 가는 목차를 넣어
- 모바일(375px)에서도 깨지지 않게 반응형으로
- 모든 이미지에 alt 텍스트와 loading="lazy"를 넣어
```

### 3단계 — 마무리
```
사이트 전체를 점검해 줘.
- "#"로 된 링크(Instagram, LinkedIn, GitHub)는 숨기거나 TODO 주석을 달아 줘
- 방문자에게 보이는 본문에 남은 개발 메모(파일 경로, 최적화 팁)는 HTML 주석으로 옮겨 줘
- content.md와 panel_reference.jpg는 배포에서 제외해 줘
- 변경 사항을 커밋하고 GitHub에 push해 줘
```
