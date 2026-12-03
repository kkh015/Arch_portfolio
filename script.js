// Architectural Portfolio Data & Logic
const projectsData = [
    {
        id: 1,
        title: "RE:LIFE : 지나치던 거리에서, 함께 머무는 쉼터로",
        category: "cultural",
        year: "2026 Fall (복합문화시설 / 2026년 2학기 설계스튜디오)",
        location: "경기도 성남시 분당구 정자동 219-3, 219-4 (근린상업지역)",
        area: "대지면적 1,711.7 ㎡ / 건축면적 881 ㎡ (51.5%) / 연면적 5,400 ㎡ (231.6%) / 지하 1층, 지상 6층 (최고높이 24.3m)",
        structure: "철근콘크리트 구조",
        concept: "분당 정자동의 거리는 높은 건물들 사이에서 활기를 잃고, 사람들은 머물지 않고 지나쳐 갑니다. RE:LIFE는 건축물 가운데를 지그재그로 비워 낸 보이드를 통해 거리의 흐름을 건물 안으로 끌어들입니다. 청소년과 시니어의 공간은 브릿지와 공유공간으로 이어지고, 층마다 이어지는 테라스와 옥상정원은 도심 속 세대 교류의 거점이 됩니다.",
        images: [
            "assets/relife/renders/render_01.webp",
            "assets/relife/renders/render_02.webp",
            "assets/relife/renders/render_03.webp"
        ]
    }
];

// --- 1. Filter Button Logic ---
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const filter = btn.dataset.filter;
        document.querySelectorAll('.project-card').forEach(card => {
            if (filter === 'all' || card.dataset.category === filter) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    });
});

// --- 3. Three.js Interactive 3D Massing Viewer (13주차 MCP 연계 데모) ---
let scene, camera, renderer, controls, massGroup;
let isWireframe = false;
let isRotating = false;
let defaultCamPos = new THREE.Vector3(25, 20, 30);
let defaultCamTarget = new THREE.Vector3(0, 5, 0);
let modelBounds = {
    center: new THREE.Vector3(0, 5, 0),
    size: new THREE.Vector3(18, 13, 14),
    maxDim: 18
};
let camAnimFrameId = null;

function cancelCameraAnimation() {
    if (camAnimFrameId !== null) {
        cancelAnimationFrame(camAnimFrameId);
        camAnimFrameId = null;
    }
}

function animateCameraTo(targetPos, targetLookAt, durationMs = 1000) {
    if (!camera || !controls) return;
    cancelCameraAnimation();

    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const startTime = performance.now();

    function step(now) {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        // Cubic ease-in-out
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

        camera.position.lerpVectors(startPos, targetPos, ease);
        controls.target.lerpVectors(startTarget, targetLookAt, ease);
        controls.update();

        if (t < 1) {
            camAnimFrameId = requestAnimationFrame(step);
        } else {
            camAnimFrameId = null;
        }
    }

    camAnimFrameId = requestAnimationFrame(step);
}

function createViewerLoadingOverlay(container) {
    let overlay = document.getElementById('viewer-loading-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'viewer-loading-overlay';
        overlay.className = 'viewer-loading-overlay hidden';
        overlay.innerHTML = `
            <div class="viewer-loading-text" id="viewer-loading-text">3D 모델 불러오는 중... 0%</div>
            <div class="viewer-loading-bar-wrap">
                <div class="viewer-loading-bar" id="viewer-loading-bar"></div>
            </div>
        `;
        container.appendChild(overlay);
    }
    return overlay;
}

function updateViewerLoading(percent, loadedBytes) {
    const overlay = document.getElementById('viewer-loading-overlay');
    const textEl = document.getElementById('viewer-loading-text');
    const barEl = document.getElementById('viewer-loading-bar');
    if (!overlay) return;

    overlay.classList.remove('hidden');
    if (percent !== null && !isNaN(percent)) {
        const clamped = Math.min(100, Math.max(0, Math.round(percent)));
        if (textEl) textEl.innerText = `3D 모델 불러오는 중... ${clamped}%`;
        if (barEl) barEl.style.width = `${clamped}%`;
    } else if (loadedBytes) {
        const mb = (loadedBytes / (1024 * 1024)).toFixed(1);
        if (textEl) textEl.innerText = `3D 모델 불러오는 중... (${mb} MB)`;
        if (barEl) barEl.style.width = '60%';
    }
}

