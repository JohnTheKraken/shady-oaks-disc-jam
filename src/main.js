import './style.css';
import { DiscGolfGame } from './game/game.js';

const game = new DiscGolfGame();
game.init().catch((err) => {
  console.error('Failed to initialize Shady Oaks Disc Jam:', err);
});

window.__shadyOaksGame = game;
