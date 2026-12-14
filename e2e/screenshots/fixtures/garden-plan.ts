/** The "Garden plan" Drawing as an Excalidraw scene. Fixed seeds keep the hand-drawn strokes identical run to run. */

const INK = '#1e1e1e';
const EXCALIFONT = 5;
let order = 0;

function base(type: string, x: number, y: number, width: number, height: number) {
  order += 1;
  return {
    id: `garden-${order}`,
    type,
    x,
    y,
    width,
    height,
    angle: 0,
    strokeColor: INK,
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: `a${order}`,
    roundness: null,
    seed: 1000 + order * 97,
    version: 1,
    versionNonce: order,
    isDeleted: false,
    boundElements: [],
    updated: 1,
    link: null,
    locked: false,
  };
}

function shape(
  type: 'rectangle' | 'ellipse',
  [x, y, width, height]: number[],
  backgroundColor: string
) {
  return { ...base(type, x, y, width, height), backgroundColor, roundness: { type: 3 } };
}

function label(text: string, [x, y]: number[], fontSize: number, strokeColor = INK) {
  // Excalidraw re-measures on load; this is only its first guess.
  const width = Math.round(text.length * fontSize * 0.52);
  return {
    ...base('text', x, y, width, Math.round(fontSize * 1.25)),
    strokeColor,
    text,
    originalText: text,
    fontSize,
    fontFamily: EXCALIFONT,
    textAlign: 'left',
    verticalAlign: 'top',
    containerId: null,
    autoResize: true,
    lineHeight: 1.25,
  };
}

function line(type: 'line' | 'arrow', [x, y]: number[], points: number[][], extra = {}) {
  const xs = points.map(([px]) => px);
  const ys = points.map(([, py]) => py);
  return {
    ...base(type, x, y, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)),
    roundness: { type: 2 },
    points,
    lastCommittedPoint: null,
    startBinding: null,
    endBinding: null,
    startArrowhead: null,
    endArrowhead: type === 'arrow' ? 'arrow' : null,
    ...extra,
  };
}

export const gardenPlanScene = {
  type: 'excalidraw',
  version: 2,
  source: 'yournotes-docs-screenshots',
  elements: [
    shape('rectangle', [0, 0, 640, 400], 'transparent'),
    shape('ellipse', [24, 24, 170, 170], '#b2f2bb'),
    label('Apple tree', [28, 204], 34),
    line(
      'line',
      [232, 16],
      [
        [0, 0],
        [6, 184],
        [-4, 368],
      ]
    ),
    line(
      'line',
      [304, 16],
      [
        [0, 0],
        [-5, 184],
        [5, 368],
      ]
    ),
    label('Path', [238, 330], 30),
    shape('rectangle', [344, 120, 264, 104], '#b2f2bb'),
    label('Tomatoes', [368, 150], 40),
    shape('rectangle', [344, 256, 264, 104], '#ffec99'),
    label('Herbs', [368, 286], 40),
    label('Sunny', [90, 292], 30, '#e8590c'),
    label('corner', [90, 328], 30, '#e8590c'),
    line(
      'arrow',
      [80, 340],
      [
        [0, 0],
        [-50, 40],
      ],
      { strokeColor: '#e8590c' }
    ),
  ],
  appState: { viewBackgroundColor: '#ffffff' },
  files: {},
};
