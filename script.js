// Game State
let board = Array(9).fill().map(() => Array(9).fill(0));
let solution = Array(9).fill().map(() => Array(9).fill(0));
let initialBoard = Array(9).fill().map(() => Array(9).fill(0));

let selectedCellIndex = null;
let mistakes = 0;
const MAX_MISTAKES = 3;
let timerInterval;
let secondsElapsed = 0;
let isGameOver = false;
let isPaused = false;

// DOM Elements
const boardEl = document.getElementById('sudoku-board');
const cells = [];
const timerEl = document.getElementById('timer');
const mistakesEl = document.getElementById('mistakes');
const diffSelect = document.getElementById('difficulty-selector');
const pauseBtn = document.getElementById('pause-btn');
const newGameBtn = document.getElementById('new-game-btn');
const solveBtn = document.getElementById('solve-btn');
const resetBtn = document.getElementById('reset-btn');
const checkBtn = document.getElementById('check-btn');
const numBtns = document.querySelectorAll('.num-btn[data-val]');
const eraseBtn = document.getElementById('erase-btn');
const modalOverlay = document.getElementById('modal-overlay');
const modalMsg = document.getElementById('modal-msg');
const modalTitle = document.getElementById('modal-title');
const modalBtn = document.getElementById('modal-btn');
const modalBox = document.querySelector('.modal');

// Sudoku Logic Generator
class SudokuGenerator {
    constructor() {
        this.mat = Array(9).fill().map(() => Array(9).fill(0));
    }

    fillValues() {
        this.fillDiagonal();
        this.fillRemaining(0, 3);
    }

    fillDiagonal() {
        for (let i = 0; i < 9; i = i + 3) {
            this.fillBox(i, i);
        }
    }

    unUsedInBox(rowStart, colStart, num) {
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                if (this.mat[rowStart + i][colStart + j] === num) return false;
            }
        }
        return true;
    }

    fillBox(rowStart, colStart) {
        let num;
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                do {
                    num = Math.floor(Math.random() * 9 + 1);
                } while (!this.unUsedInBox(rowStart, colStart, num));
                this.mat[rowStart + i][colStart + j] = num;
            }
        }
    }

    CheckIfSafe(i, j, num) {
        return (
            this.unUsedInRow(i, num) &&
            this.unUsedInCol(j, num) &&
            this.unUsedInBox(i - i % 3, j - j % 3, num)
        );
    }

    unUsedInRow(i, num) {
        for (let j = 0; j < 9; j++) {
            if (this.mat[i][j] === num) return false;
        }
        return true;
    }

    unUsedInCol(j, num) {
        for (let i = 0; i < 9; i++) {
            if (this.mat[i][j] === num) return false;
        }
        return true;
    }

    fillRemaining(i, j) {
        if (j >= 9 && i < 8) {
            i = i + 1;
            j = 0;
        }
        if (i >= 9 && j >= 9) return true;
        if (i < 3) {
            if (j < 3) j = 3;
        } else if (i < 6) {
            if (j === Math.floor(i / 3) * 3) j = j + 3;
        } else {
            if (j === 6) {
                i = i + 1;
                j = 0;
                if (i >= 9) return true;
            }
        }

        for (let num = 1; num <= 9; num++) {
            if (this.CheckIfSafe(i, j, num)) {
                this.mat[i][j] = num;
                if (this.fillRemaining(i, j + 1)) return true;
                this.mat[i][j] = 0;
            }
        }
        return false;
    }

    removeKDigits(k) {
        let count = k;
        while (count !== 0) {
            let cellId = Math.floor(Math.random() * 81);
            let i = Math.floor(cellId / 9);
            let j = cellId % 9;
            if (this.mat[i][j] !== 0) {
                count--;
                this.mat[i][j] = 0;
            }
        }
    }
}

