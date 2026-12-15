# Exercise illustration licence

The line-art illustrations in `exercise-art.json` are **adapted** from two sources, all licensed
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/):

- **Workout Guide** by Bryl Lim, https://github.com/bryllim/workout-guide (artwork: `LICENSE-ASSETS`; its code is MIT and is not used). Itself derived from Everkinetic.
- **Everkinetic** (open data project based on everkinetic.com by Greg Priday), https://github.com/everkinetic/data

## Changes made

- Converted to path data only (no raster, metadata or layers); backgrounds and masks dropped.
- Recoloured: the ink is drawn in the app's theme colour at runtime instead of the original colours.
- Geometry simplified and rounded to integer coordinates on a 256-unit grid; tiny specks removed. Curves are flattened to short line segments.
- Rescaled to a common size; Everkinetic pose pairs and Workout Guide frames are crossfaded and retimed into a looping demo.

Which source each exercise uses is decided by `scripts/art/` and recorded in `exercises.json` (`art.frames` keys are prefixed `wg-` or `ek-`).

## Licence of this adapted art

The adapted artwork in this directory remains licensed under **CC BY-SA 4.0** (https://creativecommons.org/licenses/by-sa/4.0/). Reuse requires attribution to the sources above, a link to the licence, an indication of these changes, and the same licence on any adaptation. This notice applies to `exercise-art.json` only; the rest of the repository is not CC BY-SA.

The exercise names, muscles and instructions in `exercises.json` come from [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense).
