// Names level authors may use in { type: 'prop', model }. Origin is the mount point: floor props stand on y=0, wall props face +z from
// the wall, ceiling props hang from their origin. `yaw` turns them (0 = front looks to +z), `dir` mounts them on a wall or ceiling.
export const PROP_MODELS = {
  // act I, intake
  clock: 'wall, 0.9 m', clockhand: 'wall, hand of light, 7.2 m from pos to the tip, open hub of 1.8 m radius; one step per second while `when` holds', lamp: 'ceiling pendant, hangs 1.6 m', walllamp: 'wall, 0.6 m wide', chair: 'floor', desk: 'floor, 1.8 x 0.8', terminal: 'floor, 1.3 m', bookshelf: 'floor against a wall, 1.6 x 2.4 x 0.4', planter: 'floor, 1.6 x 0.5 with plants', plant: 'floor, potted, 1.5 m', stool: 'floor', crate: 'floor, 1 m', bench: 'floor, 2 m',
  // technical
  pipe: 'wall, runs 2 m up along y', pipes: 'wall, bundle of 4, 2 m', cable: 'ceiling, 3 m swag along x', cables: 'wall, 2 m bundle', fan: 'wall or ceiling, 2 m, turns', vent: 'wall, 1 m',
  // act II, the loom
  spool: 'floor, giant thread spool 3 m', loom: 'floor, 14 x 9 x 5 m, moving heddles', loom_wheel: 'wall, 5 m toothed wheel, turns', shuttle: 'floor, 3 m boat shuttle', bobbins: 'floor, rack of bobbins 3 m',
  // act III, undercroft
  vine: 'wall, creeps 3 m down', vines: 'ceiling, curtain of strands 2-4 m', hanging_plant: 'ceiling, pot on cords', fern: 'floor, 1 m', bush: 'floor, 1.6 m', roots: 'wall, 2.5 m', rubble: 'floor',
  // act IV
  plumbbob: 'ceiling, 5 m bob on a line, sways', arch: 'floor, 4 x 5 m free-standing arch', stairs_fragment: 'floating 3 m stair piece', protractor: 'wall, 4 m brass arc',
  // station
  lightbar: 'wall, 2.9 m tall double bar of warm light, origin in its middle', ringdrive: 'floor, ring machine 5 m across and 4.6 m long, axis along z, turns; for pits and halls',
  // any act: the metal follows the look (chrome in bureau, brass in tidal, vermilion in ink)
  railing: 'floor, 2 m along x, 1.05 m high, posts at -0.5 and 0.5; set pieces end to end', railing1: 'floor, 1 m along x, one post in the middle',
  lantern: 'wall, caged lantern, 0.4 m (made for tidal)', globe: 'ceiling, big opal globe lamp, hangs 1.95 m (made for bureau)', papers: 'floating, 14 sheets of paper drifting through 8 x 5 x 8 m around the origin; `scale` widens the space, not the sheets (made for ink)',
} as const;
export type PropModel = keyof typeof PROP_MODELS;
const ALIAS: [RegExp, PropModel][] = [[/clock.?hand|great.?hand/, 'clockhand'], [/ring.?(drive|machine)|turbine|reactor/, 'ringdrive'], [/light.?bar/, 'lightbar'], [/^rail.*1|short.?rail/, 'railing1'], [/rail|banister|fence/, 'railing'], [/lantern/, 'lantern'], [/globe|pendant/, 'globe'], [/paper|sheets/, 'papers'], [/wall.?(lamp|light)|sconce/, 'walllamp'], [/lamp|light/, 'lamp'], [/hang/, 'hanging_plant'], [/vines|ivy/, 'vines'], [/vine|creeper|moss/, 'vine'], [/pipes/, 'pipes'], [/pipe/, 'pipe'], [/cables/, 'cables'], [/cable|wire/, 'cable'], [/tree|bush|shrub/, 'bush'], [/fern|grass/, 'fern'], [/planter/, 'planter'], [/plant|pot/, 'plant'], [/shelf|book/, 'bookshelf'], [/terminal|console|computer|monitor/, 'terminal'], [/wheel|gear|cog/, 'loom_wheel'], [/loom/, 'loom'], [/spool|thread/, 'spool'], [/shuttle/, 'shuttle'], [/bobbin/, 'bobbins'], [/crate|box/, 'crate'], [/desk|table/, 'desk'], [/bench/, 'bench'], [/chair|seat/, 'chair'], [/vent|grill/, 'vent'], [/fan/, 'fan'], [/clock/, 'clock'], [/bob|plumb/, 'plumbbob'], [/arch/, 'arch'], [/stair/, 'stairs_fragment'], [/root/, 'roots'], [/rubble|debris|rock/, 'rubble']];
export const resolveModel = (n: string): PropModel => n in PROP_MODELS ? n as PropModel : ALIAS.find(([r]) => r.test(n.toLowerCase()))?.[1] ?? 'crate';
