# Looks

The rules of the game stay the same everywhere; what the world is made of changes with the act. `theme.look` picks one. By default the game is dressed in a fourth, `meridian` (below); the setting "Architecture" brings the acts' own looks back. Reference pictures (concepts, not to be copied object by object) are named per look.

| Look | Chambers | Idea |
|---|---|---|
| `bureau` | acts I and II | The Gravity Bureau. A sunny ministry from 1965: walnut slat walls, cream terrazzo and travertine, deep blue linoleum, vermilion steel, chrome, late sunlight falling through gridded skylights and windows onto the floor. Tool: an orange survey instrument with a spirit level, walnut grip, cream glove |
| `tidal` | act III | Tidal Works. A flooded pumping cathedral: teal glazed tile, navy riveted iron, wet stone, aged brass, red machine paint, cool light shafts, green water with caustics where the acid is. Tool: a navy and brass pressure gun with a gauge and a red valve wheel, black rubber glove |
| `ink` | act IV | Ink and Vermilion. The world as a two-colour print: cream paper, black ink with grain and hatching, vermilion accents, thin black outlines, a huge red sun in a black sky, sheets of paper drifting. Tool: a black pistol with a fountain pen nib, two ink bottles (mint and coral) and a protractor plate |

## What must hold in every look

- What takes a rift is always the palest, calmest, large-panelled surface in the room (`ceramic`, `tile`, `plaster`). What does not is dark or strongly coloured. A player must never have to guess.
- Rifts stay mint and coral, and are the only things in the world that glow in these colours, apart from active signals (mint).
- Lamps look like lamps and skylights like skylights, never like a white panel.
- Structure (`brass` in the level format) carries the accent: vermilion steel in `bureau`, aged brass in `tidal`, vermilion in `ink`.
- Level geometry and simulation know nothing about looks.

## `meridian`: the station (default style)

The Institute is a gigantic space station: rings, spokes and a shell round a star, too large to see the end of. Its rooms are grand art deco halls, a little art deco, mostly future: dark ribbed metal and stone, polished black floors with thin inlaid brass lines, slim brass frames, warm tubular lamps, pale marble where rifts stick, and windows from floor to ceiling onto planets, rings, galaxies. Calm, dark, rich, never a horror ship, no houses and no skyscrapers outside.

**The player's own words (this decides):** some sort of space station, brass and gold are fine, but it should look like a *futuristic* space station, more sci-fi than the reference picture (`.shots/station/reference.png`, a bit too retro). Windows, many but not ridiculously many: not everything is glass. Each chamber shows one interesting thing of the universe outside: a sun with a Dyson sphere, galaxies, planets. The tool should be more interesting and more futuristic than the one in the picture.

So: the light, the materials and the mood of the reference picture (dark satin metal, brass lines, warm vertical lights, low golden light through a window, marble for rifts), but the forms of the future: large clean chamfered panels, seams of light, floating stairs, slim frames, hexagonal and long curved shapes, holographic marks, machines in the depth. Little ornament: no fans, no flutes everywhere, no columns with capitals.

- It replaces the look of every act (`src/level/style.ts`, `styled()`), so level files are shared with the three looks above and must work in both styles: no colour or material words in hints and lines.
- `theme.outside` says what the windows look out on, a different one for every chamber (`OUTSIDE`), and sets the light (`LIGHT`).
- Materials: `ceramic`, `tile`, `plaster` = cream marble slabs with fine grey-gold veins and thin brass joints, always the brightest large surface; `graphite`, `hull` = black fluted or panelled stone and dark steel; `concrete` = dark honed stone, violet to blue black; `brass` = real satin brass with deco lines; `glow` = warm milky glass tubes and panels in brass holders; `void` = window with slim black and brass bars; floors that take no rifts are polished black with inlaid brass lines and soft reflections of lamps and windows.
- Rooms must not sink into darkness: warm light pools from lamps, a cool or golden rim from outside, readable edges everywhere.
- Tool: slim, black steel and brass, no armillary ball; see LOOKS B.
