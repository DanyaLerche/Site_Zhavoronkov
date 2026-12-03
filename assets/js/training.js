/* Только выбор материала: доску и шахматные правила предоставляет Lichess. */
(() => {
  const gameSelect = document.querySelector('#game-select');
  if (gameSelect) {
    const gameBoard = document.querySelector('#game-board');
    // Lichess переносит ходы вниз при ширине плеера до 450 px.
    function resizePlayer() {
      const width = gameBoard.clientWidth;
      gameBoard.style.height = `${Math.ceil(width <= 450
        ? width + 168
        : Math.min(640, Math.min(width * 0.6, width - 232) + 102))}px`;
    }
    resizePlayer();
    new ResizeObserver(resizePlayer).observe(gameBoard.parentElement);
    gameSelect.addEventListener('change', () => {
      const index = chessTraining.games.findIndex(game => String(game.id) === gameSelect.value);
      if (index < 0) return;
      const game = chessTraining.games[index];
      document.querySelector('#game-heading').textContent = game.name;
      document.querySelector('#game-description').textContent = game.description;
      document.querySelector('#game-note').textContent = game.note;
      const board = document.querySelector('#game-board');
      board.title = `Просмотр партии: ${game.players}`;
      board.src = `https://lichess.org/embed/game/${game.lichessId}?theme=brown&bg=light`;
      document.querySelector('#game-external').href = `https://lichess.org/${game.lichessId}`;
      document.querySelector('#game-download').href = game.pgn;
    });
  }

  const puzzleSelect = document.querySelector('#puzzle-select');
  if (puzzleSelect) {
    const previous = document.querySelector('#puzzle-prev');
    const next = document.querySelector('#puzzle-next');
    function showPuzzle() {
      const index = chessTraining.puzzles.findIndex(puzzle => String(puzzle.id) === puzzleSelect.value);
      if (index < 0) return;
      const puzzle = chessTraining.puzzles[index];
      document.querySelector('#puzzle-heading').textContent = `Задача № ${puzzle.id}. ${puzzle.name}`;
      document.querySelector('#puzzle-goal').textContent = `Ход ${puzzle.side}. ${puzzle.goal}`;
      const board = document.querySelector('#puzzle-board');
      const fen = puzzle.fen.replaceAll(' ', '_');
      const params = new URLSearchParams({ fen, color: puzzle.fen.split(' ')[1] === 'w' ? 'white' : 'black', theme: 'brown', bg: 'light' });
      board.title = `Анализ позиции задачи № ${puzzle.id}`;
      board.src = `https://lichess.org/embed/analysis?${params}`;
      document.querySelector('#puzzle-solution').open = false;
      document.querySelector('#solution-line').textContent = puzzle.solutionSan;
      document.querySelector('#puzzle-external').href = `https://lichess.org/analysis/${fen}`;
      previous.disabled = index === 0;
      next.disabled = index === chessTraining.puzzles.length - 1;
    }
    puzzleSelect.addEventListener('change', showPuzzle);
    function step(delta) {
      const index = chessTraining.puzzles.findIndex(puzzle => String(puzzle.id) === puzzleSelect.value);
      const puzzle = chessTraining.puzzles[index + delta];
      if (!puzzle) return;
      puzzleSelect.value = String(puzzle.id);
      showPuzzle();
    }
    previous.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
  }
})();
