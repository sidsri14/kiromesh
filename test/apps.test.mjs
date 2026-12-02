import test from 'node:test';
import assert from 'node:assert/strict';
import { SwarmTaskRouter } from '../apps/swarm-task-router/index.mjs';
import { EdgeSlaWatchdog } from '../apps/edge-sla-watchdog/index.mjs';

test('Skeleton Crew App 1: SwarmTaskRouter dispatches to matching capability', () => {
  const router = new SwarmTaskRouter('router-test');
  router.registerWorker('worker-a', ['gpu']);
  router.registerWorker('worker-b', ['sql']);

  const ok = router.dispatchTask('t1', 'sql', { query: 'SELECT 1' });
  assert.equal(ok.dispatched, true);
  assert.equal(ok.workerId, 'worker-b');

  const miss = router.dispatchTask('t2', 'wasm');
  assert.equal(miss.dispatched, false);
});

test('Skeleton Crew App 2: EdgeSlaWatchdog detects expired peers and gossips SLA incident', () => {
  const watchdog = new EdgeSlaWatchdog('watchdog-test', 1000);
  watchdog.watchPeer('stale-peer', Date.now() - 3000);
  watchdog.watchPeer('fresh-peer');

  const report = watchdog.evaluate();
  assert.equal(report.activePeers, 1);
  assert.equal(report.incidentsRecorded, 1);
  assert.equal(report.incidents[0].payload.peerId, 'stale-peer');
});
