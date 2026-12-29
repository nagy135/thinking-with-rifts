// Words that belong to the interface (the story's lines live in src/story).
export const ACTS: Record<number, { num: string; name: string }> = {
  1: { num: 'I', name: 'Intake' }, 2: { num: 'II', name: 'The Loom' }, 3: { num: 'III', name: 'Undercroft' }, 4: { num: 'IV', name: 'Unplumbed' },
};
export const TIPS = [
  'Bright surfaces take a rift. Dark surfaces do not, and will not be talked into it.',
  'Speed goes in one rift and comes out of the other. Direction is negotiable.',
  'If a jump is too far, fall somewhere first.',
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
  ['Everything else', 'Sources and licences of models, sounds and voices are listed in docs/CREDITS.md.'],
  ['With respect to', 'Everyone who ever looked at a wall and wondered what was on the other side of it.'],
];
export const TIERS = ['a nudge', 'the method', 'nearly everything'];
