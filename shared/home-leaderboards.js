// Homepage: fill each game's compact top-3 board from the shared leaderboard.
import { loadTopScores } from "./leaderboards.js?v=20261209-1";

const SHOWN = 3;
const formatters = {
  "sleighing-kiel": score => `${Number(score).toFixed(1)} s`,
  "snowstorm-sprint": score => `${Number(score).toFixed(1)} s`,
  "santas-supply-chain": score => `${score > 0 ? "+" : ""}${Number(score)}`
};

function showMessage(list, message) {
  const item = document.createElement("li");
  item.className = "leaderboard-message";
  item.textContent = message;
  list.replaceChildren(item);
}

async function renderLeaderboard(list) {
  const gameId = list.dataset.leaderboard;
  try {
    const records = (await loadTopScores(gameId)).slice(0, SHOWN);
    if (!records.length) {
      showMessage(list, "No scores yet");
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
    showMessage(list, "Scores offline");
  }
}

document.querySelectorAll("[data-leaderboard]").forEach(renderLeaderboard);
