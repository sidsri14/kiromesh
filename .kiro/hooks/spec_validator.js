import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..', '..');

export function validateSpec(root = projectRoot) {
  const specPath = path.join(root, '.kiro', 'specs', 'p2p_mesh.md');
  const srcPath = path.join(root, 'src', 'mesh_node.mjs');

  if (!fs.existsSync(specPath)) {
    throw new Error(`Missing specification: ${specPath}`);
  }
  if (!fs.existsSync(srcPath)) {
    throw new Error(`Missing core implementation: ${srcPath}`);
  }

  const srcCode = fs.readFileSync(srcPath, 'utf8');
  const requiredMethods = ['registerPeer', 'publishState', 'applyGossip', 'getTopology'];

  for (const method of requiredMethods) {
    if (!srcCode.includes(method)) {
      throw new Error(`Specification violation: ${method} is not implemented in mesh_node.mjs`);
    }
  }

  return { status: 'passed', validatedMethods: requiredMethods, root };
}

if (process.argv[1] && process.argv[1].endsWith('spec_validator.js')) {
  const result = validateSpec();
  console.log('[Kiro Hook] Spec Validation Passed:', result);
}
