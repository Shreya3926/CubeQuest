/**
 * Verify the isSolved fix: center cubies should be exempt from orientation check.
 */

const Cube = require('./node_modules/cubejs/lib/cube.js');
require('./node_modules/cubejs/lib/solve.js');
Cube.initSolver();

function rotateVectorAroundAxis(axis, vector, steps) {
  const normalizedSteps = ((steps % 4) + 4) % 4;
  let [x, y, z] = vector;
  for (let i = 0; i < normalizedSteps; i++) {
    if (axis === 'x') { const p = y, q = z; y = q; z = -p; }
    else if (axis === 'y') { const p = z, q = x; z = q; x = -p; }
    else { const p = x, q = y; x = q; y = -p; }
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

const IDENTITY_ORIENTATION = { worldOfLocalX: [1, 0, 0], worldOfLocalY: [0, 1, 0], worldOfLocalZ: [0, 0, 1] };
const FACE_AXIS = { R: { axis: 'x', sign: 1 }, L: { axis: 'x', sign: -1 }, U: { axis: 'y', sign: 1 }, D: { axis: 'y', sign: -1 }, F: { axis: 'z', sign: 1 }, B: { axis: 'z', sign: -1 } };
const BASE_STEPS = { CW: 1, CCW: -1, DOUBLE: 2 };

function parseModifier(notation) {
  const suffix = notation.slice(1);
  return suffix === "'" ? 'CCW' : suffix === '2' ? 'DOUBLE' : 'CW';
}

function applyMove(cubies, notationStr) {
  const face = notationStr[0];
  const modifier = parseModifier(notationStr);
  const { axis, sign } = FACE_AXIS[face];
  const steps = BASE_STEPS[modifier] * sign;
  const coordIndex = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  return cubies.map(cubie => {
    if (cubie.gridPosition[coordIndex] !== sign) return cubie;
    return { ...cubie, gridPosition: rotateVectorAroundAxis(axis, cubie.gridPosition, steps), orientation: rotateOrientation(axis, cubie.orientation, steps) };
  });
}

function sameVector(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }
function isIdentityOrientation(o) {
  return sameVector(o.worldOfLocalX, [1, 0, 0]) && sameVector(o.worldOfLocalY, [0, 1, 0]) && sameVector(o.worldOfLocalZ, [0, 0, 1]);
}

// OLD isSolved (buggy)
function isSolvedOld(cubies) {
  return cubies.every(c => sameVector(c.gridPosition, c.homePosition) && isIdentityOrientation(c.orientation));
}

// NEW isSolved (fixed) — centers exempt from orientation check
function isCenterCubie(cubie) {
  return cubie.homePosition.filter(v => v !== 0).length === 1;
}
function isSolvedNew(cubies) {
  return cubies.every(cubie => {
    if (!sameVector(cubie.gridPosition, cubie.homePosition)) return false;
    if (isCenterCubie(cubie)) return true;
    return isIdentityOrientation(cubie.orientation);
  });
}

function generateSolvedCubies() {
  const cubies = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (x === 0 && y === 0 && z === 0) continue;
    cubies.push({ id: `${x}_${y}_${z}`, gridPosition: [x, y, z], homePosition: [x, y, z], orientation: { ...IDENTITY_ORIENTATION } });
  }
  return cubies;
}

function testScramble(label, moves) {
  let cubies = generateSolvedCubies();
  for (const m of moves) cubies = applyMove(cubies, m);

  const cube = new Cube();
  cube.move(moves.join(' '));
  const solution = cube.solve().trim();
  const solMoves = solution ? solution.split(/\s+/) : [];

  let check = [...cubies];
  for (const m of solMoves) check = applyMove(check, m);

  const oldResult = isSolvedOld(check);
  const newResult = isSolvedNew(check);

  const status = newResult ? '✅ PASS' : '❌ FAIL';
  const regression = oldResult !== newResult ? ' (behavior changed)' : '';
  console.log(`${status} ${label} | old: ${oldResult}, new: ${newResult}${regression}`);
}

console.log('=== Verifying isSolved fix ===\n');
testScramble('Level 1 (R U R\' U\')', ['R', 'U', "R'", "U'"]);
testScramble('Level 2 (F R U R\' U\' F\' R U R\' U\')', ['F', 'R', 'U', "R'", "U'", "F'", 'R', 'U', "R'", "U'"]);
testScramble('Level 3 (long)', ['R', "U'", 'F2', 'L', "B'", 'D2', "R'", 'U', 'B', "L'", 'F', "D'", 'R2', "U'", 'L2', 'B2']);

// Test that actually scrambled cubies still report false
console.log('\n=== Sanity checks (should all report NOT solved) ===');
{
  let cubies = generateSolvedCubies();
  cubies = applyMove(cubies, 'R');
  console.log(`After single R move — old: ${isSolvedOld(cubies)}, new: ${isSolvedNew(cubies)} (both should be false)`);
}
{
  let cubies = generateSolvedCubies();
  cubies = applyMove(cubies, 'U');
  console.log(`After single U move — old: ${isSolvedOld(cubies)}, new: ${isSolvedNew(cubies)} (both should be false)`);
}
