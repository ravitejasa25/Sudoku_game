// Sudoku Game Logic

class SudokuLogic {
    constructor() {
        this.board = Array(9).fill().map(() => Array(9).fill(0));
        this.solution = Array(9).fill().map(() => Array(9).fill(0));
        this.initialBoard = Array(9).fill().map(() => Array(9).fill(0));
    }

    generate(difficulty = 'medium') {
        this.board = Array(9).fill().map(() => Array(9).fill(0));
        this.fillDiagonal();
        this.fillRemaining(0, 3);
        
        // Copy solution
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                this.solution[i][j] = this.board[i][j];
            }
        }

        this.removeNumbers(difficulty);

        // Copy initial state
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                this.initialBoard[i][j] = this.board[i][j];
            }
        }
    }

    fillDiagonal() {
        for (let i = 0; i < 9; i += 3) {
            this.fillBox(i, i);
        }
    }

    fillBox(rowStart, colStart) {
        let num;
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                do {
                    num = this.randomGenerator(9);
                } while (!this.unUsedInBox(rowStart, colStart, num));
                this.board[rowStart + i][colStart + j] = num;
            }
        }
    }

    randomGenerator(num) {
        return Math.floor(Math.random() * num + 1);
    }

    checkIfSafe(i, j, num) {
        return (
            this.unUsedInRow(i, num) &&
            this.unUsedInCol(j, num) &&
            this.unUsedInBox(i - (i % 3), j - (j % 3), num)
        );
    }

    unUsedInRow(i, num) {
        for (let j = 0; j < 9; j++) {
            if (this.board[i][j] === num) return false;
        }
        return true;
    }

    unUsedInCol(j, num) {
        for (let i = 0; i < 9; i++) {
            if (this.board[i][j] === num) return false;
        }
        return true;
    }

    unUsedInBox(rowStart, colStart, num) {
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) {
                if (this.board[rowStart + i][colStart + j] === num) return false;
            }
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
            if (this.checkIfSafe(i, j, num)) {
                this.board[i][j] = num;
                if (this.fillRemaining(i, j + 1)) return true;
                this.board[i][j] = 0;
            }
        }
        return false;
    }

    removeNumbers(difficulty) {
        let count = 40; // medium
        if (difficulty === 'easy') count = 30;
        else if (difficulty === 'hard') count = 50;

        while (count !== 0) {
            let cellId = this.randomGenerator(81) - 1;
            let i = Math.floor(cellId / 9);
            let j = cellId % 9;
            
            if (j === -1) {
                cellId = 0;
                i = 0;
                j = 0;
            }

            if (this.board[i][j] !== 0) {
                count--;
                this.board[i][j] = 0;
            }
        }
    }

    isValidMove(row, col, num) {
        return this.solution[row][col] === num;
    }

    isSolved() {
        for (let i = 0; i < 9; i++) {
            for (let j = 0; j < 9; j++) {
                if (this.board[i][j] !== this.solution[i][j]) return false;
            }
        }
        return true;
    }
}
