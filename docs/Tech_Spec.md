# Technical Specification

## 1. 기술 스택 (Tech Stack)
- **Core**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Libraries**:
  - `react-draggable`: 커스텀 모드에서 비디오 위치 이동.
  - `react-resizable`: 비디오 크기 조절.

## 2. 아키텍처 (Architecture)

### 2.1 컴포넌트 구조
```
src/
├── components/
│   ├── VideoWorkspace.tsx  # 상태 관리, 레이아웃 로직, 전역 이벤트 리스너
│   └── DraggableVideo.tsx  # 개별 비디오 렌더링, 로컬 상태, 드래그/리사이즈 핸들러
├── types/
│   └── index.ts            # VideoInstance, LayoutMode 등 타입 정의
└── App.tsx                 # 루트 컴포넌트
```

### 2.2 상태 관리 (State Management)
**VideoWorkspace.tsx**에서 주요 상태를 관리하는 중앙 집중식 구조.
- `videos`: `VideoInstance[]` (ID, URL, 위치, 크기, 회전값 등 포함).
- `selectedIds`: `Set<string>` (다중 선택된 비디오 ID 집합).
- `mode`: `'selection' | 'grid-config' | 'grid' | 'custom'`.
- `globalSpeed`: 전체 재생 속도 기준값.

### 2.3 주요 구현 상세

#### A. 레이아웃 모드 (Layout Modes)
- **Custom Mode**:
  - `react-draggable`을 사용하여 자유로운 배치 지원.
  - 드롭 시 `getBoundingClientRect`로 컨테이너 기준 상대 좌표를 계산하여 마우스 위치에 생성.
- **Grid Mode**:
  - CSS Grid(`gridTemplateColumns/Rows`)를 사용하여 레이아웃 구성.
  - `DraggableVideo`에 `fitToContainer={true}` props를 전달하여 CSS `width: 100%, height: 100%` 적용 및 드래그/리사이즈 비활성화.
  - `cellIndex` 속성을 사용하여 비디오가 어느 셀에 위치하는지 매핑.

#### B. 선택 로직 (Selection Logic)
- **클릭 처리**:
  - `onMouseDown`: 즉시 `Focus`(선택 목록에 추가) 처리하여 드래그 시작 시 시각적 피드백 제공.
  - `onClick`: 드래그가 발생하지 않았을 경우에만 동작하며, 이미 선택된 상태라면 `Toggle`(선택 해제) 수행.
  - `e.stopPropagation()`을 사용하여 배경 클릭 이벤트와 구분.
- **배경 클릭**: `VideoWorkspace`의 배경 영역 클릭 시 `selectedIds`를 초기화(Clear).

#### C. 비디오 제어 및 단축키 (Control & Shortcuts)
- **Ref 시스템**:
  - `VideoWorkspace`는 `Map<string, DraggableVideoHandle>` 형태의 Ref를 유지.
  - `DraggableVideo`는 `useImperativeHandle`을 통해 `seekRelative(seconds)` 메서드를 부모에게 노출.
- **이벤트 리스너**:
  - `window` 객체에 `keydown` 리스너 등록.
  - 조건 분기:
    1. `selectedIds.size > 0`: 선택된 ID들에 대해서만 루프를 돌며 Ref 메서드 호출 또는 상태 업데이트.
    2. `selectedIds.size === 0`: `videoRefs` 전체를 순회하며 모든 비디오 제어.

#### D. 성능 최적화
- **ObjectURL 관리**: 비디오 제거 시 `URL.revokeObjectURL`을 호출하여 메모리 누수 방지.
- **렌더링**: `key` props를 활용하여 리스트 변경 시 불필요한 리마운트 최소화.

## 3. 데이터 구조
```typescript
interface VideoInstance {
  id: string;
  url: string;
  file: File;
  position: { x: number, y: number };
  size: { width: number, height: number };
  rotation: number;
  playbackRate: number;
  isPlaying: boolean;
  cellIndex?: number; // Grid 모드 전용
}

interface DraggableVideoHandle {
  seekRelative: (seconds: number) => void;
}
```
