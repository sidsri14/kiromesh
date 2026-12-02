import { KiroMeshNode } from '../../src/mesh_node.mjs';

/**
 * Skeleton Crew App 1: Autonomous Swarm Task Router
 * Uses KiroMeshNode's peer discovery and gossip state replication to route
 * tasks to peers advertising matching capabilities.
 */
export class SwarmTaskRouter {
  constructor(nodeId = 'task-router-1') {
    this.node = new KiroMeshNode({ id: nodeId, capabilities: ['task-routing'] });
  }

  registerWorker(id, capabilities = []) {
    return this.node.registerPeer({ id, capabilities });
  }

  dispatchTask(taskId, requiredCapability, payload = {}) {
    const topology = this.node.getTopology();
    const candidate = topology.activePeers.find(
      (p) => p.status === 'reachable' && p.capabilities.includes(requiredCapability)
    );
    if (!candidate) {
      return { dispatched: false, reason: `no_peer_with_capability:${requiredCapability}` };
    }
    const envelope = this.node.publishState(`task:${taskId}`, {
      assignedTo: candidate.id,
      capability: requiredCapability,
      payload,
      status: 'dispatched'
    });
    return { dispatched: true, workerId: candidate.id, envelope };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const router = new SwarmTaskRouter();
  router.registerWorker('worker-gpu-1', ['inference', 'vision']);
  router.registerWorker('worker-sql-1', ['analytics']);
  console.log(JSON.stringify(router.dispatchTask('job-42', 'inference', { prompt: 'audit' }), null, 2));
}