function hideViewerLoading() {
    const overlay = document.getElementById('viewer-loading-overlay');
    if (overlay) {
        overlay.classList.add('hidden');
    }
}

function createEnvironmentTexture(renderer) {
    // Procedural gradient environment map so transparent/glass PBR materials reflect light instead of rendering black
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x1e293b);

    const skyGeo = new THREE.SphereGeometry(50, 32, 16);
    const skyMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        side: THREE.BackSide
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    envScene.add(skyMesh);

    const light1 = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 30),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    light1.position.set(15, 25, 15);
    light1.lookAt(0, 0, 0);
    envScene.add(light1);

    const envRT = pmremGenerator.fromScene(envScene, 0.04);
    pmremGenerator.dispose();
    return envRT.texture;
}

function fitCameraToObject(object) {
    if (!object || !camera || !controls) return;

    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = camera.fov * (Math.PI / 180);

    let cameraDist = Math.abs(maxDim / (2 * Math.tan(fov / 2))) * 1.55;
    cameraDist = Math.max(cameraDist, 5);

    const direction = new THREE.Vector3(1, 0.65, 1).normalize();
    defaultCamPos.copy(center).addScaledVector(direction, cameraDist);
    defaultCamTarget.copy(center);

    modelBounds = {
        center: center.clone(),
        size: size.clone(),
        maxDim: maxDim || 20
    };

    camera.position.copy(defaultCamPos);
    camera.near = Math.max(0.05, cameraDist / 100);
    camera.far = Math.max(1000, cameraDist * 20);
    camera.updateProjectionMatrix();

    controls.target.copy(defaultCamTarget);
    controls.minDistance = Math.max(1, maxDim * 0.2);
    controls.maxDistance = Math.max(100, maxDim * 6);
    controls.update();
}

function initThreeViewer() {
    const container = document.getElementById('three-canvas-wrap');
    if (!container) return;

    // Scene & Camera
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0c10);

    camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.set(25, 20, 30);

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // Loading progress overlay
    createViewerLoadingOverlay(container);

    // Environment reflection for glass & PBR materials
    scene.environment = createEnvironmentTexture(renderer);

    // OrbitControls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.02; // Don't go below ground
    controls.addEventListener('start', cancelCameraAnimation);

    // Lighting (Multi-directional + Hemisphere for bright, non-black glass)
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.9);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(25, 45, 25);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const dirLight2 = new THREE.DirectionalLight(0xbae6fd, 0.5);
    dirLight2.position.set(-25, 20, -25);
    scene.add(dirLight2);

    // Architectural Ground Grid
    const gridHelper = new THREE.GridHelper(50, 50, 0x5eead4, 0x222a35);
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);

    // Create Architectural Conceptual Masses (Simulation of Blender glTF export)
    massGroup = new THREE.Group();

    const clayMaterial = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.3,
        metalness: 0.1
    });

    const glassMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.45,
        roughness: 0.1,
        transmission: 0.6
    });

    // Mass 1: Main Podium
    const podium = new THREE.Mesh(new THREE.BoxGeometry(16, 3, 12), clayMaterial);
    podium.position.set(0, 1.5, 0);
    podium.castShadow = true;
    podium.receiveShadow = true;
    podium.name = 'podium';
    massGroup.add(podium);

    // Mass 2: Tower Block (Cantilever)
    const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 8), clayMaterial);
    tower.position.set(-2, 8, 1);
    tower.castShadow = true;
    tower.name = 'tower';
    massGroup.add(tower);

    // Mass 3: Glass Atrium / Void Connector
    const atrium = new THREE.Mesh(new THREE.BoxGeometry(6, 7, 7), glassMaterial);
    atrium.position.set(4, 5, -1);
    atrium.name = 'atrium';
    massGroup.add(atrium);

    // Mass 4: Floating Roof Canopy
    const roof = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 14), clayMaterial);
    roof.position.set(0, 13.2, 0);
    roof.name = 'roof';
    massGroup.add(roof);

    scene.add(massGroup);

    // Resize Handler
    window.addEventListener('resize', () => {
        if (!container) return;
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
    });

    // Animate Loop
    function animate() {
        requestAnimationFrame(animate);
        if (isRotating && massGroup) {
            massGroup.rotation.y += 0.005;
        }
        controls.update();
        renderer.render(scene, camera);
    }
    animate();

    // Button Events
    document.getElementById('btn-mode-wire').addEventListener('click', function() {
        isWireframe = !isWireframe;
        this.classList.toggle('active', isWireframe);
        if (massGroup) {
            massGroup.traverse(child => {
                if (child.isMesh && child.material) {
                    const mats = Array.isArray(child.material) ? child.material : [child.material];
                    mats.forEach(m => { m.wireframe = isWireframe; });
                }
            });
        }
    });

    document.getElementById('btn-mode-rotate').addEventListener('click', function() {
        isRotating = !isRotating;
        this.classList.toggle('active', isRotating);
        this.innerText = isRotating ? 'Auto Rotate OFF' : 'Auto Rotate ON';
    });

    document.getElementById('btn-mode-reset').addEventListener('click', function() {
        if (massGroup) massGroup.rotation.y = 0;
        animateCameraTo(defaultCamPos, defaultCamTarget, 1000);
        resetMassHighlight();
    });

    // Check if user has a custom gltf/glb file in models/ folder
    loadStaticGltfIfExists('models/building.glb');
}

