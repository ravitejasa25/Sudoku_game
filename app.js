import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Game State
const sudoku = new SudokuLogic();
let currentDifficulty = 'easy';
let selectedCell = null;
let mistakes = 0;
const MAX_MISTAKES = 3;
let timerInterval;
let secondsElapsed = 0;
let isGameOver = false;

// UI Elements
const timerEl = document.getElementById('timer');
const mistakesEl = document.getElementById('mistakes');
const gameOverEl = document.getElementById('game-over');
const gameOverTitle = document.getElementById('game-over-title');
const gameOverMsg = document.getElementById('game-over-msg');
const diffBtns = document.querySelectorAll('.diff-btn');
const newGameBtn = document.getElementById('new-game-btn');
const solveBtn = document.getElementById('solve-btn');
const restartBtn = document.getElementById('restart-btn');
const numBtns = document.querySelectorAll('.num-btn');
const eraseBtn = document.getElementById('erase-btn');

// Three.js Setup
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f172a); // Match CSS bg
scene.fog = new THREE.FogExp2(0x0f172a, 0.02);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 15, 12);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2.5; // Restrict tilting too far down
controls.minDistance = 10;
controls.maxDistance = 30;
controls.enablePan = false;

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(5, 20, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 0.1;
dirLight.shadow.camera.far = 50;
dirLight.shadow.camera.left = -10;
dirLight.shadow.camera.right = 10;
dirLight.shadow.camera.top = 10;
dirLight.shadow.camera.bottom = -10;
scene.add(dirLight);

const pointLight = new THREE.PointLight(0x3b82f6, 2, 20); // Blue accent light
pointLight.position.set(-5, 5, -5);
scene.add(pointLight);

// Materials
const cellGeometry = new RoundedBoxGeometry(1, 0.3, 1, 4, 0.05);

const materials = {
    normal: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.2,
        metalness: 0.1,
    }),
    fixed: new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.4,
        metalness: 0.1,
    }),
    selected: new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.1,
        metalness: 0.5,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.5
    }),
    hover: new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.2,
        metalness: 0.1,
    }),
    error: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.2,
        metalness: 0.1,
        emissive: 0xb91c1c,
        emissiveIntensity: 0.5
    })
};

// Board Creation
const cells = [];
const group = new THREE.Group();
scene.add(group);

// Base plane to catch shadows
const planeGeometry = new THREE.PlaneGeometry(15, 15);
const planeMaterial = new THREE.ShadowMaterial({ opacity: 0.5 });
const plane = new THREE.Mesh(planeGeometry, planeMaterial);
plane.rotation.x = -Math.PI / 2;
plane.position.y = -0.15;
plane.receiveShadow = true;
group.add(plane);

// Create grid lines
const lineMaterial = new THREE.LineBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.3 });
for (let i = 0; i <= 9; i += 3) {
    if (i > 0 && i < 9) {
        // Vertical thick lines
        const geomV = new THREE.BoxGeometry(0.1, 0.4, 9.6);
        const meshV = new THREE.Mesh(geomV, new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.5 }));
        meshV.position.set((i - 4.5) * 1.05, 0, 0);
        group.add(meshV);

        // Horizontal thick lines
        const geomH = new THREE.BoxGeometry(9.6, 0.4, 0.1);
        const meshH = new THREE.Mesh(geomH, new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.5 }));
        meshH.position.set(0, 0, (i - 4.5) * 1.05);
        group.add(meshH);
    }
}

// Function to create text texture
function createTextTexture(text, color = '#ffffff') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    
    // Background (transparent)
    context.clearRect(0, 0, 128, 128);
    
    // Text
    if (text) {
        context.font = 'bold 80px Outfit, sans-serif';
        context.fillStyle = color;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(text, 64, 64 + 5); // Slight offset for vertical center
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
}

// Build 9x9 grid
for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
        const mesh = new THREE.Mesh(cellGeometry, materials.normal.clone());
        
        // Calculate position with gaps for 3x3 blocks
        const gapX = Math.floor(j / 3) * 0.1;
        const gapZ = Math.floor(i / 3) * 0.1;
        
        mesh.position.x = (j - 4) * 1.05 + gapX;
        mesh.position.y = 0;
        mesh.position.z = (i - 4) * 1.05 + gapZ;
        
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        
        // Add sprite for text on top
        const spriteMaterial = new THREE.SpriteMaterial({ map: createTextTexture(''), transparent: true });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.position.y = 0.2;
        sprite.scale.set(0.8, 0.8, 0.8);
        mesh.add(sprite);
        
        mesh.userData = { row: i, col: j, isFixed: false, value: 0 };
        cells.push(mesh);
        group.add(mesh);
    }
}

