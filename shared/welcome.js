// Name pop-up shown to first-time visitors on every page, plus the small
// player name in the header (click it to change the name).
// Confirming the very first time also switches sound on (that click is the
// user gesture browsers require before audio may play).
import { DEFAULT_NICKNAME, getNickname, setNickname } from './leaderboards.js?v=20261209-2';
import { t, applyTranslations } from './i18n.js?v=20261209-10';

const dialog = document.createElement('dialog');
dialog.className = 'welcome-dialog';
dialog.innerHTML = `
  <form method="dialog" class="welcome-form">
    <input name="nickname" maxlength="18" autocomplete="nickname" data-i18n-attr="placeholder:name.placeholder;aria-label:name.placeholder">
    <button type="submit" class="pixel-button welcome-go" data-i18n-attr="aria-label:name.start">→</button>
  </form>`;
const input = dialog.querySelector('input');
document.body.append(dialog);
applyTranslations(dialog);

const nameButton = document.querySelector('[data-player-name]');

function renderName() {
  const name = getNickname();
  if (!nameButton) return;
  nameButton.textContent = name;
  nameButton.hidden = !name;
  nameButton.setAttribute('aria-label', t('name.change', { name }));
}

// True while this is the visitor's first confirm (no name saved yet).
let firstVisit = !getNickname();

function confirmName() {
  setNickname(input.value.trim() || DEFAULT_NICKNAME);
  if (firstVisit) {
    firstVisit = false;
    // Turn sound on only if the visitor never chose a sound setting before.
    let soundChoice = null;
    try { soundChoice = localStorage.getItem('kiel-christmas-arcade-sound'); } catch { /* storage blocked */ }
    if (soundChoice === null) window.ArcadeAudio?.setEnabled(true); // runs inside the submit gesture
  }
  renderName();
}

dialog.querySelector('form').addEventListener('submit', confirmName);
// Escape: treat like confirming, so nobody is left without a name.
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  confirmName();
  dialog.close();
});

// Safety net: some browsers close the dialog on Escape without a 'cancel'
// event (no user activation yet). Never leave a visitor without a name.
dialog.addEventListener('close', () => {
  if (!getNickname()) confirmName();
});

export function openWelcome() {
  input.value = getNickname();
  dialog.showModal();
  input.focus();
  input.select();
}

nameButton?.addEventListener('click', openWelcome);
window.addEventListener('arcade:langchange', renderName);
renderName();
if (firstVisit) openWelcome();