// 4-1. GLTF / GLB Loader Logic
const gltfLoader = new THREE.GLTFLoader();

function loadStaticGltfIfExists(modelUrl) {
    updateViewerLoading(0, 0);
    gltfLoader.load(
        modelUrl,
        function (gltf) {
            console.log('Custom GLTF model loaded successfully:', modelUrl);
            applyLoadedModel(gltf.scene, 'RE:LIFE 3D 모델 (building.glb)');
            hideViewerLoading();
        },
        function (xhr) {
            if (xhr.lengthComputable && xhr.total > 0) {
                updateViewerLoading((xhr.loaded / xhr.total) * 100, xhr.loaded);
            } else {
                updateViewerLoading(null, xhr.loaded);
            }
        },
        function (error) {
            // File doesn't exist yet, smoothly fallback to default conceptual mass
            console.log('No local models/building.glb found. Using procedural mass.', error);
            hideViewerLoading();
        }
    );
}

function handleModelUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const fileUrl = URL.createObjectURL(file);
    updateViewerLoading(0, 0);
    gltfLoader.load(
        fileUrl,
        function (gltf) {
            applyLoadedModel(gltf.scene, file.name);
            URL.revokeObjectURL(fileUrl);
            hideViewerLoading();
        },
        function (xhr) {
            if (xhr.lengthComputable && xhr.total > 0) {
                const pct = (xhr.loaded / xhr.total) * 100;
                updateViewerLoading(pct, xhr.loaded);
                document.getElementById('anno-title').innerText = `3D 모델 로딩 중... (${Math.round(pct)}%)`;
            } else {
                updateViewerLoading(null, xhr.loaded);
            }
        },
        function (err) {
            console.error('GLTF Load Error:', err);
            hideViewerLoading();
            alert('.glb 또는 .gltf 모델을 파싱하는 중 오류가 발생했습니다. 올바른 3D 파일인지 확인해주세요.');
        }
    );
}

let isCustomGlbLoaded = false;

function applyLoadedModel(modelScene, modelName) {
    if (massGroup) {
        scene.remove(massGroup);
    }
    isCustomGlbLoaded = true;

    // Configure materials (especially alphaMode: BLEND / transparent glass) & shadows
    modelScene.traverse(child => {
        if (child.isMesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            let hasTransparent = false;
            mats.forEach(mat => {
                if (mat.transparent || mat.opacity < 1) {
                    hasTransparent = true;
                    mat.transparent = true;
                    mat.depthWrite = false;
                    mat.side = THREE.DoubleSide;
                    if (mat.roughness !== undefined) mat.roughness = Math.min(mat.roughness, 0.25);
                }
                mat.wireframe = isWireframe;
                mat.needsUpdate = true;
            });
            child.castShadow = !hasTransparent;
            child.receiveShadow = true;
        }
    });

    // Place model base at y = 0 centered at X/Z origin (preserve meter units)
    const box = new THREE.Box3().setFromObject(modelScene);
    const center = box.getCenter(new THREE.Vector3());
    modelScene.position.x = -center.x;
    modelScene.position.y = -box.min.y;
    modelScene.position.z = -center.z;

    massGroup = new THREE.Group();
    massGroup.add(modelScene);
    scene.add(massGroup);

    // Auto-fit camera center and distance based on bounding box
    fitCameraToObject(massGroup);

    document.getElementById('anno-title').innerText = "전체 매스 (Overall Massing)";
    document.getElementById('anno-desc').innerText = "지하 1층, 지상 6층의 복합문화시설. 청소년 매스와 시니어 매스를 브릿지와 공유공간으로 잇는다.";
}

