import test from 'node:test';
import assert from 'node:assert/strict';
import { KiroMeshNode } from '../src/mesh_node.mjs';

test('Property 1: Eventual consistency under random message reordering', () => {
  const nodeCount = 5;
  const nodes = Array.from({ length: nodeCount }, (_, i) => new KiroMeshNode({ id: `pbt-node-${i}` }));

  // Connect all nodes in a full mesh
  for (let i = 0; i < nodeCount; i++) {
    for (let j = 0; j < nodeCount; j++) {
      if (i !== j) nodes[i].registerPeer({ id: nodes[j].id });
    }
  }

  // Generate 20 distinct state updates across random nodes
  const envelopes = [];
  for (let step = 0; step < 20; step++) {
    const publisher = nodes[step % nodeCount];
    const env = publisher.publishState(`sensor-${step % 5}`, { step, value: Math.random() });
    envelopes.push(env);
  }

  // Shuffle envelopes randomly to simulate arbitrary network delay and reordering
  const shuffled = [...envelopes].sort(() => Math.random() - 0.5);

  // Deliver shuffled envelopes to all nodes
  for (const env of shuffled) {
    for (const node of nodes) {
      node.applyGossip(env);
    }
  }

  // Verify all nodes converged to the exact same state store values
  const baseline = nodes[0].stateStore;
  for (let i = 1; i < nodeCount; i++) {
    assert.equal(nodes[i].stateStore.size, baseline.size, `Node ${i} should have identical key count`);
    for (const [k, v] of baseline.entries()) {
      const peerEntry = nodes[i].stateStore.get(k);
      assert.ok(peerEntry, `Node ${i} must contain key ${k}`);
      assert.equal(peerEntry.sequence, v.sequence, `Sequence mismatch on key ${k}`);
      assert.deepEqual(peerEntry.payload, v.payload, `Payload mismatch on key ${k}`);
    }
  }
});

test('Property 2: Monotonicity invariant under out-of-order gossip', () => {
  const node = new KiroMeshNode({ id: 'pbt-monotonic-node' });
  const key = 'telemetry-metric';

  const updates = [
    { key, origin: 'remote-1', sequence: 1, timestamp: 1000, payload: { val: 'first' } },
    { key, origin: 'remote-1', sequence: 3, timestamp: 3000, payload: { val: 'third' } },
    { key, origin: 'remote-1', sequence: 2, timestamp: 2000, payload: { val: 'second' } }, // Out-of-order older seq
    { key, origin: 'remote-1', sequence: 4, timestamp: 4000, payload: { val: 'fourth' } }
  ];

  for (const update of updates) {
    node.applyGossip(update);
  }

  // Out of order seq: 2 must NOT have overwritten seq: 3
  const finalState = node.stateStore.get(key);
  assert.equal(finalState.sequence, 4);
  assert.equal(finalState.payload.val, 'fourth');
});

test('Property 3: Idempotency under replay storm', () => {
  const node = new KiroMeshNode({ id: 'pbt-idempotent-node' });
  const envelope = {
    key: 'cluster-config',
    origin: 'leader-0',
    sequence: 42,
    timestamp: 1700000000000,
    payload: { maxPeers: 100, consensus: 'raft' }
  };

  let appliedEvents = 0;
  node.on('state:synchronized', () => { appliedEvents++; });

  // Apply the same envelope 50 times
  for (let i = 0; i < 50; i++) {
    node.applyGossip(envelope);
  }

  // Exactly 1 synchronization event should have fired
  assert.equal(appliedEvents, 1, 'Idempotent gossip must only apply once');
  assert.equal(node.stateStore.size, 1);
  assert.equal(node.stateStore.get('cluster-config').sequence, 42);
});

test('Property 4: Partition and reconciliation invariant', () => {
  // Partition A: Node 0 & Node 1
  // Partition B: Node 2 & Node 3
  const nodeA0 = new KiroMeshNode({ id: 'node-A0' });
  const nodeA1 = new KiroMeshNode({ id: 'node-A1' });
  const nodeB0 = new KiroMeshNode({ id: 'node-B0' });
  const nodeB1 = new KiroMeshNode({ id: 'node-B1' });

  // During partition: A nodes only communicate with A
  nodeA0.registerPeer({ id: nodeA1.id });
  nodeA1.registerPeer({ id: nodeA0.id });

  // B nodes only communicate with B
  nodeB0.registerPeer({ id: nodeB1.id });
  nodeB1.registerPeer({ id: nodeB0.id });

  // Independent concurrent state publishing during partition
  const envA = nodeA0.publishState('service:auth', { status: 'degraded', region: 'eu-north' });
  nodeA1.applyGossip(envA);

  const envB = nodeB0.publishState('service:payment', { status: 'healthy', region: 'us-east' });
  nodeB1.applyGossip(envB);

  // Assert partition isolation
  assert.equal(nodeA0.stateStore.has('service:payment'), false);
  assert.equal(nodeB0.stateStore.has('service:auth'), false);

  // Heal partition: cross-gossip all state
  const cluster = [nodeA0, nodeA1, nodeB0, nodeB1];
  for (const n of cluster) {
    for (const other of cluster) {
      if (n.id !== other.id) {
        n.registerPeer({ id: other.id });
        for (const state of other.stateStore.values()) {
          n.applyGossip(state);
        }
      }
    }
  }

  // After healing, all 4 nodes must contain both service states
  for (const n of cluster) {
    assert.equal(n.stateStore.size, 2);
    assert.ok(n.stateStore.has('service:auth'));
    assert.ok(n.stateStore.has('service:payment'));
    assert.equal(n.peers.size, 3);
  }
});