function generatePuzzle(difficulty) {
    const generator = new SudokuGenerator();
    generator.fillValues();
    
    // Copy solution
    for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
            solution[i][j] = generator.mat[i][j];
        }
    }

    // Remove numbers based on difficulty
    let removeCount = 40; // medium
    if (difficulty === 'easy') removeCount = 30;
    else if (difficulty === 'hard') removeCount = 50;
    
    generator.removeKDigits(removeCount);

    // Copy to board and initialBoard
    for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
            board[i][j] = generator.mat[i][j];
            initialBoard[i][j] = generator.mat[i][j];
        }
    }
}

// Initialization
function initGrid() {
    boardEl.innerHTML = '';
    cells.length = 0;

    for (let i = 0; i < 81; i++) {
        const cell = document.createElement('div');
        cell.classList.add('cell');
        cell.dataset.index = i;
        cell.addEventListener('click', () => selectCell(i));
        
        boardEl.appendChild(cell);
        cells.push(cell);
    }
}

function renderBoard() {
    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const val = board[row][col];
        const initialVal = initialBoard[row][col];
        
        cells[i].innerText = val === 0 ? '' : val;
        
        // Remove all state classes
        cells[i].className = 'cell';
        
        if (initialVal !== 0) {
            cells[i].classList.add('fixed');
        } else if (val !== 0) {
            // Check if wrong locally (duplicate in row/col/box) - real time validation
            if (!isValidLocal(row, col, val)) {
                cells[i].classList.add('error');
            }
        }
    }
    updateHighlights();
}

// Interaction
function selectCell(index) {
    if (isGameOver || isPaused) return;
    
    selectedCellIndex = index;
    updateHighlights();
}

function updateHighlights() {
    cells.forEach(c => {
        c.classList.remove('selected', 'highlight', 'same-number');
        // Do not remove fixed, error, correct classes here
    });

    if (selectedCellIndex === null) return;

    const row = Math.floor(selectedCellIndex / 9);
    const col = selectedCellIndex % 9;
    const selectedVal = board[row][col];

    // Highlight row, col, and 3x3 box
    const startRow = Math.floor(row / 3) * 3;
    const startCol = Math.floor(col / 3) * 3;

    for (let i = 0; i < 81; i++) {
        const r = Math.floor(i / 9);
        const c = i % 9;
        
        if (r === row || c === col || (r >= startRow && r < startRow + 3 && c >= startCol && c < startCol + 3)) {
            cells[i].classList.add('highlight');
        }
        
        // Highlight same numbers
        if (selectedVal !== 0 && board[r][c] === selectedVal) {
            cells[i].classList.add('same-number');
        }
    }

    cells[selectedCellIndex].classList.add('selected');
}

function handleInput(num) {
    if (isGameOver || isPaused || selectedCellIndex === null) return;

    const row = Math.floor(selectedCellIndex / 9);
    const col = selectedCellIndex % 9;

    if (initialBoard[row][col] !== 0) return; // Cannot edit fixed cells

    board[row][col] = num;
    
    // Check if it matches solution for real-time validation
    if (num !== 0) {
        if (num !== solution[row][col]) {
            mistakes++;
            updateMistakes();
            if (mistakes >= MAX_MISTAKES) {
                renderBoard(); // render the wrong number before showing modal
                setTimeout(() => endGame(false), 100);
                return;
            }
        }
    }
    
    renderBoard();
    
    if (checkWin()) {
        endGame(true);
    }
}

// Validation
function isValidLocal(row, col, num) {
    // Check row
    for (let j = 0; j < 9; j++) {
        if (j !== col && board[row][j] === num) return false;
    }
    // Check col
    for (let i = 0; i < 9; i++) {
        if (i !== row && board[i][col] === num) return false;
    }
    // Check box
    let startRow = Math.floor(row / 3) * 3;
    let startCol = Math.floor(col / 3) * 3;
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            let r = startRow + i;
            let c = startCol + j;
            if ((r !== row || c !== col) && board[r][c] === num) return false;
        }
    }
    return true;
}

