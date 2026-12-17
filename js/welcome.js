/* Destination choice: portfolio visitors see the original JG intro next. */
(() => {
  const gate = document.getElementById('destinationGate');
  const portfolioLink = document.getElementById('enterPortfolio');
  const intro = document.querySelector('.intro');
  if (!gate || !portfolioLink || !intro) return;

  portfolioLink.addEventListener('click', (event) => {
    event.preventDefault();
    gate.classList.add('is-leaving');
    intro.classList.remove('waiting');
    gate.addEventListener('transitionend', () => gate.remove(), { once: true });
    window.setTimeout(() => gate.remove(), 500);
    if (window.location.hash !== '#home') {
      history.replaceState(null, '', '#home');
    }
  });
})();
