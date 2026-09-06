/**
 * Full integration test WITH orientation tracking — reproducing the full
 * applyMove logic including orientation, to check if isSolved() passes
 * after applying cubejs's solution.
 */

const Cube = require('./node_modules/cubejs/lib/cube.js');
require('./node_modules/cubejs/lib/solve.js');
Cube.initSolver();

// === CubeGeometry.ts logic ===
function rotateVectorAroundAxis(axis, vector, steps) {
  const normalizedSteps = ((steps % 4) + 4) % 4;
  let [x, y, z] = vector;
  for (let i = 0; i < normalizedSteps; i++) {
    if (axis === 'x') {
      const p = y, q = z; y = q; z = -p;
    } else if (axis === 'y') {
      const p = z, q = x; z = q; x = -p;
    } else {
      const p = x, q = y; x = q; y = -p;
    }
  }
  return [x, y, z];
}

function rotateOrientation(axis, orientation, steps) {
  return {
    worldOfLocalX: rotateVectorAroundAxis(axis, orientation.worldOfLocalX, steps),
    worldOfLocalY: rotateVectorAroundAxis(axis, orientation.worldOfLocalY, steps),
    worldOfLocalZ: rotateVectorAroundAxis(axis, orientation.worldOfLocalZ, steps),
  };
}

const IDENTITY_ORIENTATION = {
  worldOfLocalX: [1, 0, 0],
  worldOfLocalY: [0, 1, 0],
  worldOfLocalZ: [0, 0, 1],
};

function sameVector(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }

function isIdentityOrientation(o) {
  return sameVector(o.worldOfLocalX, IDENTITY_ORIENTATION.worldOfLocalX) &&
    sameVector(o.worldOfLocalY, IDENTITY_ORIENTATION.worldOfLocalY) &&
    sameVector(o.worldOfLocalZ, IDENTITY_ORIENTATION.worldOfLocalZ);
}

// === CubeMove.ts logic ===
const FACE_AXIS = {
  R: { axis: 'x', sign: 1 }, L: { axis: 'x', sign: -1 },
  U: { axis: 'y', sign: 1 }, D: { axis: 'y', sign: -1 },
  F: { axis: 'z', sign: 1 }, B: { axis: 'z', sign: -1 },
};
const BASE_STEPS = { CW: 1, CCW: -1, DOUBLE: 2 };

function parseModifier(notation) {
  const suffix = notation.slice(1);
  if (suffix === "'") return 'CCW';
  if (suffix === '2') return 'DOUBLE';
  return 'CW';
}

function applyMove(cubies, notationStr) {
  const face = notationStr[0];
  const modifier = parseModifier(notationStr);
  const { axis, sign } = FACE_AXIS[face];
  const steps = BASE_STEPS[modifier] * sign;
  const coordIndex = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;

  return cubies.map(cubie => {
    if (cubie.gridPosition[coordIndex] !== sign) return cubie;
    return {
      ...cubie,
      gridPosition: rotateVectorAroundAxis(axis, cubie.gridPosition, steps),
      orientation: rotateOrientation(axis, cubie.orientation, steps),
    };
  });
}

function generateSolvedCubies() {
  const cubies = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (x === 0 && y === 0 && z === 0) continue; // skip invisible core
    cubies.push({
      id: `${x}_${y}_${z}`,
      gridPosition: [x, y, z],
      homePosition: [x, y, z],
      orientation: { ...IDENTITY_ORIENTATION },
    });
  }
  return cubies;
}

function isSolved(cubies) {
  return cubies.every(c =>
    sameVector(c.gridPosition, c.homePosition) &&
    isIdentityOrientation(c.orientation)
  );
}

function testScramble(label, moves) {
  console.log(`\n=== ${label}: ${moves.join(' ')} ===`);

  // Apply scramble to our engine (mimics loadLevel)
  let cubies = generateSolvedCubies();
  for (const m of moves) cubies = applyMove(cubies, m);

  console.log('After scramble, isSolved (should be false):', isSolved(cubies));

  // Get cubejs's solution
  const cube = new Cube();
  cube.move(moves.join(' '));
  const solution = cube.solve().trim();
  const solMoves = solution ? solution.split(/\s+/) : [];
  console.log('cubejs solution:', solMoves.join(' ') || '(empty)');

  // Apply solution to our engine — this is what requestSolverSolution does
  let check = [...cubies];
  for (const m of solMoves) check = applyMove(check, m);

  const solved = isSolved(check);
  console.log('isSolved after applying solution (full check incl. orientation):', solved);

  if (!solved) {
    const misplacedPos = check.filter(c => !sameVector(c.gridPosition, c.homePosition));
    const wrongOrientation = check.filter(c => sameVector(c.gridPosition, c.homePosition) && !isIdentityOrientation(c.orientation));
    console.log('  Misplaced positions:', misplacedPos.map(c => c.id + '->' + JSON.stringify(c.gridPosition)));
    console.log('  Wrong orientations:', wrongOrientation.map(c => c.id + ' orientation=' + JSON.stringify(c.orientation)));
  }
}

testScramble('Level 1', ['R', 'U', "R'", "U'"]);
testScramble('Level 2', ['F', 'R', 'U', "R'", "U'", "F'", 'R', 'U', "R'", "U'"]);
testScramble('Level 3', ['R', "U'", 'F2', 'L', "B'", 'D2', "R'", 'U', 'B', "L'", 'F', "D'", 'R2', "U'", 'L2', 'B2']);

// Now test: what if a player has MADE SOME MOVES after loading level 2?
// Simulate: load level2, then player makes a move, then requests hint
console.log('\n\n=== Level 2 + player made one additional move (U) ===');
{
  const scramble = ['F', 'R', 'U', "R'", "U'", "F'", 'R', 'U', "R'", "U'"];
  const playerMoves = ['U'];
  const allMoves = [...scramble, ...playerMoves];
  testScramble('Level2+U', allMoves);
}
