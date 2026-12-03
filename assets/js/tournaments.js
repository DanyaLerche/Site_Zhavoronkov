// Размер зависит от ширины самого плеера, включая узкие окна на ПК.
const championshipBoard = document.querySelector('#championship-board');
function resizeChampionshipBoard() {
  const width = championshipBoard.clientWidth;
  championshipBoard.style.height = `${Math.ceil(width <= 450
    ? width + 168
    : Math.min(640, Math.min(width * 0.6, width - 232) + 102))}px`;
}
resizeChampionshipBoard();
new ResizeObserver(resizeChampionshipBoard).observe(championshipBoard.parentElement);