// 3D Mass Highlight & Spatial Description
const partAnnotations = {
    void: {
        title: "↗ 사선 보이드 (Diagonal Void)",
        desc: "120° 매스 배치와 지그재그 보이드로 거리의 흐름을 건물 안으로 끌어들인다."
    },
    skipfloor: {
        title: "⇅ 스킵 플로어 (Skip Floor)",
        desc: "반 층씩 엇갈린 공간에서 아이, 청년, 노인이 서로 보이고 이어진다."
    },
    core: {
        title: "◇ 투명 코어 (Glass Core)",
        desc: "누드 엘리베이터와 계단실을 유리 커튼월로 감싸, 이동 중에도 중정과 정자공원의 경관을 담는다."
    },
    garden: {
        title: "❀ 옥상정원 (Roof Garden)",
        desc: "층마다 이어지는 테라스와 옥상정원이 도심 속 쉼터가 된다."
    }
};

function getElementCameraView(partName) {
    const { center, size, maxDim } = modelBounds;
    const d = Math.max(maxDim, 10);

    switch (partName) {
        case 'void':
            // 위에서 내려다보는 조감 시점 (지그재그 평면이 보이게)
            return {
                pos: new THREE.Vector3(center.x + 0.25 * d, center.y + 1.35 * d, center.z + 0.35 * d),
                target: center.clone()
            };
        case 'skipfloor':
            // 정면에서 수평으로 바라보는 시점 (층이 엇갈린 게 보이게)
            return {
                pos: new THREE.Vector3(center.x, center.y + 0.05 * size.y, center.z + 1.35 * d),
                target: center.clone()
            };
        case 'core':
            // 코어 쪽으로 가까이 다가간 시점
            return {
                pos: new THREE.Vector3(center.x + 0.55 * d, center.y + 0.32 * d, center.z + 0.55 * d),
                target: new THREE.Vector3(center.x, center.y + 0.1 * size.y, center.z)
            };
        case 'garden':
            // 높은 곳에서 비스듬히 내려다보는 시점
            return {
                pos: new THREE.Vector3(center.x - 0.85 * d, center.y + 1.05 * d, center.z + 0.85 * d),
                target: new THREE.Vector3(center.x, center.y + 0.25 * size.y, center.z)
            };
        default:
            return { pos: defaultCamPos.clone(), target: defaultCamTarget.clone() };
    }
}

function highlightPart(partName) {
    document.querySelectorAll('.part-btn').forEach(btn => btn.classList.remove('active'));
    event?.currentTarget?.classList.add('active');

    const info = partAnnotations[partName];
    if (info) {
        document.getElementById('anno-title').innerText = info.title;
        document.getElementById('anno-desc').innerText = info.desc;
    }

    const view = getElementCameraView(partName);
    animateCameraTo(view.pos, view.target, 1000);

    if (!massGroup || isCustomGlbLoaded) return;

    const legacyMap = { void: 'podium', skipfloor: 'tower', core: 'atrium', garden: 'roof' };
    const targetName = legacyMap[partName] || partName;

    massGroup.children.forEach(mesh => {
        if (mesh.name === targetName) {
            mesh.material = new THREE.MeshStandardMaterial({
                color: 0x5eead4,
                roughness: 0.2,
                metalness: 0.3,
                emissive: 0x134e4a,
                wireframe: isWireframe
            });
        } else {
            mesh.material = new THREE.MeshStandardMaterial({
                color: 0x475569,
                roughness: 0.6,
                transparent: true,
                opacity: 0.35,
                wireframe: isWireframe
            });
        }
    });
}