function checkWin() {
    for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
            if (board[i][j] === 0 || board[i][j] !== solution[i][j]) return false;
        }
    }
    return true;
}

// Timer
function startTimer() {
    timerInterval = setInterval(() => {
        if (!isPaused && !isGameOver) {
            secondsElapsed++;
            updateTimerDisplay();
        }
    }, 1000);
}

function updateTimerDisplay() {
    const m = Math.floor(secondsElapsed / 60).toString().padStart(2, '0');
    const s = (secondsElapsed % 60).toString().padStart(2, '0');
    timerEl.innerText = `${m}:${s}`;
}

function updateMistakes() {
    mistakesEl.innerText = `${mistakes}/${MAX_MISTAKES}`;
}

// Game Flow
function startNewGame() {
    clearInterval(timerInterval);
    isGameOver = false;
    isPaused = false;
    pauseBtn.innerText = 'Pause';
    secondsElapsed = 0;
    mistakes = 0;
    selectedCellIndex = null;
    
    updateTimerDisplay();
    updateMistakes();
    modalOverlay.classList.add('hidden');
    
    generatePuzzle(diffSelect.value);
    renderBoard();
    startTimer();
}

function endGame(isWin) {
    isGameOver = true;
    clearInterval(timerInterval);
    
    modalBox.className = `modal ${isWin ? 'success' : 'fail'}`;
    modalTitle.innerText = isWin ? 'Excellent!' : 'Game Over';
    modalMsg.innerText = isWin ? `You solved it in ${timerEl.innerText}!` : 'You made 3 mistakes.';
    modalOverlay.classList.remove('hidden');
}

// Event Listeners
newGameBtn.addEventListener('click', startNewGame);
modalBtn.addEventListener('click', startNewGame);

resetBtn.addEventListener('click', () => {
    if (isGameOver) return;
    for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
            board[i][j] = initialBoard[i][j];
        }
    }
    renderBoard();
});

solveBtn.addEventListener('click', () => {
    if (isGameOver) return;
    for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
            board[i][j] = solution[i][j];
        }
    }
    renderBoard();
    endGame(true);
});

checkBtn.addEventListener('click', () => {
    if (isGameOver || isPaused) return;
    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        if (board[row][col] !== 0 && initialBoard[row][col] === 0) {
            if (board[row][col] === solution[row][col]) {
                cells[i].classList.add('correct');
                cells[i].classList.remove('error');
            } else {
                cells[i].classList.add('error');
                cells[i].classList.remove('correct');
            }
        }
    }
});

pauseBtn.addEventListener('click', () => {
    if (isGameOver) return;
    isPaused = !isPaused;
    pauseBtn.innerText = isPaused ? 'Resume' : 'Pause';
    
    if (isPaused) {
        cells.forEach(c => c.innerText = '');
    } else {
        renderBoard();
    }
});

diffSelect.addEventListener('change', startNewGame);

numBtns.forEach(btn => {
    btn.addEventListener('click', () => handleInput(parseInt(btn.dataset.val)));
});

eraseBtn.addEventListener('click', () => handleInput(0));

// Keyboard support
window.addEventListener('keydown', (e) => {
    if (isGameOver || isPaused) return;

    if (e.key >= '1' && e.key <= '9') {
        handleInput(parseInt(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
        handleInput(0);
    } else if (selectedCellIndex !== null) {
        let row = Math.floor(selectedCellIndex / 9);
        let col = selectedCellIndex % 9;

        if (e.key === 'ArrowUp') row = Math.max(0, row - 1);
        else if (e.key === 'ArrowDown') row = Math.min(8, row + 1);
        else if (e.key === 'ArrowLeft') col = Math.max(0, col - 1);
        else if (e.key === 'ArrowRight') col = Math.min(8, col + 1);

        selectCell(row * 9 + col);
    }
});

// Boot
initGrid();
startNewGame();