// Center group
group.position.y = 0;

// Game Logic Integration
function initGame() {
    isGameOver = false;
    gameOverEl.classList.add('hidden');
    mistakes = 0;
    updateMistakesDisplay();
    resetTimer();
    startTimer();
    
    sudoku.generate(currentDifficulty);
    
    if (selectedCell) {
        selectedCell.material = selectedCell.userData.isFixed ? materials.fixed.clone() : materials.normal.clone();
        selectedCell.position.y = 0;
    }
    selectedCell = null;
    
    cells.forEach(cell => {
        const row = cell.userData.row;
        const col = cell.userData.col;
        const val = sudoku.board[row][col];
        
        cell.userData.value = val;
        cell.userData.isFixed = val !== 0;
        
        // Update material
        cell.material = cell.userData.isFixed ? materials.fixed.clone() : materials.normal.clone();
        
        // Update text
        const sprite = cell.children[0];
        sprite.material.map = createTextTexture(val !== 0 ? val.toString() : '', cell.userData.isFixed ? '#94a3b8' : '#ffffff');
        
        // Reset animation
        cell.position.y = 0;
    });
}

function updateCellVisuals(cell, value, isError = false) {
    cell.userData.value = value;
    const sprite = cell.children[0];
    
    if (value === 0) {
        sprite.material.map = createTextTexture('');
    } else {
        sprite.material.map = createTextTexture(value.toString(), isError ? '#ef4444' : '#3b82f6');
    }
    
    // Animation
    const startY = cell.position.y;
    const targetY = value !== 0 ? 0.2 : 0;
    let t = 0;
    
    function animateBounce() {
        t += 0.1;
        if (t <= 1) {
            cell.position.y = THREE.MathUtils.lerp(startY, targetY, Math.sin(t * Math.PI / 2));
            requestAnimationFrame(animateBounce);
        } else {
            cell.position.y = targetY;
        }
    }
    animateBounce();
}

// Interaction
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let hoveredCell = null;

window.addEventListener('mousemove', (event) => {
    if (isGameOver) return;
    
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(cells);
    
    if (intersects.length > 0) {
        const object = intersects[0].object;
        
        if (hoveredCell !== object) {
            if (hoveredCell && hoveredCell !== selectedCell && !hoveredCell.userData.isFixed) {
                hoveredCell.material = materials.normal.clone();
                hoveredCell.position.y = hoveredCell.userData.value ? 0.2 : 0;
            }
            
            hoveredCell = object;
            
            if (hoveredCell !== selectedCell && !hoveredCell.userData.isFixed) {
                hoveredCell.material = materials.hover.clone();
                hoveredCell.position.y = hoveredCell.userData.value ? 0.25 : 0.05;
            }
            document.body.style.cursor = 'pointer';
        }
    } else {
        if (hoveredCell) {
            if (hoveredCell !== selectedCell && !hoveredCell.userData.isFixed) {
                hoveredCell.material = materials.normal.clone();
                hoveredCell.position.y = hoveredCell.userData.value ? 0.2 : 0;
            }
            hoveredCell = null;
            document.body.style.cursor = 'default';
        }
    }
});

window.addEventListener('click', (event) => {
    if (isGameOver) return;
    
    // Check if clicked on UI
    if (event.target.closest('header') || event.target.closest('.controls-overlay') || event.target.closest('.numpad-overlay')) {
        return;
    }
    
    if (hoveredCell) {
        // Deselect previous
        if (selectedCell) {
            selectedCell.material = selectedCell.userData.isFixed ? materials.fixed.clone() : materials.normal.clone();
            selectedCell.position.y = selectedCell.userData.value ? 0.2 : 0;
        }
        
        // Select new
        selectedCell = hoveredCell;
        
        if (!selectedCell.userData.isFixed) {
            selectedCell.material = materials.selected.clone();
            selectedCell.position.y = selectedCell.userData.value ? 0.3 : 0.1;
        }
    } else {
        // Deselect if clicking outside
        if (selectedCell) {
            selectedCell.material = selectedCell.userData.isFixed ? materials.fixed.clone() : materials.normal.clone();
            selectedCell.position.y = selectedCell.userData.value ? 0.2 : 0;
            selectedCell = null;
        }
    }
});