function resetMassHighlight() {
    document.querySelectorAll('.part-btn').forEach(btn => btn.classList.remove('active'));

    if (massGroup && !isCustomGlbLoaded) {
        const clayMaterial = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            roughness: 0.3,
            metalness: 0.1,
            wireframe: isWireframe
        });

        const glassMaterial = new THREE.MeshPhysicalMaterial({
            color: 0x5eead4,
            transparent: true,
            opacity: 0.45,
            roughness: 0.1,
            transmission: 0.6,
            wireframe: isWireframe
        });

        massGroup.children.forEach(mesh => {
            mesh.material = (mesh.name === 'atrium') ? glassMaterial : clayMaterial;
        });
    }

    document.getElementById('anno-title').innerText = "전체 매스 (Overall Massing)";
    document.getElementById('anno-desc').innerText = "지하 1층, 지상 6층의 복합문화시설. 청소년 매스와 시니어 매스를 브릿지와 공유공간으로 잇는다.";
}

// --- 4. Audience-Tailored 30-Sec Briefing Logic ---
const briefingData = {
    concept: {
        tag: "FORM & SPATIAL CONCEPT",
        title: "조형 & 공간 개념",
        bullets: [
            "핵심 가치는 '재생'과 '재탄생'. 이를 회복 · 공존 · 환경으로 풀어냈다.",
            "사선 보이드(Function Layer), 스킵 플로어(Spatial Layer), 유리(Light-through Layer)의 세 레이어로 형태를 만들었다."
        ]
    },
    urban: {
        tag: "URBAN & CIRCULATION",
        title: "도시 & 보행 동선",
        bullets: [
            "정자동 인구는 최근 4년간 약 8,700명(10.7%) 줄었고, 거리는 활력을 잃었다.",
            "<strong>문제:</strong> 닫힌 거리 · 나뉜 세대 · 휴식공간의 부재",
            "<strong>해결:</strong> 들어오다(사선 보이드) → 마주치다(스킵 플로어) → 머물다(도심 속 녹지)"
        ]
    },
    structure: {
        tag: "STRUCTURE & MATERIALS",
        title: "구조 & 지속가능 재료",
        bullets: [
            "철근콘크리트 구조. 무지노출 콘크리트(기본 외벽), 알루미늄 복합판넬(북측 외벽),",
            "화강석 판석(대지 바닥), 무광 페인트 + 퍼티(기둥)로 담백하고 오래 유지되는 외관을 만든다."
        ]
    },
    process: {
        tag: "TECH & DESIGN PROCESS",
        title: "테크 & 설계 프로세스",
        bullets: [
            "Revit으로 BIM 모델링과 면적 산출 → Twinmotion으로 렌더링 → Illustrator · Photoshop으로 패널 디자인.",
            "이 페이지의 3D 모델은 Revit IFC를 GLB로 변환해 사용했다."
        ]
    }
};

function switchBriefing(type, btnEl) {
    document.querySelectorAll('.r-tab').forEach(btn => btn.classList.remove('active'));
    const targetBtn = btnEl || event?.currentTarget;
    if (targetBtn) targetBtn.classList.add('active');

    const data = briefingData[type];
    if (!data) return;

    const display = document.getElementById('briefing-display');
    display.innerHTML = `
        <div class="briefing-box">
            <span class="briefing-tag">${data.tag}</span>
            <h4 class="briefing-heading">${data.title}</h4>
            <ul class="briefing-list">
                ${data.bullets.map(b => `<li><span class="bullet-dot">▸</span> <span>${b}</span></li>`).join('')}
            </ul>
        </div>
    `;
}

// ==========================================================================
// 🤖 5. Floating AI Docent Chatbot Logic (하이브리드: 룰베이스 B + Gemini A)
// ==========================================================================

let userGeminiApiKey = localStorage.getItem('archi_gemini_key') || '';

