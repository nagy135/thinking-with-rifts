// Words that belong to the interface (the story's lines live in src/story).
export const ACTS: Record<number, { num: string; name: string }> = {
  1: { num: 'I', name: 'Intake' }, 2: { num: 'II', name: 'The Loom' }, 3: { num: 'III', name: 'Undercroft' }, 4: { num: 'IV', name: 'Unplumbed' },
};
export const TIPS = [
  'Bright surfaces take a rift. Dark surfaces do not, and will not be talked into it.',
  'Speed goes in one rift and comes out of the other. Direction is negotiable.',
  'If a jump is too far, fall somewhere first.',
  'Shift makes you quicker on your feet. It does nothing for a jump.',
  'You can fire a rift while you are falling. Most people discover this late.',
  'Cubes have weight. They do not have opinions, except about which way it points.',
  'A light bridge is a floor, a wall or a lid, depending on where you put the other rift.',
  'A lens cube sends the laser wherever you were looking when you let go of it.',
  'Rift A has one notch in its rim. Rift B has two.',
  'There is no fall damage. The Institute checked, repeatedly.',
  'Look up. The answer is there more often than people expect.',
  'You can see through an open rift before you walk into it. This is considered good practice.',
  'Asking for a hint is recorded, not judged.',
];
/** said when a chamber was solved within par */
export const PLUMB: Record<string, string> = {
  l01: 'Perfectly plumb. The form has no box for that.',
  l02: 'The barrier has asked to be transferred.',
  l03: 'One catch. The other cube is still waiting its turn.',
  l04: 'The floor was used once and is in excellent condition.',
  l05: 'Both replies received. Nobody had to ask twice.',
  l06: 'The cover was arranged so well that nobody noticed the absence.',
  l07: 'The train was on time. So was the station.',
  l08: 'The second fell exactly as far as it was told to.',
  l09: 'Paid out in full, with interest, from a height.',
  l10: 'Edges straight. The tailor has nothing to add.',
  l11: 'The current was returned before the meter could turn.',
  l12: 'The table held. It was mostly instrument.',
  l13: 'It fell toward you, and you were there.',
  l14: 'Let go at the right moment. That is most of the skill.',
  l15: 'The rift remembers you. Kindly, for a rift.',
  l16: 'The tower stood up for exactly as long as you needed it.',
  l17: 'Straight as a wall. You were the wall.',
  l18: 'All six floors swept. None of them is the ground floor.',
  l19: 'Forty-four metres. The letter of complaint has been withdrawn.',
  l20: 'The discontinued floor would like its job back.',
  l21: 'The short way was longer. You did not take it.',
};
export const REMARKS = {
  plumb: 'Perfectly plumb. The form has no box for that.',
  near: 'Nearly straight. Most walls are worse.',
  far: 'A generous reading of the route. It counts.',
  hints: 'Solved in consultation.',
  demo: 'Witnessed first, then performed.',
  deaths: 'Signed off, after several drafts.',
  rifts: 'The walls have asked for a rest.',
};
export const CREDITS: [string, string][] = [
  ['Lettering', 'Routed Gothic by Darren Embry, after the engraved labels of drawing offices and control panels. SIL Open Font License 1.1.'],
  ['Text', 'STIX Two Text by the STIX Fonts project, made for scientific papers. SIL Open Font License 1.1.'],
  ['Rendering', 'three.js, MIT licence.'],
  ['Physics', 'Rapier by Dimforge, Apache License 2.0.'],
  ['Voices', 'Synthetic, rendered with Kokoro, Apache License 2.0. No real person was imitated.'],
  ['Models, sound, music', 'Made for this game, in code.'],
  ['With respect to', 'Everyone who ever looked at a wall and wondered what was on the other side of it.'],
];
export const TIERS = ['a nudge', 'the method', 'nearly everything'];
