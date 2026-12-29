// What the interface shows during the opening flight (render/view/arrival.ts): the name of the house, and how to skip.
import './arrival.css';
import { h } from './dom';

/** closes over the menu while the flight is being prepared */
export const dark = (): HTMLElement[] => [h('div', { class: 'arr-dark' })];
export const caption = (): HTMLElement[] => [h('div', { class: 'arr' }, h('h1', null, 'The Orthos Institute')), h('p', { class: 'arr-skip' }, 'Any key to skip')];
/** the picture opens out of the light the flight ended in */
export function light(root: HTMLElement) { const el = h('div', { class: 'arr-light', 'aria-hidden': 'true' }); el.addEventListener('animationend', () => el.remove()); root.append(el); }