// 5-1. 시나리오 룰베이스 답변 데이터베이스 (옵션 B: 키 없이 100% 동작)
const scenarioResponses = [
    {
        keywords: ["채광", "빛", "미술관", "void", "보이드", "비움", "창", "자연광"],
        answer: "비움의 미술관(The Void Gallery)은 상부 탑라이트(Top-light)와 침상형 중정(Sunken Courtyard)을 통해 직사광 대신 부드러운 산란광을 내부로 끌어들이도록 계획했습니다. 시간의 흐름에 따라 변화하는 빛의 궤적 자체가 전시의 일부가 되는 현상학적 공간입니다."
    },
    {
        keywords: ["캔틸레버", "구조", "트러스", "기단", "지탱", "버티", "역학"],
        answer: "캔틸레버 타워는 하부 기단에서 4.5m 돌출되어 있습니다. 상부의 하중은 고장력 강재 트러스(Steel Truss)와 중심부 철근콘크리트 전단벽 코어가 일체화되어 지지하며, 돌출부 하부에는 시민들이 비를 피하거나 휴식할 수 있는 그늘진 필로티 진입 공간이 형성됩니다."
    },
    {
        keywords: ["친환경", "재료", "탄소", "목구조", "코르텐", "외장", "에너지"],
        answer: "지속가능성을 고려하여 두 가지 핵심 재료를 적용했습니다. 첫째, 자연 산화 피막으로 별도 화학 도장이 필요 없는 내후성 강판(Corten Steel), 둘째, 탄소 고정 효과가 뛰어난 중목구조(Glulam)와 삼나무 탄화목입니다. 자연 환기 아트리움과 결합하여 연간 냉난방 부하를 약 18% 절감하도록 설계했습니다."
    },
    {
        keywords: ["연락처", "이메일", "인스타", "sns", "커피챗", "문의", "메일", "전화"],
        answer: "건축학과 김기현 학생의 작업에 관심을 가져주셔서 감사합니다! 📧 GitHub: https://github.com/kkh015/Arch_portfolio 로 연락 주시면 상세한 포트폴리오 질의응답이 가능합니다."
    }
];

// 5-2. 챗봇 열기/닫기 토글
function toggleChatbot() {
    const windowEl = document.getElementById('chatbot-window');
    windowEl.classList.toggle('open');
    if (windowEl.classList.contains('open')) {
        document.getElementById('chatbot-input').focus();
    }
}

// 5-3. 추천 질문 칩 클릭 시 질문 자동 전송
function askChip(questionText) {
    appendChatMessage('user', questionText);
    processChatQuery(questionText);
}

// 5-4. 입력창 Submit 이벤트
function handleChatSubmit(e) {
    e.preventDefault();
    const inputEl = document.getElementById('chatbot-input');
    const text = inputEl.value.trim();
    if (!text) return;

    inputEl.value = '';
    appendChatMessage('user', text);
    processChatQuery(text);
}

// 5-5. 메시지 화면 렌더링
function appendChatMessage(role, text) {
    const messagesWrap = document.getElementById('chatbot-messages');
    const msgDiv = document.createElement('div');
    msgDiv.className = `cb-msg ${role}`;
    
    const bubble = document.createElement('div');
    bubble.className = 'cb-msg-bubble';
    bubble.innerHTML = text.replace(/\n/g, '<br>');

    msgDiv.appendChild(bubble);
    messagesWrap.appendChild(msgDiv);
    messagesWrap.scrollTop = messagesWrap.scrollHeight;
    return bubble;
}

// 5-6. 답변 처리 로직 (옵션 A Gemini API 또는 옵션 B 룰베이스)
async function processChatQuery(userQuery) {
    // 1) 옵션 A: Gemini API 키가 등록되어 있는 경우
    if (userGeminiApiKey) {
        const loadingBubble = appendChatMessage('bot', 'AI 도슨트가 생각 중입니다... 💭');
        try {
            const aiAnswer = await fetchGeminiAnswer(userQuery);
            loadingBubble.innerHTML = aiAnswer.replace(/\n/g, '<br>');
        } catch (err) {
            console.error('Gemini API Error:', err);
            loadingBubble.innerHTML = `⚠️ Gemini API 응답 중 오류가 발생했습니다.<br><small style="color:var(--text-muted);">${err.message}</small><br>상단 ⚙️ 설정에서 API 키를 재확인하거나 룰베이스 모드를 이용해주세요.`;
        }
        return;
    }

    // 2) 옵션 B: 룰베이스 시나리오 매칭 (키 없이 100% 안전)
    const lowerQuery = userQuery.toLowerCase();
    const matched = scenarioResponses.find(item => 
        item.keywords.some(k => lowerQuery.includes(k.toLowerCase()))
    );

    const botResponse = matched 
        ? matched.answer 
        : `좋은 질문 감사합니다! 😊<br><br>현재 <strong>[룰베이스 모드]</strong>로 운영 중입니다. 하단 추천 질문 칩(채광 원리, 캔틸레버 구조, 친환경 재료, 연락처)을 클릭하시면 정확한 해설을 확인하실 수 있습니다.<br><br><small style="color:var(--text-muted);">※ 상단 ⚙️ 아이콘에서 Google Gemini API 키를 등록하시면 자유로운 실시간 AI 대화가 활성화됩니다.</small>`;

    // 타이핑 지연 효과 (실제 응답 느낌 부여)
    const bubble = appendChatMessage('bot', '...');
    setTimeout(() => {
        bubble.innerHTML = botResponse;
        const messagesWrap = document.getElementById('chatbot-messages');
        messagesWrap.scrollTop = messagesWrap.scrollHeight;
    }, 350);
}

