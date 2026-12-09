import { getNickname, loadTopScores, setNickname } from "./leaderboards.js?v=20261208-2";

const form = document.getElementById("nickname-form");
const nameInput = document.getElementById("player-nickname");
const nameMessage = document.getElementById("nickname-message");

nameInput.value = getNickname();
form.addEventListener("submit", event => {
  event.preventDefault();
  const saved = setNickname(nameInput.value);
  nameInput.value = saved;
  nameMessage.textContent = saved ? `Saved as ${saved}.` : "Enter a nickname to save it.";
});

const formatters = {
  "sleighing-kiel": score => `${Number(score).toFixed(1)} sec`,
  "snowstorm-sprint": score => `${Number(score).toFixed(1)} sec`,
  "santas-supply-chain": score => `${score > 0 ? "+" : ""}${Number(score)} pts`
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
    const records = await loadTopScores(gameId);
    if (!records.length) {
      showMessage(list, "No scores yet. Be the first!");
      return;
    }
    list.replaceChildren(...records.map((record, index) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      const score = document.createElement("strong");
      name.textContent = `${index + 1}. ${record.nickname}`;
      score.textContent = formatters[gameId](record.score);
      item.append(name, score);
      return item;
    }));
  } catch {
    showMessage(list, "Records unavailable right now; the game still works.");
  }
}

document.querySelectorAll("[data-leaderboard]").forEach(renderLeaderboard);