// Input Handling
function handleInput(num) {
    if (isGameOver || !selectedCell || selectedCell.userData.isFixed) return;
    
    const row = selectedCell.userData.row;
    const col = selectedCell.userData.col;
    
    if (num === 0) {
        // Erase
        sudoku.board[row][col] = 0;
        updateCellVisuals(selectedCell, 0);
        return;
    }
    
    if (sudoku.isValidMove(row, col, num)) {
        // Correct
        sudoku.board[row][col] = num;
        updateCellVisuals(selectedCell, num, false);
        
        if (sudoku.isSolved()) {
            endGame(true);
        }
    } else {
        // Mistake
        updateCellVisuals(selectedCell, num, true);
        
        // Shake animation
        const initialX = selectedCell.position.x;
        let t = 0;
        function shake() {
            t++;
            if (t < 20) {
                selectedCell.position.x = initialX + Math.sin(t) * 0.05;
                requestAnimationFrame(shake);
            } else {
                selectedCell.position.x = initialX;
                // Auto erase after short delay
                setTimeout(() => {
                    if (selectedCell && !isGameOver && selectedCell.userData.value === num) {
                        updateCellVisuals(selectedCell, 0);
                    }
                }, 500);
            }
        }
        shake();
        
        mistakes++;
        updateMistakesDisplay();
        
        if (mistakes >= MAX_MISTAKES) {
            setTimeout(() => endGame(false), 500);
        }
    }
}

// Keyboard input
window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '9') {
        handleInput(parseInt(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
        handleInput(0);
    }
});

// UI Event Listeners
numBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        handleInput(parseInt(e.target.innerText));
    });
});

eraseBtn.addEventListener('click', () => handleInput(0));

diffBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        diffBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentDifficulty = e.target.dataset.diff;
        initGame();
    });
});

newGameBtn.addEventListener('click', initGame);
restartBtn.addEventListener('click', initGame);

solveBtn.addEventListener('click', () => {
    if (isGameOver) return;
    
    for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
            if (sudoku.board[i][j] === 0 || sudoku.board[i][j] !== sudoku.solution[i][j]) {
                sudoku.board[i][j] = sudoku.solution[i][j];
                const cell = cells.find(c => c.userData.row === i && c.userData.col === j);
                if (cell) {
                    updateCellVisuals(cell, sudoku.solution[i][j]);
                }
            }
        }
    }
    endGame(true);
});

// Timer Logic
function startTimer() {
    timerInterval = setInterval(() => {
        secondsElapsed++;
        updateTimerDisplay();
    }, 1000);
}

function resetTimer() {
    clearInterval(timerInterval);
    secondsElapsed = 0;
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const m = Math.floor(secondsElapsed / 60).toString().padStart(2, '0');
    const s = (secondsElapsed % 60).toString().padStart(2, '0');
    timerEl.innerText = `${m}:${s}`;
}

function updateMistakesDisplay() {
    mistakesEl.innerText = `Mistakes: ${mistakes}/${MAX_MISTAKES}`;
    if (mistakes > 0) {
        mistakesEl.style.transform = 'scale(1.1)';
        setTimeout(() => mistakesEl.style.transform = 'scale(1)', 200);
    }
}

function endGame(isWin) {
    isGameOver = true;
    clearInterval(timerInterval);
    
    gameOverEl.classList.remove('hidden');
    gameOverEl.querySelector('.modal-content').className = `modal-content ${isWin ? 'success' : 'fail'}`;
    
    if (isWin) {
        gameOverTitle.innerText = 'Excellent!';
        gameOverMsg.innerText = `You solved it in ${timerEl.innerText}`;
        
        // Confetti effect or cool animation
        cells.forEach((cell, i) => {
            setTimeout(() => {
                const targetY = 1 + Math.random();
                let t = 0;
                function pop() {
                    t += 0.05;
                    if (t <= Math.PI) {
                        cell.position.y = THREE.MathUtils.lerp(0.2, targetY, Math.sin(t));
                        requestAnimationFrame(pop);
                    } else {
                        cell.position.y = 0.2;
                    }
                }
                pop();
            }, i * 20);
        });
        
    } else {
        gameOverTitle.innerText = 'Game Over';
        gameOverMsg.innerText = 'You made 3 mistakes!';
    }
}

// Window Resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation Loop
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    
    // Slowly rotate point light around
    const time = Date.now() * 0.001;
    pointLight.position.x = Math.sin(time) * 10;
    pointLight.position.z = Math.cos(time) * 10;
    
    renderer.render(scene, camera);
}

// Start
initGame();
animate();