// 5-7. Google Gemini REST API 호출기 (자동 모델 탐색 및 스마트 폴백 내장)
// 💡 Auto-Context Injection: 학생이 입력한 projectsData 및 프로필 데이터를 AI에게 자동 주입
function buildArchitectureContext() {
    const studentName = document.querySelector('.f-name')?.innerText?.trim() || '건축학도';
    const heroTitle = document.querySelector('.hero-title')?.innerText?.replace(/\n/g, ' ') || '';
    const heroDesc = document.querySelector('.hero-desc')?.innerText?.trim() || '';

    const projectsSummary = projectsData.map((p, idx) => `
[프로젝트 ${idx + 1}: ${p.title}]
- 분야/학기: ${p.category} (${p.year})
- 대지 위치: ${p.location}
- 규모/연면적: ${p.area}
- 구조 및 주재료: ${p.structure}
- 설계 개념(Design Statement): ${p.concept}
`).join('\n');

    const partsSummary = Object.entries(partAnnotations || {}).map(([key, val]) => `
• ${val.title}: ${val.desc}`).join('');

    return {
        studentName,
        text: `
[학생 프로필]
- 작성자: ${studentName}
- 설계 철학 및 소개: ${heroTitle} / ${heroDesc}

[등록된 프로젝트 상세 데이터]
${projectsSummary}

[3D 매싱 공간 조닝 설명]
${partsSummary}
`
    };
}

async function resolveWorkingEndpoint(apiKey) {
    let cached = localStorage.getItem('archi_gemini_endpoint');
    if (cached) return cached;

    // 1) ListModels API를 통해 현재 키가 지원하는 최적 모델(3.5 lite 등) 동적 탐색
    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
        if (res.ok) {
            const data = await res.json();
            const genModels = (data.models || []).filter(m => 
                m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent')
            );
            // 3.5 lite, flash-lite, 2.0-flash 순서로 가볍고 빠른 모델 우선 선택
            const preferred = genModels.find(m => m.name.includes('3.5') && m.name.includes('lite'))
                           || genModels.find(m => m.name.includes('flash-lite'))
                           || genModels.find(m => m.name.includes('2.0-flash-lite'))
                           || genModels.find(m => m.name.includes('2.0-flash'))
                           || genModels.find(m => m.name.includes('flash'))
                           || genModels[0];
            if (preferred) {
                const endpoint = `https://generativelanguage.googleapis.com/v1beta/${preferred.name}:generateContent`;
                localStorage.setItem('archi_gemini_endpoint', endpoint);
                console.log('[Gemini] Optimal model detected:', preferred.name);
                return endpoint;
            }
        }
    } catch (e) {
        console.warn('[Gemini] ListModels query skipped:', e);
    }

    return "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent";
}

