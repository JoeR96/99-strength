/** Simple drawings for the moves our picture library has no match for. 240 × 160; `hot` is the part that works. */

export interface Figure {
  label: string;
  /** Wall, door or furniture. */
  prop?: string;
  /** Far limbs. */
  back?: string;
  body: string;
  hot: string;
  /** Head centre. */
  hx: number;
  hy: number;
}

export const FIGURES = {
  rest: { label: 'On your back, calves on a sofa', prop: 'M164 98 H214 M172 98 V146', body: 'M122 130 L128 80 L190 80', hot: 'M62 130 L122 130', hx: 40, hy: 126 },
  tuck: { label: 'On your back, nodding the chin in', body: 'M76 130 L128 130 L154 88 L172 138', hot: 'M56 124 L76 130', hx: 40, hy: 116 },
  slide: { label: 'Back to a wall, sliding the arms up', prop: 'M156 8 V146', body: 'M138 56 L138 98 L128 138 L114 138', hot: 'M138 56 L104 46 L106 12', hx: 136, hy: 28 },
  door: { label: 'Standing, forearm on a door frame', prop: 'M172 8 V146', back: 'M116 94 L96 138', body: 'M116 48 L116 94 L142 138', hot: 'M116 50 L150 52 L164 22', hx: 116, hy: 24 },
  ear: { label: 'Back to a wall, gap between head and wall', prop: 'M168 8 V146', body: 'M150 58 L150 98 L140 138 L126 138 M128 40 L150 58 M150 60 L142 98', hot: 'M138 26 L160 26', hx: 116, hy: 28 },
  hang: { label: 'On a bed edge, one knee hugged, the other leg hanging', prop: 'M30 116 H140 M40 116 V146 M130 116 V146', back: 'M126 100 L98 58 L134 50', body: 'M62 100 L126 100 M70 96 L100 66', hot: 'M126 100 L180 104 L186 138', hx: 40, hy: 96 },
  one: { label: 'Bridge on one leg, the other straight out', back: 'M118 94 L204 62', body: 'M160 84 L164 138 L180 138 M64 138 L112 138', hot: 'M62 130 L118 94 L160 84', hx: 40, hy: 126 },
  wall: { label: 'Foot flat, knee reaching to the wall', prop: 'M206 8 V146', back: 'M132 82 L106 112 L76 138', body: 'M138 42 L132 82 L196 98 M138 46 L196 58', hot: 'M196 98 L172 138 L192 138', hx: 142, hy: 18 },
  squat: { label: 'Deep squat with heels down', body: 'M92 118 L122 68 L164 84', hot: 'M92 118 L146 92 L128 138 L152 138', hx: 132, hy: 46 },
} satisfies Record<string, Figure>;

export type FigureName = keyof typeof FIGURES;
