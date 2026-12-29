// What the interface shows while the station is seen from outside (render/view/arrival.ts): the name of the house or of the act, and how to skip.
import './arrival.css';
import { h } from './dom';
import { ACTS } from './text';

/** closes over the menu while the flight is being prepared */
export const dark = (): HTMLElement[] => [h('div', { class: 'arr-dark' })];
export const caption = (act?: number): HTMLElement[] => [act ? h('div', { class: 'arr arr-act' }, h('p', null, `Act ${ACTS[act].num}`), h('h1', null, ACTS[act].name)) : h('div', { class: 'arr' }, h('h1', null, 'The Orthos Institute')), h('p', { class: 'arr-skip' }, 'Any key to skip')];
/** behind the credits: closes over the last chamber, and goes again */
export function veil(root: HTMLElement, on: boolean) { root.querySelector('.arr-veil')?.remove(); if (on) root.prepend(h('div', { class: 'arr-dark arr-veil', 'aria-hidden': 'true' })); }
/** the picture opens by itself (GameView fades in from the same colour); the interface follows a moment later */
export function light(root: HTMLElement) { root.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: 900 }); }
