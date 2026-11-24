import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KiroMeshNode } from '../src/mesh_node.mjs';

test('KiroMeshNode lifecycle: start and stop', () => {
  const node = new KiroMeshNode({ id: 'test-node-1', port: 7401 });
  assert.equal(node.status, 'initialized');
  node.start();
  assert.equal(node.status, 'active');
  node.stop();
  assert.equal(node.status, 'stopped');
});

test('Peer discovery and registration', () => {
  const nodeA = new KiroMeshNode({ id: 'node-a', port: 7402 });
  const registered = nodeA.registerPeer({
    id: 'node-b',
    port: 7403,
    capabilities: ['inference-agent']
  });
  assert.equal(registered, true);
  assert.equal(nodeA.peers.size, 1);
  assert.equal(nodeA.peers.get('node-b').capabilities[0], 'inference-agent');
});

test('State broadcast and monotonic sequence numbering', () => {
  const node = new KiroMeshNode({ id: 'node-publisher' });
  const entry1 = node.publishState('agent.status', { ready: true });
  assert.equal(entry1.sequence, 1);
  assert.equal(entry1.origin, 'node-publisher');

  const entry2 = node.publishState('agent.status', { ready: false });
  assert.equal(entry2.sequence, 2);
  assert.equal(node.stateStore.get('agent.status').payload.ready, false);
});

test('Gossip conflict resolution by sequence and timestamp', () => {
  const nodeLocal = new KiroMeshNode({ id: 'node-local' });
  nodeLocal.publishState('job.lock', { owner: 'local' });

  // Outdated gossip should be rejected
  const rejected = nodeLocal.applyGossip({
    key: 'job.lock',
    payload: { owner: 'stale' },
    origin: 'node-remote',
    sequence: 0,
    timestamp: Date.now() - 10000
  });
  assert.equal(rejected, false);
  assert.equal(nodeLocal.stateStore.get('job.lock').payload.owner, 'local');

  // Higher sequence gossip should be accepted
  const accepted = nodeLocal.applyGossip({
    key: 'job.lock',
    payload: { owner: 'remote-winner' },
    origin: 'node-remote',
    sequence: 5,
    timestamp: Date.now()
  });
  assert.equal(accepted, true);
  assert.equal(nodeLocal.stateStore.get('job.lock').payload.owner, 'remote-winner');
});

test('Topology inspection schema', () => {
  const node = new KiroMeshNode({ id: 'node-top' });
  node.registerPeer({ id: 'peer-1', port: 8000 });
  node.publishState('test.key', { val: 42 });

  const topo = node.getTopology();
  assert.equal(topo.nodeId, 'node-top');
  assert.equal(topo.peerCount, 1);
  assert.equal(topo.stateKeys.includes('test.key'), true);
});
