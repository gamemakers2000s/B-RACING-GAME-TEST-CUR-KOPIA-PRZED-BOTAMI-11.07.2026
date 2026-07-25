# Kimi K3 UI/UX variants — ImageGen review set

Generated with the built-in ImageGen tool from:

- `imagegen-handoff-package.txt`

The source briefs were normalized into one prompt per asset while preserving their shared invariants, hypotheses, allowed data, required states, and avoid lists.

## Outputs

| Variant | Desktop | Mobile landscape |
|---|---|---|
| A — Pit Wall | `variant-a-pit-wall-desktop-v1.png` | `variant-a-pit-wall-mobile-landscape-v1.png` |
| B — Trackside Poster | `variant-b-trackside-poster-desktop-v1.png` | `variant-b-trackside-poster-mobile-landscape-v1.png` |
| C — Tab Shell | `variant-c-tab-shell-desktop-v1.png` | `variant-c-tab-shell-mobile-landscape-v1.png` |

ImageGen returned desktop images at 1670×942 and mobile-landscape images at 1844×853. These preserve the requested comparison aspect ratios: approximately 16:9 desktop and 812:375 mobile landscape. They are concept-review artifacts, not pixel-perfect viewport screenshots or golden tests.

## Kimi round 2

Use:

- `KIMI-ROUND-2-EVALUATION-PROMPT.md`

Kimi should inspect all six images, distinguish generation artifacts from design issues, update the decision matrix, and stop before implementation.
