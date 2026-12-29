import { RECIPES } from './bank';
import './station';

// First message: list of names to render. Each finished sound is posted back on its own so the first ones are usable early.
self.onmessage = (e: MessageEvent<string[]>) => {
  for (const name of e.data) {
    const clip = RECIPES.get(name)!();
    (self as unknown as Worker).postMessage({ name, clip }, clip.ch.map((c) => c.buffer as ArrayBuffer));
  }
  (self as unknown as Worker).postMessage({ done: true });
};
