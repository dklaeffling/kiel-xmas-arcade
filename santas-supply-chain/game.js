// Temporary stub (Task 6): shows the map for the first scenario. Replaced by the full flow in Task 7.
import { newGame, FIRST_SCENARIO } from './supply-sim.js?v=20261209-1';
import { createMap } from './map.js?v=20261209-1';
document.getElementById('intro').hidden = true;
window.__supplyMap = createMap(document.getElementById('supply-map'));
window.__supplyMap.draw(newGame(FIRST_SCENARIO));
