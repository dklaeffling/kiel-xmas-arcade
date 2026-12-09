// Homepage: fill each game's compact top-3 board from the shared leaderboard.
import { loadTopScores } from "./leaderboards.js?v=20261209-2";
import { t } from "./i18n.js?v=20261209-10";

const SHOWN = 3;
const formatters = {
  "sleighing-kiel": score => `${Number(score).toFixed(1)} s`,
  "snowstorm-sprint": score => `${Number(score).toFixed(1)} s`,
  "santas-supply-chain-v2": score => `${score > 0 ? "+" : ""}${Number(score)}`
};

// Messages carry data-i18n so switching language re-translates them.
function showMessage(list, key) {
  const item = document.createElement("li");
  item.className = "leaderboard-message";
  item.dataset.i18n = key;
  item.textContent = t(key);
  list.replaceChildren(item);
}

async function renderLeaderboard(list) {
  const gameId = list.dataset.leaderboard;
  try {
    const records = (await loadTopScores(gameId)).slice(0, SHOWN);
    if (!records.length) {
      showMessage(list, "board.empty");
      return;
    }
    list.replaceChildren(...records.map(record => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      const score = document.createElement("strong");
      name.textContent = record.nickname;
      score.textContent = formatters[gameId](record.score);
      item.append(name, score);
      return item;
    }));
  } catch {
    showMessage(list, "board.offline");
  }
}

document.querySelectorAll("[data-leaderboard]").forEach(renderLeaderboard);
