class ChessGame {
    constructor() {
        this.board = this.createEmptyBoard();
        this.currentPlayer = 'white';
        this.selectedPiece = null;
        this.moveHistory = [];
        this.boardFlipped = false;
        this.gameOver = false;
        this.checkStatus = { white: false, black: false };
        this.aiEnabled = true;
        this.aiThinking = false;
        this.lastMove = null; // For en passant
        this.castlingRights = { white: { kingSide: true, queenSide: true }, black: { kingSide: true, queenSide: true } };
        this.playerPoints = { white: 2, black: 2 };
        this.shopMode = false;
        this.selectedShopPiece = null;
        this.highlightedSquares = new Set();
        this.arrows = [];
        this.isDrawingArrow = false;
        this.arrowStart = null;
        this.previousMove = null; // For highlighting the last move
        
        this.initializeGame();
    }

    createEmptyBoard() {
        const board = [];
        for (let rank = 0; rank < 8; rank++) {
            board[rank] = [];
            for (let file = 0; file < 8; file++) {
                board[rank][file] = null;
            }
        }
        return board;
    }

    initializeGame() {
        this.setupPieces();
        this.createBoard();
        this.bindEvents();
        this.updateDisplay();
    }

    setupPieces() {
        // Setup pawns
        for (let file = 0; file < 8; file++) {
            this.board[1][file] = { type: 'pawn', color: 'black', hasMoved: false };
            this.board[6][file] = { type: 'pawn', color: 'white', hasMoved: false };
        }

        // Setup other pieces
        const pieceOrder = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
        
        for (let file = 0; file < 8; file++) {
            this.board[0][file] = { type: pieceOrder[file], color: 'black', hasMoved: false };
            this.board[7][file] = { type: pieceOrder[file], color: 'white', hasMoved: false };
        }
    }