async function fetchGeminiAnswer(prompt) {
    // 💡 학생이 입력한 projectsData를 실시간으로 추출하여 프롬프트 컨텍스트에 자동 결합
    const ctx = buildArchitectureContext();
    const systemInstruction = `
당신은 건축학도 '${ctx.studentName}'의 포트폴리오를 대변하는 친절하고 전문적인 'AI 건축 도슨트'입니다.
다음은 학생이 웹사이트에 직접 등록한 공식 설계 데이터와 프로젝트 정보입니다:

${ctx.text}

[지침]:
1. 방문자의 질문에 대해 위 등록된 프로젝트 데이터 및 3D 매싱 정보를 최우선 근거로 활용하여 전문적이면서도 알기 쉽게 설명하세요.
2. 등록되지 않은 허위 사실을 지어내지 마시고, 데이터에 있는 실제 대지, 구조, 설계 의도(Concept)를 인용하세요.
3. 3~4문장 이내의 친절하고 명확한 한국어로 정중하게(해요체) 답변하세요.
`;

    const requestBody = {
        contents: [
            {
                role: "user",
                parts: [
                    { text: `${systemInstruction}\n\n[방문자 질문]: ${prompt}` }
                ]
            }
        ]
    };

    // 지원 모델 후보군 (Gemini 3.5 Lite / Flash-Lite / 2.0 Flash 계열 우선 순회)
    const candidates = [
        localStorage.getItem('archi_gemini_endpoint'),
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent",
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent",
        "https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent"
    ].filter(Boolean);

    const uniqueCandidates = [...new Set(candidates)];
    let lastError = null;

    for (const baseEndpoint of uniqueCandidates) {
        try {
            const url = `${baseEndpoint}?key=${userGeminiApiKey}`;
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody)
            });

            if (res.ok) {
                const data = await res.json();
                if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
                    localStorage.setItem('archi_gemini_endpoint', baseEndpoint);
                    return data.candidates[0].content.parts[0].text;
                }
            } else {
                const errJson = await res.json().catch(() => ({}));
                lastError = new Error(errJson.error?.message || `HTTP ${res.status}`);
                // 404(모델 미지원) 또는 지원 중단된 구버전 모델일 경우 다음 최신 모델 시도
                if (res.status === 404 || errJson.error?.message?.includes('not found') || errJson.error?.message?.includes('not supported')) {
                    continue;
                } else {
                    throw lastError;
                }
            }
        } catch (err) {
            lastError = err;
            if (err.message?.includes('not found') || err.message?.includes('not supported') || err.message?.includes('404')) {
                continue;
            }
            throw err;
        }
    }

    throw lastError || new Error("지원되는 Gemini 모델을 찾을 수 없습니다.");
}

// 5-8. API 설정 오버레이 제어
function openChatConfig() {
    document.getElementById('cfg-gemini-key').value = userGeminiApiKey;
    document.getElementById('cb-config-overlay').classList.add('show');
}

function closeChatConfig() {
    document.getElementById('cb-config-overlay').classList.remove('show');
}

async function saveApiKey() {
    const key = document.getElementById('cfg-gemini-key').value.trim();
    if (!key) {
        alert('API Key를 입력해주세요. 키가 없으시면 [룰베이스 모드로 초기화]를 선택하세요.');
        return;
    }
    userGeminiApiKey = key;
    localStorage.setItem('archi_gemini_key', key);
    localStorage.removeItem('archi_gemini_endpoint');
    
    // 키 유효성 및 최적 모델 사전 검색
    await resolveWorkingEndpoint(key);
    
    updateModeBadge();
    closeChatConfig();
    appendChatMessage('bot', '✨ <strong>Gemini AI 연동 완료!</strong><br>이제 자유롭게 무엇이든 질문해 보세요. 포트폴리오 도슨트가 실시간으로 분석하여 답해드립니다.');
}

function resetToRuleMode() {
    userGeminiApiKey = '';
    localStorage.removeItem('archi_gemini_key');
    localStorage.removeItem('archi_gemini_endpoint');
    document.getElementById('cfg-gemini-key').value = '';
    updateModeBadge();
    closeChatConfig();
    appendChatMessage('bot', '🔄 <strong>룰베이스 모드로 전환되었습니다.</strong><br>API 키 없이도 주요 추천 질문 칩에 대한 사전 검증된 설계 해설을 언제든 확인하실 수 있습니다.');
}

function updateModeBadge() {
    const badge = document.getElementById('cb-mode-badge');
    if (!badge) return;
    if (userGeminiApiKey) {
        badge.className = 'cb-status ai-mode';
        badge.innerText = '✨ Gemini AI 모드';
    } else {
        badge.className = 'cb-status rule-mode';
        badge.innerText = '🟢 룰베이스 모드';
    }
}

// Init everything once DOM is ready
window.addEventListener('DOMContentLoaded', () => {
    initThreeViewer();
    switchBriefing('concept', document.querySelector('.r-tab'));
    updateModeBadge();
});