    createBoard() {
        const boardSquares = document.querySelector('.board-squares');
        boardSquares.innerHTML = '';

        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const square = document.createElement('div');
                const displayRank = this.boardFlipped ? 7 - rank : rank;
                const displayFile = this.boardFlipped ? 7 - file : file;
                
                square.className = `square ${(displayRank + displayFile) % 2 === 0 ? 'light' : 'dark'}`;
                square.dataset.rank = displayRank;
                square.dataset.file = displayFile;
                square.dataset.actualRank = rank;
                square.dataset.actualFile = file;
                
                const piece = this.board[rank][file];
                if (piece) {
                    const pieceElement = this.createPieceElement(piece, rank, file);
                    square.appendChild(pieceElement);
                }
                
                boardSquares.appendChild(square);
            }
        }
        
        // Restore highlights and redraw arrows
        this.restoreHighlights();
        this.drawArrows();
        
        // Highlight the previous move
        this.highlightPreviousMove();
    }

    createPieceElement(piece, rank, file) {
        const pieceElement = document.createElement('div');
        pieceElement.className = `piece ${piece.color}`;
        pieceElement.dataset.rank = rank;
        pieceElement.dataset.file = file;
        pieceElement.textContent = this.getPieceSymbol(piece);
        return pieceElement;
    }

    getPieceSymbol(piece) {
        const symbols = {
            'king': '♔',
            'queen': '♕',
            'rook': '♖',
            'bishop': '♗',
            'knight': '♘',
            'pawn': '♙'
        };
        return symbols[piece.type];
    }

    bindEvents() {
        // Board click events
        document.querySelector('.board-squares').addEventListener('click', (e) => {
            const square = e.target.closest('.square');
            if (!square) return;
            
            const rank = parseInt(square.dataset.actualRank);
            const file = parseInt(square.dataset.actualFile);
            this.handleSquareClick(rank, file, square);
        });

        // Right-click events for highlighting and arrows
        document.querySelector('.board-squares').addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const square = e.target.closest('.square');
            if (!square) return;
            
            const rank = parseInt(square.dataset.actualRank);
            const file = parseInt(square.dataset.actualFile);
            this.handleRightClick(rank, file, square, e);
        });

        // Mouse events for arrow drawing
        document.querySelector('.board-squares').addEventListener('mousedown', (e) => {
            if (e.button === 2) { // Right mouse button
                const square = e.target.closest('.square');
                if (!square) return;
                
                const rank = parseInt(square.dataset.actualRank);
                const file = parseInt(square.dataset.actualFile);
                this.startArrowDrawing(rank, file, e);
            }
        });

        document.querySelector('.board-squares').addEventListener('mousemove', (e) => {
            if (this.isDrawingArrow) {
                this.updateArrowDrawing(e);
            }
        });

        document.querySelector('.board-squares').addEventListener('mouseup', (e) => {
            if (e.button === 2 && this.isDrawingArrow) {
                this.finishArrowDrawing(e);
            }
        });

        // Button events
        document.getElementById('new-game-btn').addEventListener('click', () => {
            this.newGame();
        });

        document.getElementById('flip-board-btn').addEventListener('click', () => {
            this.flipBoard();
        });

        document.getElementById('ai-toggle-btn').addEventListener('click', () => {
            this.toggleAI();
        });

        document.getElementById('clear-highlights-btn').addEventListener('click', () => {
            this.clearHighlights();
        });

        document.getElementById('clear-arrows-btn').addEventListener('click', () => {
            this.clearArrows();
        });

        // Shop event bindings
        document.querySelectorAll('.shop-item').forEach(item => {
            item.addEventListener('click', (e) => {
                this.handleShopItemClick(e.currentTarget);
            });
        });
    }

    handleSquareClick(rank, file, squareElement) {
        // Don't allow moves if game is over
        if (this.gameOver) return;
        
        const piece = this.board[rank][file];
        
        // If in shop mode, try to place a purchased piece
        if (this.shopMode && this.selectedShopPiece) {
            if (!piece) { // Only place on empty squares
                this.placeShopPiece(rank, file);
            }
            return;
        }
        
        // If clicking on a piece of the current player, select it
        if (piece && piece.color === this.currentPlayer) {
            this.selectPiece(rank, file, squareElement);
            return;
        }
        
        // If a piece is selected and clicking on a valid move square
        if (this.selectedPiece && this.isValidMove(this.selectedPiece.rank, this.selectedPiece.file, rank, file)) {
            this.makeMove(this.selectedPiece.rank, this.selectedPiece.file, rank, file);
        }
        
        // Clear selection
        this.clearSelection();
    }

    selectPiece(rank, file, squareElement) {
        this.clearSelection();
        
        this.selectedPiece = { rank, file };
        squareElement.classList.add('selected');
        
        // Show valid moves
        this.showValidMoves(rank, file);
    }

    clearSelection() {
        if (this.selectedPiece) {
            document.querySelectorAll('.square').forEach(square => {
                square.classList.remove('selected', 'valid-move', 'valid-capture');
            });
            this.selectedPiece = null;
        }
    }

    showValidMoves(rank, file) {
        for (let targetRank = 0; targetRank < 8; targetRank++) {
            for (let targetFile = 0; targetFile < 8; targetFile++) {
                if (this.isValidMove(rank, file, targetRank, targetFile)) {
                    const targetSquare = this.getSquareElement(targetRank, targetFile);
                    if (targetSquare) {
                        const targetPiece = this.board[targetRank][targetFile];
                        if (targetPiece) {
                            targetSquare.classList.add('valid-capture');
                        } else {
                            targetSquare.classList.add('valid-move');
                        }
                    }
                }
            }
        }
    }

    getSquareElement(rank, file) {
        const displayRank = this.boardFlipped ? 7 - rank : rank;
        const displayFile = this.boardFlipped ? 7 - file : file;
        return document.querySelector(`[data-actual-rank="${rank}"][data-actual-file="${file}"]`);
    }

    isValidMove(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        if (!piece) return false;
        
        // Can't move to the same square
        if (fromRank === toRank && fromFile === toFile) return false;
        
        // Can't capture own piece
        const targetPiece = this.board[toRank][toFile];
        if (targetPiece && targetPiece.color === piece.color) return false;
        
        // Check if move would put own king in check
        if (this.wouldMovePutKingInCheck(fromRank, fromFile, toRank, toFile)) {
            return false;
        }
        
        // Basic movement validation based on piece type
        switch (piece.type) {
            case 'pawn':
                return this.isValidPawnMove(fromRank, fromFile, toRank, toFile);
            case 'rook':
                return this.isValidRookMove(fromRank, fromFile, toRank, toFile);
            case 'knight':
                return this.isValidKnightMove(fromRank, fromFile, toRank, toFile);
            case 'bishop':
                return this.isValidBishopMove(fromRank, fromFile, toRank, toFile);
            case 'queen':
                return this.isValidQueenMove(fromRank, fromFile, toRank, toFile);
            case 'king':
                return this.isValidKingMove(fromRank, fromFile, toRank, toFile);
            default:
                return false;
        }
    }

    isValidPawnMove(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        const direction = piece.color === 'white' ? -1 : 1;
        const startRank = piece.color === 'white' ? 6 : 1;
        
        // Forward move
        if (fromFile === toFile && toRank === fromRank + direction) {
            return !this.board[toRank][toFile];
        }
        
        // Initial two-square move
        if (fromFile === toFile && fromRank === startRank && toRank === fromRank + 2 * direction) {
            const middleRank = fromRank + direction;
            return !this.board[middleRank][toFile] && !this.board[toRank][toFile];
        }
        
        // Diagonal capture
        if (Math.abs(fromFile - toFile) === 1 && toRank === fromRank + direction) {
            return this.board[toRank][toFile] !== null;
        }
        
        // En passant
        if (Math.abs(fromFile - toFile) === 1 && toRank === fromRank + direction) {
            if (this.board[toRank][toFile] === null) {
                // Check if there's a pawn that just moved two squares
                const enPassantRank = piece.color === 'white' ? 3 : 4;
                if (toRank === enPassantRank && this.lastMove) {
                    const lastPiece = this.board[this.lastMove.toRank][this.lastMove.toFile];
                    if (lastPiece && 
                        lastPiece.type === 'pawn' && 
                        lastPiece.color !== piece.color &&
                        Math.abs(this.lastMove.fromRank - this.lastMove.toRank) === 2 &&
                        this.lastMove.toFile === toFile) {
                        return true;
                    }
                }
            }
        }
        
        return false;
    }

    isValidRookMove(fromRank, fromFile, toRank, toFile) {
        if (fromRank !== toRank && fromFile !== toFile) return false;
        
        const rankStep = fromRank === toRank ? 0 : (toRank - fromRank) / Math.abs(toRank - fromRank);
        const fileStep = fromFile === toFile ? 0 : (toFile - fromFile) / Math.abs(toFile - fromFile);
        
        let currentRank = fromRank + rankStep;
        let currentFile = fromFile + fileStep;
        
        while (currentRank !== toRank || currentFile !== toFile) {
            if (this.board[currentRank][currentFile]) return false;
            currentRank += rankStep;
            currentFile += fileStep;
        }
        
        return true;
    }

    isValidKnightMove(fromRank, fromFile, toRank, toFile) {
        const rankDiff = Math.abs(toRank - fromRank);
        const fileDiff = Math.abs(toFile - fromFile);
        return (rankDiff === 2 && fileDiff === 1) || (rankDiff === 1 && fileDiff === 2);
    }

    isValidBishopMove(fromRank, fromFile, toRank, toFile) {
        if (Math.abs(toRank - fromRank) !== Math.abs(toFile - fromFile)) return false;
        
        const rankStep = (toRank - fromRank) / Math.abs(toRank - fromRank);
        const fileStep = (toFile - fromFile) / Math.abs(toFile - fromFile);
        
        let currentRank = fromRank + rankStep;
        let currentFile = fromFile + fileStep;
        
        while (currentRank !== toRank && currentFile !== toFile) {
            if (this.board[currentRank][currentFile]) return false;
            currentRank += rankStep;
            currentFile += fileStep;
        }
        
        return true;
    }

    isValidQueenMove(fromRank, fromFile, toRank, toFile) {
        return this.isValidRookMove(fromRank, fromFile, toRank, toFile) || 
               this.isValidBishopMove(fromRank, fromFile, toRank, toFile);
    }

    isValidKingMove(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        
        // Normal king move
        if (Math.abs(toRank - fromRank) <= 1 && Math.abs(toFile - fromFile) <= 1) {
            return true;
        }
        
        // Castling
        if (fromRank === toRank && Math.abs(toFile - fromFile) === 2 && !piece.hasMoved) {
            const isKingSide = toFile > fromFile;
            const castlingSide = isKingSide ? 'kingSide' : 'queenSide';
            
            if (!this.castlingRights[piece.color][castlingSide]) {
                return false;
            }
            
            // Check if squares between king and rook are empty
            const rookFile = isKingSide ? 7 : 0;
            const rook = this.board[fromRank][rookFile];
            if (!rook || rook.type !== 'rook' || rook.color !== piece.color || rook.hasMoved) {
                return false;
            }
            
            // Check intermediate squares
            const startFile = Math.min(fromFile, toFile);
            const endFile = Math.max(fromFile, toFile);
            for (let file = startFile + 1; file < endFile; file++) {
                if (this.board[fromRank][file] !== null) {
                    return false;
                }
            }
            
            // Check if king is in check or would pass through check
            if (this.isKingInCheck(piece.color)) {
                return false;
            }
            
            const intermediateFile = fromFile + (isKingSide ? 1 : -1);
            if (this.isSquareUnderAttack(fromRank, intermediateFile, piece.color)) {
                return false;
            }
            
            if (this.isSquareUnderAttack(fromRank, toFile, piece.color)) {
                return false;
            }
            
            return true;
        }
        
        return false;
    }

    // Check if a move would put the moving player's king in check
    wouldMovePutKingInCheck(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        const targetPiece = this.board[toRank][toFile];
        
        // Temporarily make the move
        this.board[toRank][toFile] = piece;
        this.board[fromRank][fromFile] = null;
        
        // Check if king is in check after the move
        const kingInCheck = this.isKingInCheck(piece.color);
        
        // Undo the move
        this.board[fromRank][fromFile] = piece;
        this.board[toRank][toFile] = targetPiece;
        
        return kingInCheck;
    }

    // Check if a king of the specified color is in check
    isKingInCheck(color) {
        const kingPosition = this.findKing(color);
        if (!kingPosition) return false;
        
        return this.isSquareUnderAttack(kingPosition.rank, kingPosition.file, color);
    }

    // Find the position of a king of the specified color
    findKing(color) {
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece && piece.type === 'king' && piece.color === color) {
                    return { rank, file };
                }
            }
        }
        return null;
    }

    // Check if a square is under attack by the opponent
    isSquareUnderAttack(rank, file, defendingColor) {
        const attackingColor = defendingColor === 'white' ? 'black' : 'white';
        
        for (let r = 0; r < 8; r++) {
            for (let f = 0; f < 8; f++) {
                const piece = this.board[r][f];
                if (piece && piece.color === attackingColor) {
                    if (this.canPieceAttackSquare(r, f, rank, file)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    // Check if a piece can attack a specific square (ignoring check rules)
    canPieceAttackSquare(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        if (!piece) return false;
        
        // Can't attack own piece
        const targetPiece = this.board[toRank][toFile];
        if (targetPiece && targetPiece.color === piece.color) return false;
        
        // Check movement based on piece type
        switch (piece.type) {
            case 'pawn':
                return this.canPawnAttackSquare(fromRank, fromFile, toRank, toFile);
            case 'rook':
                return this.canRookAttackSquare(fromRank, fromFile, toRank, toFile);
            case 'knight':
                return this.canKnightAttackSquare(fromRank, fromFile, toRank, toFile);
            case 'bishop':
                return this.canBishopAttackSquare(fromRank, fromFile, toRank, toFile);
            case 'queen':
                return this.canQueenAttackSquare(fromRank, fromFile, toRank, toFile);
            case 'king':
                return this.canKingAttackSquare(fromRank, fromFile, toRank, toFile);
            default:
                return false;
        }
    }

    // Attack methods for each piece type (similar to move validation but without blocking)
    canPawnAttackSquare(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        const direction = piece.color === 'white' ? -1 : 1;
        
        // Diagonal attack
        return Math.abs(fromFile - toFile) === 1 && toRank === fromRank + direction;
    }

    canRookAttackSquare(fromRank, fromFile, toRank, toFile) {
        if (fromRank !== toRank && fromFile !== toFile) return false;
        
        const rankStep = fromRank === toRank ? 0 : (toRank - fromRank) / Math.abs(toRank - fromRank);
        const fileStep = fromFile === toFile ? 0 : (toFile - fromFile) / Math.abs(toFile - fromFile);
        
        let currentRank = fromRank + rankStep;
        let currentFile = fromFile + fileStep;
        
        while (currentRank !== toRank || currentFile !== toFile) {
            if (this.board[currentRank][currentFile]) return false;
            currentRank += rankStep;
            currentFile += fileStep;
        }
        
        return true;
    }

    canKnightAttackSquare(fromRank, fromFile, toRank, toFile) {
        const rankDiff = Math.abs(toRank - fromRank);
        const fileDiff = Math.abs(toFile - fromFile);
        return (rankDiff === 2 && fileDiff === 1) || (rankDiff === 1 && fileDiff === 2);
    }

    canBishopAttackSquare(fromRank, fromFile, toRank, toFile) {
        if (Math.abs(toRank - fromRank) !== Math.abs(toFile - fromFile)) return false;
        
        const rankStep = (toRank - fromRank) / Math.abs(toRank - fromRank);
        const fileStep = (toFile - fromFile) / Math.abs(toFile - fromFile);
        
        let currentRank = fromRank + rankStep;
        let currentFile = fromFile + fileStep;
        
        while (currentRank !== toRank && currentFile !== toFile) {
            if (this.board[currentRank][currentFile]) return false;
            currentRank += rankStep;
            currentFile += fileStep;
        }
        
        return true;
    }

    canQueenAttackSquare(fromRank, fromFile, toRank, toFile) {
        return this.canRookAttackSquare(fromRank, fromFile, toRank, toFile) || 
               this.canBishopAttackSquare(fromRank, fromFile, toRank, toFile);
    }

    canKingAttackSquare(fromRank, fromFile, toRank, toFile) {
        return Math.abs(toRank - fromRank) <= 1 && Math.abs(toFile - fromFile) <= 1;
    }

    // Check if the current player is in checkmate
    isCheckmate(color) {
        if (!this.isKingInCheck(color)) return false;
        
        // Check if any legal move can get out of check
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece && piece.color === color) {
                    for (let targetRank = 0; targetRank < 8; targetRank++) {
                        for (let targetFile = 0; targetFile < 8; targetFile++) {
                            if (this.isValidMove(rank, file, targetRank, targetFile)) {
                                return false; // Found a legal move
                            }
                        }
                    }
                }
            }
        }
        
        return true; // No legal moves found
    }

    // Check if the current player is in stalemate
    isStalemate(color) {
        if (this.isKingInCheck(color)) return false;
        
        // Check if any legal move exists
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece && piece.color === color) {
                    for (let targetRank = 0; targetRank < 8; targetRank++) {
                        for (let targetFile = 0; targetFile < 8; targetFile++) {
                            if (this.isValidMove(rank, file, targetRank, targetFile)) {
                                return false; // Found a legal move
                            }
                        }
                    }
                }
            }
        }
        
        return true; // No legal moves found
    }

    makeMove(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        const capturedPiece = this.board[toRank][toFile];
        
        // Handle en passant capture
        if (piece.type === 'pawn' && Math.abs(fromFile - toFile) === 1 && this.board[toRank][toFile] === null) {
            const enPassantRank = piece.color === 'white' ? 3 : 4;
            if (toRank === enPassantRank && this.lastMove) {
                const lastPiece = this.board[this.lastMove.toRank][this.lastMove.toFile];
                if (lastPiece && 
                    lastPiece.type === 'pawn' && 
                    lastPiece.color !== piece.color &&
                    Math.abs(this.lastMove.fromRank - this.lastMove.toRank) === 2 &&
                    this.lastMove.toFile === toFile) {
                    // Remove the en passant pawn
                    this.board[this.lastMove.toRank][this.lastMove.toFile] = null;
                    // Award points for en passant capture
                    this.awardPointsForCapture(lastPiece);
                }
            }
        }
        
        // Handle castling
        if (piece.type === 'king' && Math.abs(fromFile - toFile) === 2) {
            const isKingSide = toFile > fromFile;
            const rookFile = isKingSide ? 7 : 0;
            const newRookFile = isKingSide ? toFile - 1 : toFile + 1;
            
            // Move the rook
            const rook = this.board[fromRank][rookFile];
            this.board[fromRank][newRookFile] = rook;
            this.board[fromRank][rookFile] = null;
            rook.hasMoved = true;
        }
        
        // Award points for capture if there was one
        if (capturedPiece) {
            this.awardPointsForCapture(capturedPiece);
        }
        
        // Update board
        this.board[toRank][toFile] = piece;
        this.board[fromRank][fromFile] = null;
        
        // Mark piece as moved
        piece.hasMoved = true;
        
        // Check for pawn promotion
        if (piece.type === 'pawn' && (toRank === 0 || toRank === 7)) {
            this.promotePawn(toRank, toFile, piece.color);
            return; // Don't continue with normal move processing
        }
        
        // Update castling rights
        this.updateCastlingRights(fromRank, fromFile, toRank, toFile, piece);
        
        // Record move for en passant
        this.lastMove = { fromRank, fromFile, toRank, toFile };
        
        // Record the previous move for highlighting
        this.previousMove = { fromRank, fromFile, toRank, toFile, color: piece.color };
        
        // Record move
        const moveNotation = this.getMoveNotation(fromRank, fromFile, toRank, toFile, capturedPiece);
        this.moveHistory.push({
            player: this.currentPlayer,
            from: `${String.fromCharCode(97 + fromFile)}${8 - fromRank}`,
            to: `${String.fromCharCode(97 + toFile)}${8 - toRank}`,
            piece: piece.type,
            notation: moveNotation
        });
        
        // Switch players
        this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
        
        // Check for check, checkmate, and stalemate
        this.checkGameStatus();
        
        // Update display
        this.createBoard();
        this.updateDisplay();
        this.clearSelection();
        
        // If AI is enabled and it's black's turn, make AI move
        if (this.aiEnabled && this.currentPlayer === 'black' && !this.gameOver) {
            setTimeout(() => this.makeAIMove(), 100);
        }
    }

    getMoveNotation(fromRank, fromFile, toRank, toFile, capturedPiece) {
        const piece = this.board[toRank][toFile];
        const pieceSymbol = piece.type === 'pawn' ? '' : this.getPieceSymbol(piece);
        const fromSquare = `${String.fromCharCode(97 + fromFile)}${8 - fromRank}`;
        const toSquare = `${String.fromCharCode(97 + toFile)}${8 - toRank}`;
        const capture = capturedPiece ? 'x' : '';
        
        // Special move notation
        if (piece.type === 'king' && Math.abs(fromFile - toFile) === 2) {
            // Castling
            return toFile > fromFile ? 'O-O' : 'O-O-O';
        }
        
        if (piece.type === 'pawn') {
            // En passant
            if (Math.abs(fromFile - toFile) === 1 && !capturedPiece) {
                return `${String.fromCharCode(97 + fromFile)}x${toSquare} e.p.`;
            }
            // Pawn promotion (simplified)
            if (piece.color === 'white' && toRank === 0) {
                return `${toSquare}=Q`;
            }
            if (piece.color === 'black' && toRank === 7) {
                return `${toSquare}=Q`;
            }
        }
        
        return `${pieceSymbol}${capture}${toSquare}`;
    }

    newGame() {
        this.board = this.createEmptyBoard();
        this.currentPlayer = 'white';
        this.selectedPiece = null;
        this.moveHistory = [];
        this.gameOver = false;
        this.checkStatus = { white: false, black: false };
        this.aiThinking = false;
        this.lastMove = null;
        this.castlingRights = { white: { kingSide: true, queenSide: true }, black: { kingSide: true, queenSide: true } };
        this.playerPoints = { white: 2, black: 2 };
        this.shopMode = false;
        this.selectedShopPiece = null;
        this.highlightedSquares.clear();
        this.arrows = [];
        this.isDrawingArrow = false;
        this.arrowStart = null;
        this.previousMove = null;
        this.setupPieces();
        this.createBoard();
        this.updateDisplay();
    }

    flipBoard() {
        this.boardFlipped = !this.boardFlipped;
        this.createBoard();
    }

    updateDisplay() {
        if (this.gameOver) {
            document.getElementById('current-player').textContent = 'Game Over';
        } else if (this.aiThinking) {
            const depth = this.calculateOptimalDepth();
            document.getElementById('current-player').textContent = `AI is thinking... (Depth: ${depth})`;
        } else {
            document.getElementById('current-player').textContent = this.currentPlayer.charAt(0).toUpperCase() + this.currentPlayer.slice(1);
        }
        this.updateMoveHistory();
        this.updateCheckStatus();
        this.updatePlayerPoints();
    }

    updateMoveHistory() {
        const movesList = document.getElementById('moves-list');
        movesList.innerHTML = '';
        
        this.moveHistory.forEach((move, index) => {
            const moveEntry = document.createElement('div');
            moveEntry.className = 'move-entry';
            moveEntry.textContent = `${Math.floor(index / 2) + 1}. ${move.notation}`;
            movesList.appendChild(moveEntry);
        });
        
        movesList.scrollTop = movesList.scrollHeight;
    }

    checkGameStatus() {
        const nextPlayer = this.currentPlayer;
        
        // Check if next player is in check
        this.checkStatus[nextPlayer] = this.isKingInCheck(nextPlayer);
        
        // Check for checkmate
        if (this.isCheckmate(nextPlayer)) {
            this.gameOver = true;
            this.showGameOver(`${nextPlayer === 'white' ? 'Black' : 'White'} wins by checkmate!`);
            return;
        }
        
        // Check for stalemate
        if (this.isStalemate(nextPlayer)) {
            this.gameOver = true;
            this.showGameOver("Game is a draw by stalemate!");
            return;
        }
    }

    updateCheckStatus() {
        // Highlight kings in check
        document.querySelectorAll('.piece').forEach(pieceElement => {
            const rank = parseInt(pieceElement.dataset.rank);
            const file = parseInt(pieceElement.dataset.file);
            const piece = this.board[rank][file];
            
            if (piece && piece.type === 'king') {
                const square = pieceElement.closest('.square');
                if (this.isKingInCheck(piece.color)) {
                    square.classList.add('check');
                } else {
                    square.classList.remove('check');
                }
            }
        });
    }

    showGameOver(message) {
        // Create game over modal
        const modal = document.createElement('div');
        modal.className = 'game-over';
        modal.innerHTML = `
            <div class="game-over-content">
                <h2>${message}</h2>
                <button id="play-again-btn" class="btn">Play Again</button>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Add event listener for play again button
        document.getElementById('play-again-btn').addEventListener('click', () => {
            document.body.removeChild(modal);
            this.newGame();
        });
    }

    // AI Methods
    makeAIMove() {
        if (this.aiThinking || this.gameOver) return;
        
        this.aiThinking = true;
        this.updateDisplay(); // Show "AI thinking" message
        
        // Add a small delay to make AI moves feel more natural
        setTimeout(() => {
            const move = this.findBestMove();
            if (move) {
                if (move.type === 'purchase') {
                    // Handle AI purchase
                    this.makeAIPurchase(move);
                } else {
                    // Handle regular move
                    this.makeMove(move.fromRank, move.fromFile, move.toRank, move.toFile);
                }
            }
            this.aiThinking = false;
            this.updateDisplay();
        }, 500);
    }

    promotePawn(rank, file, color) {
        // Create promotion modal
        const modal = document.createElement('div');
        modal.className = 'promotion-modal';
        modal.innerHTML = `
            <div class="promotion-content">
                <h3>Choose Promotion Piece</h3>
                <div class="promotion-options">
                    <div class="promotion-option" data-piece="queen">
                        <span class="piece-symbol ${color}">♕</span>
                        <span class="piece-name">Queen</span>
                    </div>
                    <div class="promotion-option" data-piece="rook">
                        <span class="piece-symbol ${color}">♖</span>
                        <span class="piece-name">Rook</span>
                    </div>
                    <div class="promotion-option" data-piece="bishop">
                        <span class="piece-symbol ${color}">♗</span>
                        <span class="piece-name">Bishop</span>
                    </div>
                    <div class="promotion-option" data-piece="knight">
                        <span class="piece-symbol ${color}">♘</span>
                        <span class="piece-name">Knight</span>
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Add event listeners for promotion options
        modal.querySelectorAll('.promotion-option').forEach(option => {
            option.addEventListener('click', () => {
                const pieceType = option.dataset.piece;
                this.completePromotion(rank, file, color, pieceType);
                document.body.removeChild(modal);
            });
        });
    }

    completePromotion(rank, file, color, pieceType) {
        // Replace pawn with promoted piece
        this.board[rank][file] = {
            type: pieceType,
            color: color,
            hasMoved: false
        };
        
        // Record the promotion move
        const fromFile = file; // Pawn was already moved to this file
        const fromRank = color === 'white' ? 6 : 1; // Starting rank for pawns
        
        // Record the previous move for highlighting
        this.previousMove = { fromRank: fromRank, fromFile: fromFile, toRank: rank, toFile: file, color: color };
        
        this.moveHistory.push({
            player: this.currentPlayer,
            from: `${String.fromCharCode(97 + fromFile)}${8 - fromRank}`,
            to: `${String.fromCharCode(97 + file)}${8 - rank}`,
            piece: 'pawn',
            notation: `${String.fromCharCode(97 + file)}${8 - rank}=${this.getPieceSymbol({ type: pieceType, color: color })}`,
            isPromotion: true
        });
        
        // Switch players
        this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
        
        // Check for check, checkmate, and stalemate
        this.checkGameStatus();
        
        // Update display
        this.createBoard();
        this.updateDisplay();
        this.clearSelection();
        
        // If AI is enabled and it's black's turn, make AI move
        if (this.aiEnabled && this.currentPlayer === 'black' && !this.gameOver) {
            setTimeout(() => this.makeAIMove(), 100);
        }
    }

    makeAIPurchase(move) {
        if (!move || move.type !== 'purchase') return;
        
        // Deduct points
        this.playerPoints.black -= move.cost;
        
        // Place the piece
        this.board[move.rank][move.file] = {
            type: move.pieceType,
            color: 'black',
            hasMoved: false
        };
        
        // Record the previous move for highlighting (AI purchase)
        this.previousMove = { fromRank: -1, fromFile: -1, toRank: move.rank, toFile: move.file, color: 'black', isPurchase: true };
        
        // Record the purchase move
        this.moveHistory.push({
            player: 'black',
            from: 'SHOP',
            to: `${String.fromCharCode(97 + move.file)}${8 - move.rank}`,
            piece: move.pieceType,
            notation: `AI buys ${move.pieceType} (${move.cost} pts)`,
            isPurchase: true
        });
        
        // Check for check, checkmate, and stalemate
        this.checkGameStatus();
        
        // Switch players
        this.currentPlayer = 'white';
        
        // Update display
        this.createBoard();
        this.updateDisplay();
    }

    findBestMove() {
        // First, evaluate if buying a piece would be better than moving
        const bestPurchase = this.findBestPurchase();
        const bestMove = this.findBestRegularMove();
        
        if (bestPurchase && bestMove) {
            // Compare purchase vs move
            if (bestPurchase.score > bestMove.score) {
                return bestPurchase;
            }
        }
        
        return bestMove || bestPurchase;
    }

    findBestPurchase() {
        if (this.playerPoints.black <= 0) return null;
        
        const possiblePurchases = [];
        const pieceValues = { 'pawn': 1, 'knight': 3, 'bishop': 3, 'rook': 5, 'queen': 9 };
        
        // Find all possible purchase locations
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                if (this.board[rank][file] === null) {
                    // Evaluate each piece type that can be afforded
                    for (const [pieceType, cost] of Object.entries(pieceValues)) {
                        if (this.playerPoints.black >= cost) {
                            const purchase = {
                                type: 'purchase',
                                pieceType: pieceType,
                                cost: cost,
                                rank: rank,
                                file: file,
                                score: 0
                            };
                            
                            // Evaluate the purchase
                            purchase.score = this.evaluatePurchase(purchase);
                            possiblePurchases.push(purchase);
                        }
                    }
                }
            }
        }
        
        if (possiblePurchases.length === 0) return null;
        
        // Return the best purchase
        return possiblePurchases.reduce((best, current) => 
            current.score > best.score ? current : best
        );
    }

    findBestRegularMove() {
        const possibleMoves = this.getAllPossibleMoves('black');
        if (possibleMoves.length === 0) return null;
        
        // Filter out obviously bad moves first
        const filteredMoves = this.filterBadMoves(possibleMoves);
        
        // Log filtering efficiency for debugging
        if (possibleMoves.length > filteredMoves.length) {
            console.log(`AI filtered ${possibleMoves.length - filteredMoves.length} bad moves (${filteredMoves.length}/${possibleMoves.length} remaining)`);
        }
        
        // Use adaptive depth based on game situation
        const depth = this.calculateOptimalDepth();
        
        // Use minimax with alpha-beta pruning for stronger play
        let bestMove = null;
        let bestScore = -Infinity;
        const alpha = -Infinity;
        const beta = Infinity;
        
        for (const move of filteredMoves) {
            // Make the move
            const originalBoard = this.makeTemporaryMove(move);
            
            // Evaluate the position
            const score = this.minimax(depth - 1, false, alpha, beta, originalBoard);
            
            // Undo the move
            this.undoTemporaryMove(move, originalBoard);
            
            if (score > bestScore) {
                bestScore = score;
                bestMove = move;
            }
        }
        
        if (bestMove) {
            bestMove.score = bestScore;
        }
        
        return bestMove;
    }

    getAllPossibleMoves(color) {
        const moves = [];
        
        // Early exit for common cases
        if (this.gameOver) return moves;
        
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece && piece.color === color) {
                    // Optimize by checking only reasonable target squares
                    const targetRanks = piece.type === 'pawn' ? 
                        (piece.color === 'white' ? [rank - 1, rank - 2] : [rank + 1, rank + 2]) :
                        Array.from({length: 8}, (_, i) => i);
                    
                    for (let targetRank of targetRanks) {
                        if (targetRank < 0 || targetRank > 7) continue;
                        
                        const targetFiles = piece.type === 'knight' ? 
                            [file - 2, file - 1, file + 1, file + 2] :
                            Array.from({length: 8}, (_, i) => i);
                        
                        for (let targetFile of targetFiles) {
                            if (targetFile < 0 || targetFile > 7) continue;
                            
                            if (this.isValidMove(rank, file, targetRank, targetFile)) {
                                moves.push({
                                    fromRank: rank,
                                    fromFile: file,
                                    toRank: targetRank,
                                    toFile: targetFile,
                                    piece: piece
                                });
                            }
                        }
                    }
                }
            }
        }
        
        return moves;
    }

    evaluateMove(move) {
        let score = 0;
        
        // Base piece values
        const pieceValues = {
            'pawn': 100,
            'knight': 320,
            'bishop': 330,
            'rook': 500,
            'queen': 900,
            'king': 20000
        };
        
        // Capture value
        const targetPiece = this.board[move.toRank][move.toFile];
        if (targetPiece) {
            score += pieceValues[targetPiece.type] * 10; // Prioritize captures
        }
        
        // Position bonus for pawns (encourage advancement)
        if (move.piece.type === 'pawn') {
            if (move.piece.color === 'black') {
                score += (7 - move.toRank) * 10; // Black pawns want to move down
            } else {
                score += move.toRank * 10; // White pawns want to move up
            }
        }
        
        // Center control for knights and bishops
        if (move.piece.type === 'knight' || move.piece.type === 'bishop') {
            const centerDistance = Math.abs(3.5 - move.toRank) + Math.abs(3.5 - move.toFile);
            score += (7 - centerDistance) * 5;
        }
        
        // Rook on open files
        if (move.piece.type === 'rook') {
            if (this.isFileOpen(move.toFile)) {
                score += 30;
            }
        }
        
        // King safety (avoid moving king early)
        if (move.piece.type === 'king' && !move.piece.hasMoved) {
            score -= 50;
        }
        
        // Check bonus
        if (this.wouldMoveGiveCheck(move.fromRank, move.fromFile, move.toRank, move.toFile)) {
            score += 50;
        }
        
        // Prevent opponent from capturing this piece
        const opponentColor = move.piece.color === 'white' ? 'black' : 'white';
        if (this.isSquareUnderAttack(move.toRank, move.toFile, opponentColor)) {
            score -= pieceValues[move.piece.type] / 10;
        }
        
        return score;
    }

    evaluatePurchase(purchase) {
        let score = 0;
        
        // Base piece values
        const pieceValues = {
            'pawn': 100,
            'knight': 320,
            'bishop': 330,
            'rook': 500,
            'queen': 900,
            'king': 20000
        };
        
        // Base value of the piece being purchased
        score += pieceValues[purchase.pieceType];
        
        // Position evaluation for the placement
        score += this.evaluatePurchasePosition(purchase);
        
        // Tactical opportunities
        score += this.evaluatePurchaseTactics(purchase);
        
        // Strategic considerations
        score += this.evaluatePurchaseStrategy(purchase);
        
        // Cost efficiency (prefer cheaper pieces for better value)
        score += (10 - purchase.cost) * 5;
        
        return score;
    }

    evaluatePurchasePosition(purchase) {
        let score = 0;
        const { rank, file, pieceType } = purchase;
        
        // Pawn placement strategy
        if (pieceType === 'pawn') {
            // Encourage pawn advancement
            score += (7 - rank) * 15;
            
            // Bonus for center pawns
            if (file >= 2 && file <= 5) {
                score += 20;
            }
            
            // Bonus for creating pawn chains
            score += this.evaluatePawnChainPotential(rank, file);
        }
        
        // Knight and bishop placement
        if (pieceType === 'knight' || pieceType === 'bishop') {
            // Center control
            const centerDistance = Math.abs(3.5 - rank) + Math.abs(3.5 - file);
            score += (7 - centerDistance) * 10;
            
            // Development bonus
            if (rank > 1) {
                score += 25;
            }
        }
        
        // Rook placement
        if (pieceType === 'rook') {
            // Open files
            if (this.isFileOpen(file)) {
                score += 40;
            }
            
            // Seventh rank (attacking potential)
            if (rank === 1) {
                score += 30;
            }
        }
        
        // Queen placement
        if (pieceType === 'queen') {
            // Flexible positioning
            score += 20;
            
            // Avoid early queen development
            if (rank > 2) {
                score += 15;
            }
        }
        
        return score;
    }

    evaluatePurchaseTactics(purchase) {
        let score = 0;
        const { rank, file, pieceType } = purchase;
        
        // Check if the piece can immediately give check
        const tempBoard = JSON.parse(JSON.stringify(this.board));
        tempBoard[rank][file] = { type: pieceType, color: 'black', hasMoved: false };
        
        // Temporarily replace the board to check for check
        const originalBoard = this.board;
        this.board = tempBoard;
        
        if (this.isKingInCheck('white')) {
            score += 100; // Significant bonus for immediate check
        }
        
        // Check for fork opportunities
        score += this.evaluateForkPotential(rank, file, pieceType) * 50;
        
        // Check for pin opportunities
        score += this.evaluatePinPotential(rank, file, pieceType) * 30;
        
        // Restore original board
        this.board = originalBoard;
        
        return score;
    }

    evaluatePurchaseStrategy(purchase) {
        let score = 0;
        const { rank, file, pieceType } = purchase;
        
        // Material development
        if (pieceType !== 'pawn') {
            score += 20; // Encourage piece development
        }
        
        // Board control
        if (rank <= 3) { // Close to opponent's territory
            score += 15;
        }
        
        // Defensive considerations
        if (this.isSquareUnderAttack(rank, file, 'white')) {
            score -= 30; // Penalty for placing piece under attack
        }
        
        // Support for other pieces
        score += this.evaluateSupportValue(rank, file, pieceType);
        
        return score;
    }

    evaluatePawnChainPotential(rank, file) {
        let score = 0;
        
        // Check for adjacent friendly pawns
        for (let r = rank + 1; r < 8; r++) {
            if (this.board[r][file] && this.board[r][file].type === 'pawn' && this.board[r][file].color === 'black') {
                score += 15; // Bonus for pawn chain
                break;
            }
        }
        
        // Check for diagonal pawn support
        if (file > 0 && this.board[rank + 1][file - 1] && 
            this.board[rank + 1][file - 1].type === 'pawn' && 
            this.board[rank + 1][file - 1].color === 'black') {
            score += 10;
        }
        
        if (file < 7 && this.board[rank + 1][file + 1] && 
            this.board[rank + 1][file + 1].type === 'pawn' && 
            this.board[rank + 1][file + 1].color === 'black') {
            score += 10;
        }
        
        return score;
    }

    evaluateForkPotential(rank, file, pieceType) {
        let potential = 0;
        
        if (pieceType === 'knight') {
            // Knights are great for forks
            potential = 2;
        } else if (pieceType === 'pawn') {
            // Pawns can fork in some positions
            potential = 0.5;
        }
        
        return potential;
    }

    evaluatePinPotential(rank, file, pieceType) {
        let potential = 0;
        
        if (pieceType === 'bishop' || pieceType === 'rook' || pieceType === 'queen') {
            potential = 1.5; // These pieces are excellent for pins
        }
        
        return potential;
    }

    evaluateSupportValue(rank, file, pieceType) {
        let score = 0;
        
        // Check if this piece can support other pieces
        if (pieceType === 'pawn') {
            // Pawns can support other pieces
            if (file > 0 && this.board[rank + 1][file - 1] && 
                this.board[rank + 1][file - 1].type === 'pawn' && 
                this.board[rank + 1][file - 1].color === 'black') {
                score += 15;
            }
            
            if (file < 7 && this.board[rank + 1][file + 1] && 
                this.board[rank + 1][file + 1].type === 'pawn' && 
                this.board[rank + 1][file + 1].color === 'black') {
                score += 15;
            }
        }
        
        return score;
    }

    // Minimax algorithm with alpha-beta pruning
    minimax(depth, isMaximizing, alpha, beta, originalBoard) {
        if (depth === 0) {
            return this.evaluatePosition();
        }
        
        const currentColor = isMaximizing ? 'black' : 'white';
        const possibleMoves = this.getAllPossibleMoves(currentColor);
        
        if (possibleMoves.length === 0) {
            // Checkmate or stalemate
            if (this.isKingInCheck(currentColor)) {
                return isMaximizing ? -10000 : 10000; // Checkmate
            } else {
                return 0; // Stalemate
            }
        }
        
        if (isMaximizing) {
            let maxScore = -Infinity;
            for (const move of possibleMoves) {
                const originalBoardState = this.makeTemporaryMove(move);
                const score = this.minimax(depth - 1, false, alpha, beta, originalBoardState);
                this.undoTemporaryMove(move, originalBoardState);
                
                maxScore = Math.max(maxScore, score);
                alpha = Math.max(alpha, score);
                if (beta <= alpha) break; // Alpha-beta pruning
            }
            return maxScore;
        } else {
            let minScore = Infinity;
            for (const move of possibleMoves) {
                const originalBoardState = this.makeTemporaryMove(move);
                const score = this.minimax(depth - 1, true, alpha, beta, originalBoardState);
                this.undoTemporaryMove(move, originalBoardState);
                
                minScore = Math.min(minScore, score);
                beta = Math.min(beta, score);
                if (beta <= alpha) break; // Alpha-beta pruning
            }
            return minScore;
        }
    }

    // Make a temporary move for AI analysis
    makeTemporaryMove(move) {
        const originalBoard = JSON.parse(JSON.stringify(this.board));
        const originalLastMove = this.lastMove;
        const originalCastlingRights = JSON.parse(JSON.stringify(this.castlingRights));
        
        // Make the move
        this.board[move.toRank][move.toFile] = move.piece;
        this.board[move.fromRank][move.fromFile] = null;
        move.piece.hasMoved = true;
        
        // Handle special moves
        if (move.piece.type === 'king' && Math.abs(move.fromFile - move.toFile) === 2) {
            // Castling
            const isKingSide = move.toFile > move.fromFile;
            const rookFile = isKingSide ? 7 : 0;
            const newRookFile = isKingSide ? move.toFile - 1 : move.toFile + 1;
            
            const rook = this.board[move.fromRank][rookFile];
            this.board[move.fromRank][newRookFile] = rook;
            this.board[move.fromRank][rookFile] = null;
            rook.hasMoved = true;
        }
        
        // Handle pawn promotion (AI always promotes to queen for analysis)
        if (move.piece.type === 'pawn' && (move.toRank === 0 || move.toRank === 7)) {
            move.piece.type = 'queen';
        }
        
        this.lastMove = { fromRank: move.fromRank, fromFile: move.fromFile, toRank: move.toRank, toFile: move.toFile };
        
        return { originalBoard, originalLastMove, originalCastlingRights };
    }

    // Undo a temporary move
    undoTemporaryMove(move, originalState) {
        this.board = originalState.originalBoard;
        this.lastMove = originalState.originalLastMove;
        this.castlingRights = originalState.originalCastlingRights;
    }

    // Evaluate the current board position
    evaluatePosition() {
        let score = 0;
        
        const pieceValues = {
            'pawn': 100,
            'knight': 320,
            'bishop': 330,
            'rook': 500,
            'queen': 900,
            'king': 20000
        };
        
        // Material count
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece) {
                    const value = pieceValues[piece.type];
                    if (piece.color === 'black') {
                        score += value;
                    } else {
                        score -= value;
                    }
                }
            }
        }
        
        // Position evaluation
        score += this.evaluatePositionalAdvantage();
        
        // King safety
        score += this.evaluateKingSafety();
        
        // Pawn structure
        score += this.evaluatePawnStructure();
        
        // Development and control
        score += this.evaluateDevelopment();
        
        return score;
    }

    evaluatePositionalAdvantage() {
        let score = 0;
        
        // Center control
        const centerSquares = [[3, 3], [3, 4], [4, 3], [4, 4]];
        for (const [rank, file] of centerSquares) {
            if (this.board[rank][file]) {
                const piece = this.board[rank][file];
                if (piece.color === 'black') score += 20;
                else score -= 20;
            }
        }
        
        // Extended center
        const extendedCenter = [[2, 2], [2, 3], [2, 4], [2, 5], [3, 2], [3, 5], [4, 2], [4, 5], [5, 2], [5, 3], [5, 4], [5, 5]];
        for (const [rank, file] of extendedCenter) {
            if (this.board[rank][file]) {
                const piece = this.board[rank][file];
                if (piece.color === 'black') score += 10;
                else score -= 10;
            }
        }
        
        return score;
    }

    evaluateKingSafety() {
        let score = 0;
        
        // Penalize moving king early
        const whiteKing = this.findKing('white');
        const blackKing = this.findKing('black');
        
        if (whiteKing && whiteKing.rank === 7 && whiteKing.file === 4) score += 30;
        if (blackKing && blackKing.rank === 0 && blackKing.file === 4) score -= 30;
        
        return score;
    }

    evaluatePawnStructure() {
        let score = 0;
        
        // Doubled pawns penalty
        for (let file = 0; file < 8; file++) {
            let whitePawns = 0, blackPawns = 0;
            for (let rank = 0; rank < 8; rank++) {
                const piece = this.board[rank][file];
                if (piece && piece.type === 'pawn') {
                    if (piece.color === 'white') whitePawns++;
                    else blackPawns++;
                }
            }
            if (whitePawns > 1) score -= 20 * (whitePawns - 1);
            if (blackPawns > 1) score += 20 * (blackPawns - 1);
        }
        
        return score;
    }

    evaluateDevelopment() {
        let score = 0;
        
        // Encourage piece development
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece && piece.type !== 'pawn' && piece.type !== 'king') {
                    if (piece.color === 'black' && rank > 1) score += 15;
                    if (piece.color === 'white' && rank < 6) score -= 15;
                }
            }
        }
        
        return score;
    }

    isFileOpen(file) {
        for (let rank = 0; rank < 8; rank++) {
            if (this.board[rank][file] && this.board[rank][file].type === 'pawn') {
                return false;
            }
        }
        return true;
    }

    wouldMoveGiveCheck(fromRank, fromFile, toRank, toFile) {
        const piece = this.board[fromRank][fromFile];
        const targetPiece = this.board[toRank][toFile];
        
        // Temporarily make the move
        this.board[toRank][toFile] = piece;
        this.board[fromRank][fromFile] = null;
        
        // Check if opponent king is in check
        const opponentColor = piece.color === 'white' ? 'black' : 'white';
        const givesCheck = this.isKingInCheck(opponentColor);
        
        // Undo the move
        this.board[fromRank][fromFile] = piece;
        this.board[toRank][toFile] = targetPiece;
        
        return givesCheck;
    }

    updateCastlingRights(fromRank, fromFile, toRank, toFile, piece) {
        const color = piece.color;
        
        // If king moves, lose all castling rights
        if (piece.type === 'king') {
            this.castlingRights[color].kingSide = false;
            this.castlingRights[color].queenSide = false;
        }
        
        // If rook moves, lose castling rights on that side
        if (piece.type === 'rook') {
            if (fromFile === 0) { // Queen's rook
                this.castlingRights[color].queenSide = false;
            } else if (fromFile === 7) { // King's rook
                this.castlingRights[color].kingSide = false;
            }
        }
        
        // If opponent captures rook, lose castling rights
        const opponentColor = color === 'white' ? 'black' : 'white';
        if (piece.type === 'king' || piece.type === 'rook') {
            if (toFile === 0) {
                this.castlingRights[opponentColor].queenSide = false;
            } else if (toFile === 7) {
                this.castlingRights[opponentColor].kingSide = false;
            }
        }
    }

    toggleAI() {
        this.aiEnabled = !this.aiEnabled;
        const button = document.getElementById('ai-toggle-btn');
        button.textContent = this.aiEnabled ? 'AI: ON' : 'AI: OFF';
        
        // If AI is turned on and it's black's turn, make a move
        if (this.aiEnabled && this.currentPlayer === 'black' && !this.gameOver) {
            setTimeout(() => this.makeAIMove(), 300);
        }
    }

    // Shop Methods
    handleShopItemClick(shopItem) {
        if (this.gameOver || this.aiThinking) return;
        
        const pieceType = shopItem.dataset.piece;
        const cost = parseInt(shopItem.dataset.cost);
        
        // Check if player has enough points
        if (this.playerPoints[this.currentPlayer] >= cost) {
            // Select the piece for purchase
            this.selectShopPiece(pieceType, cost);
        } else {
            // Show insufficient points message
            this.showInsufficientPointsMessage();
        }
    }

    selectShopPiece(pieceType, cost) {
        // Clear previous shop selection
        document.querySelectorAll('.shop-item').forEach(item => {
            item.classList.remove('selected');
        });
        
        // Select new piece
        const shopItem = document.querySelector(`[data-piece="${pieceType}"]`);
        shopItem.classList.add('selected');
        
        this.selectedShopPiece = { type: pieceType, cost: cost };
        this.shopMode = true;
        
        // Update instructions
        document.querySelector('.shop-instructions p').textContent = 
            `Selected: ${pieceType} (${cost} pts). Click an empty square to place it!`;
    }

    showInsufficientPointsMessage() {
        const originalText = document.querySelector('.shop-instructions p').textContent;
        document.querySelector('.shop-instructions p').textContent = 'Insufficient points!';
        
        setTimeout(() => {
            document.querySelector('.shop-instructions p').textContent = originalText;
        }, 2000);
    }

    placeShopPiece(rank, file) {
        if (!this.selectedShopPiece || this.board[rank][file] !== null) return;
        
        const pieceType = this.selectedShopPiece.type;
        const cost = this.selectedShopPiece.cost;
        
        // Deduct points
        this.playerPoints[this.currentPlayer] -= cost;
        
        // Place the piece
        this.board[rank][file] = {
            type: pieceType,
            color: this.currentPlayer,
            hasMoved: false
        };
        
        // Record the purchase move
        this.moveHistory.push({
            player: this.currentPlayer,
            from: 'SHOP',
            to: `${String.fromCharCode(97 + file)}${8 - rank}`,
            piece: pieceType,
            notation: `Buy ${pieceType} (${cost} pts)`,
            isPurchase: true
        });
        
        // Exit shop mode
        this.exitShopMode();
        
        // Check for check, checkmate, and stalemate BEFORE switching players
        this.checkGameStatus();
        
        // Only switch players if the game isn't over
        if (!this.gameOver) {
            this.currentPlayer = this.currentPlayer === 'white' ? 'black' : 'white';
            
            // Update display
            this.createBoard();
            this.updateDisplay();
            
                    // If AI is enabled and it's black's turn, make AI move
        if (this.aiEnabled && this.currentPlayer === 'black' && !this.gameOver) {
            setTimeout(() => this.makeAIMove(), 100);
        }
        } else {
            // Game is over, just update display
            this.createBoard();
            this.updateDisplay();
        }
    }

    exitShopMode() {
        this.shopMode = false;
        this.selectedShopPiece = null;
        
        // Clear shop selection
        document.querySelectorAll('.shop-item').forEach(item => {
            item.classList.remove('selected');
        });
        
        // Reset instructions
        document.querySelector('.shop-instructions p').textContent = 
            'Click a piece to buy it, then click an empty square to place it!';
    }

    // Award points for captures
    awardPointsForCapture(capturedPiece) {
        const pieceValues = {
            'pawn': 1,
            'knight': 3,
            'bishop': 3,
            'rook': 5,
            'queen': 9,
            'king': 0 // No points for king (game ends anyway)
        };
        
        const points = pieceValues[capturedPiece.type];
        if (points > 0) {
            this.playerPoints[this.currentPlayer] += points;
        }
    }

    updatePlayerPoints() {
        document.getElementById('white-points').textContent = this.playerPoints.white;
        document.getElementById('black-points').textContent = this.playerPoints.black;
    }

    // Highlighting and Arrow Methods
    handleRightClick(rank, file, squareElement, event) {
        const squareKey = `${rank},${file}`;
        
        if (this.highlightedSquares.has(squareKey)) {
            // Remove highlight
            this.highlightedSquares.delete(squareKey);
            squareElement.classList.remove('highlighted');
        } else {
            // Add highlight
            this.highlightedSquares.add(squareKey);
            squareElement.classList.add('highlighted');
        }
    }

    startArrowDrawing(rank, file, event) {
        this.isDrawingArrow = true;
        this.arrowStart = { rank, file, x: event.clientX, y: event.clientY };
        
        // Create temporary arrow element
        this.tempArrow = document.createElement('div');
        this.tempArrow.className = 'temp-arrow';
        document.body.appendChild(this.tempArrow);
    }

    updateArrowDrawing(event) {
        if (!this.isDrawingArrow || !this.tempArrow) return;
        
        const startX = this.arrowStart.x;
        const startY = this.arrowStart.y;
        const endX = event.clientX;
        const endY = event.clientY;
        
        // Calculate arrow properties
        const length = Math.sqrt(Math.pow(endX - startX, 2) + Math.pow(endY - startY, 2));
        const angle = Math.atan2(endY - startY, endX - startX) * 180 / Math.PI;
        
        // Position and style the arrow
        this.tempArrow.style.left = startX + 'px';
        this.tempArrow.style.top = startY + 'px';
        this.tempArrow.style.width = length + 'px';
        this.tempArrow.style.transform = `rotate(${angle}deg)`;
        this.tempArrow.style.transformOrigin = '0 50%';
    }

    finishArrowDrawing(event) {
        if (!this.isDrawingArrow || !this.arrowStart) return;
        
        const square = event.target.closest('.square');
        if (square) {
            const endRank = parseInt(square.dataset.actualRank);
            const endFile = parseInt(square.dataset.actualFile);
            
            // Create permanent arrow
            this.createArrow(this.arrowStart.rank, this.arrowStart.file, endRank, endFile);
        }
        
        // Clean up
        this.isDrawingArrow = false;
        this.arrowStart = null;
        if (this.tempArrow) {
            document.body.removeChild(this.tempArrow);
            this.tempArrow = null;
        }
    }

    createArrow(fromRank, fromFile, toRank, toFile) {
        const arrow = {
            from: { rank: fromRank, file: fromFile },
            to: { rank: toRank, file: toFile },
            id: Date.now()
        };
        
        this.arrows.push(arrow);
        this.drawArrows();
    }

    drawArrows() {
        // Remove existing arrows
        document.querySelectorAll('.chess-arrow').forEach(arrow => arrow.remove());
        
        // Draw all arrows
        this.arrows.forEach(arrow => {
            this.drawSingleArrow(arrow);
        });
    }

    drawSingleArrow(arrow) {
        const fromSquare = this.getSquareElement(arrow.from.rank, arrow.from.file);
        const toSquare = this.getSquareElement(arrow.to.rank, arrow.to.file);
        
        if (!fromSquare || !toSquare) return;
        
        const fromRect = fromSquare.getBoundingClientRect();
        const toRect = toSquare.getBoundingClientRect();
        
        const fromX = fromRect.left + fromRect.width / 2;
        const fromY = fromRect.top + fromRect.height / 2;
        const toX = toRect.left + toRect.width / 2;
        const toY = toRect.top + toRect.height / 2;
        
        // Create SVG arrow
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'chess-arrow');
        svg.style.position = 'absolute';
        svg.style.top = '0';
        svg.style.left = '0';
        svg.style.width = '100%';
        svg.style.height = '100%';
        svg.style.pointerEvents = 'none';
        svg.style.zIndex = '100';
        
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', fromX);
        line.setAttribute('y1', fromY);
        line.setAttribute('x2', toX);
        line.setAttribute('y2', toY);
        line.setAttribute('stroke', '#ff6b6b');
        line.setAttribute('stroke-width', '3');
        line.setAttribute('marker-end', 'url(#arrowhead)');
        
        // Create arrowhead marker
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');
        marker.setAttribute('id', 'arrowhead');
        marker.setAttribute('markerWidth', '10');
        marker.setAttribute('markerHeight', '7');
        marker.setAttribute('refX', '9');
        marker.setAttribute('refY', '3.5');
        marker.setAttribute('orient', 'auto');
        
        const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        polygon.setAttribute('points', '0 0, 10 3.5, 0 7');
        polygon.setAttribute('fill', '#ff6b6b');
        
        marker.appendChild(polygon);
        defs.appendChild(marker);
        svg.appendChild(defs);
        svg.appendChild(line);
        
        document.body.appendChild(svg);
    }

    clearHighlights() {
        this.highlightedSquares.clear();
        document.querySelectorAll('.square.highlighted').forEach(square => {
            square.classList.remove('highlighted');
        });
    }

    clearArrows() {
        this.arrows = [];
        document.querySelectorAll('.chess-arrow').forEach(arrow => arrow.remove());
    }

    restoreHighlights() {
        this.highlightedSquares.forEach(squareKey => {
            const [rank, file] = squareKey.split(',').map(Number);
            const square = this.getSquareElement(rank, file);
            if (square) {
                square.classList.add('highlighted');
            }
        });
    }

    highlightPreviousMove() {
        // Clear previous move highlighting
        document.querySelectorAll('.square.previous-move-from, .square.previous-move-to').forEach(square => {
            square.classList.remove('previous-move-from', 'previous-move-to');
        });
        
        if (!this.previousMove) return;
        
        // Highlight the starting square (from)
        if (this.previousMove.fromRank >= 0 && this.previousMove.fromFile >= 0) {
            const fromSquare = this.getSquareElement(this.previousMove.fromRank, this.previousMove.fromFile);
            if (fromSquare) {
                fromSquare.classList.add('previous-move-from');
            }
        }
        
        // Highlight the ending square (to)
        const toSquare = this.getSquareElement(this.previousMove.toRank, this.previousMove.toFile);
        if (toSquare) {
            toSquare.classList.add('previous-move-to');
        }
    }

    calculateOptimalDepth() {
        const moveCount = this.moveHistory.length;
        const isEndgame = this.isEndgame();
        const isTactical = this.isTacticalPosition();
        const timePressure = this.estimateTimePressure();
        
        // Base depth starts at 3
        let depth = 3;
        
        // Opening: Shallow search, focus on development
        if (moveCount < 10) {
            depth = 2;
        }
        // Middlegame: Balanced depth for tactics and strategy
        else if (moveCount < 30) {
            depth = 3;
        }
        // Endgame: Deeper search for precise calculation
        else if (isEndgame) {
            depth = 4;
        }
        
        // Tactical positions: Increase depth to find combinations
        if (isTactical) {
            depth = Math.min(depth + 1, 5);
        }
        
        // Time pressure: Reduce depth for faster response
        if (timePressure) {
            depth = Math.max(depth - 1, 2);
        }
        
        // Ensure depth is reasonable (2-5)
        return Math.max(2, Math.min(depth, 5));
    }

    isEndgame() {
        // Count remaining pieces
        let pieceCount = 0;
        let hasQueens = false;
        
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece) {
                    pieceCount++;
                    if (piece.type === 'queen') hasQueens = true;
                }
            }
        }
        
        // Endgame: few pieces or no queens
        return pieceCount <= 12 || !hasQueens;
    }

    isTacticalPosition() {
        // Check for tactical opportunities
        const whiteInCheck = this.isKingInCheck('white');
        const blackInCheck = this.isKingInCheck('black');
        
        // Check for hanging pieces
        let hangingPieces = 0;
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const piece = this.board[rank][file];
                if (piece && this.isSquareUnderAttack(rank, file, piece.color === 'white' ? 'black' : 'white')) {
                    hangingPieces++;
                }
            }
        }
        
        // Tactical if: in check, hanging pieces, or recent captures
        return whiteInCheck || blackInCheck || hangingPieces > 0 || this.hasRecentCaptures();
    }

    hasRecentCaptures() {
        // Check last few moves for captures
        const recentMoves = this.moveHistory.slice(-3);
        return recentMoves.some(move => move.notation.includes('x'));
    }

    estimateTimePressure() {
        // Simple time pressure estimation based on move count
        const moveCount = this.moveHistory.length;
        
        // Early game: no pressure
        if (moveCount < 15) return false;
        
        // Middlegame: moderate pressure
        if (moveCount < 40) return false;
        
        // Late game: time pressure
        return true;
    }

    filterBadMoves(moves) {
        return moves.filter(move => {
            // Don't filter if we have very few moves (desperate situation)
            if (moves.length <= 3) return true;
            
            // Filter out obviously bad moves
            return !this.isObviouslyBadMove(move);
        });
    }

    isObviouslyBadMove(move) {
        const piece = move.piece;
        const targetSquare = this.board[move.toRank][move.toFile];
        
        // 1. Moving into immediate capture (unless it's a brilliant sacrifice)
        if (targetSquare && this.isSquareUnderAttack(move.toRank, move.toFile, 'white')) {
            const pieceValue = this.getPieceValue(piece.type);
            const targetValue = this.getPieceValue(targetSquare.type);
            
            // Allow if we're capturing something more valuable
            if (targetValue > pieceValue) return false;
            
            // Allow if it's a tactical sacrifice (check, fork, pin)
            if (this.wouldMoveGiveCheck(move) || this.wouldMoveCreateFork(move) || this.wouldMoveCreatePin(move)) {
                return false;
            }
            
            // Otherwise, it's probably bad
            return true;
        }
        
        // 2. Moving a piece to a square where it can be captured for free
        if (this.isSquareUnderAttack(move.toRank, move.toFile, 'white') && 
            !this.isSquareUnderAttack(move.toRank, move.toFile, 'black')) {
            return true;
        }
        
        // 3. Moving king into check (should be caught by isValidMove, but double-check)
        if (piece.type === 'king' && this.wouldMovePutKingInCheck(move)) {
            return true;
        }
        
        // 4. Moving away from defending a more valuable piece
        if (this.isDefendingValuablePiece(move)) {
            const pieceValue = this.getPieceValue(piece.type);
            const defendedValue = this.getDefendedPieceValue(move);
            if (defendedValue > pieceValue * 2) return true;
        }
        
        // 5. Moving pawn to edge files (usually bad)
        if (piece.type === 'pawn' && (move.toFile === 0 || move.toFile === 7)) {
            // Allow if it's advancing toward promotion
            if (piece.color === 'black' && move.toRank > move.fromRank) return false;
            if (piece.color === 'white' && move.toRank < move.fromRank) return false;
            return true;
        }
        
        return false;
    }

    getPieceValue(pieceType) {
        const values = {
            'pawn': 100,
            'knight': 320,
            'bishop': 330,
            'rook': 500,
            'queen': 900,
            'king': 20000
        };
        return values[pieceType] || 0;
    }

    wouldMoveGiveCheck(move) {
        // Temporarily make the move and check if it gives check
        const originalBoard = this.makeTemporaryMove(move);
        const givesCheck = this.isKingInCheck('white');
        this.undoTemporaryMove(move, originalBoard);
        return givesCheck;
    }

    wouldMoveCreateFork(move) {
        // Check if move creates a fork (attacks multiple valuable pieces)
        const originalBoard = this.makeTemporaryMove(move);
        let valuableTargets = 0;
        
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const target = this.board[rank][file];
                if (target && target.color === 'white' && target.type !== 'pawn') {
                    if (this.isSquareUnderAttack(rank, file, 'black')) {
                        valuableTargets++;
                    }
                }
            }
        }
        
        this.undoTemporaryMove(move, originalBoard);
        return valuableTargets >= 2;
    }

    wouldMoveCreatePin(move) {
        // Check if move creates a pin
        const originalBoard = this.makeTemporaryMove(move);
        let pins = 0;
        
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const target = this.board[rank][file];
                if (target && target.color === 'white' && target.type !== 'king') {
                    if (this.isSquareUnderAttack(rank, file, 'black') && 
                        !this.isSquareUnderAttack(rank, file, 'white')) {
                        pins++;
                    }
                }
            }
        }
        
        this.undoTemporaryMove(move, originalBoard);
        return pins > 0;
    }

    isDefendingValuablePiece(move) {
        // Check if the piece is defending a more valuable piece
        const piece = move.piece;
        const fromRank = move.fromRank;
        const fromFile = move.fromFile;
        
        // Check if moving away would leave a valuable piece undefended
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const defendedPiece = this.board[rank][file];
                if (defendedPiece && defendedPiece.color === piece.color && 
                    defendedPiece !== piece) {
                    if (this.isSquareUnderAttack(rank, file, 'white') && 
                        !this.isSquareUnderAttack(rank, file, 'black')) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    getDefendedPieceValue(move) {
        // Get the value of the piece being defended
        let maxValue = 0;
        const piece = move.piece;
        
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const defendedPiece = this.board[rank][file];
                if (defendedPiece && defendedPiece.color === piece.color && 
                    defendedPiece !== piece) {
                    if (this.isSquareUnderAttack(rank, file, 'white') && 
                        !this.isSquareUnderAttack(rank, file, 'black')) {
                        const value = this.getPieceValue(defendedPiece.type);
                        maxValue = Math.max(maxValue, value);
                    }
                }
            }
        }
        return maxValue;
    }
}

// Initialize the game when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new ChessGame();
});
