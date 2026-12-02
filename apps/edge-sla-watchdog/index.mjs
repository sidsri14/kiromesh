import { KiroMeshNode } from '../../src/mesh_node.mjs';

/**
 * Skeleton Crew App 2: Edge SLA & Heartbeat Watchdog
 * Uses KiroMeshNode's TTL peer expiration and gossip replication to track
 * edge-node availability and publish SLA incident alerts.
 */
export class EdgeSlaWatchdog {
  constructor(nodeId = 'sla-watchdog-1', peerTtlMs = 5000) {
    this.node = new KiroMeshNode({ id: nodeId, capabilities: ['sla-monitoring'], peerTtlMs });
    this.incidents = [];
    this.node.on('peer:expired', (ev) => {
      const incident = this.node.publishState(`incident:${ev.id}`, {
        peerId: ev.id,
        reason: ev.reason,
        severity: 'high'
      });
      this.incidents.push(incident);
    });
  }

  watchPeer(id, lastSeenOverrideMs = null) {
    this.node.registerPeer({ id, capabilities: ['edge-worker'] });
    if (lastSeenOverrideMs !== null) {
      const peer = this.node.peers.get(id);
      if (peer) peer.lastSeen = lastSeenOverrideMs;
    }
  }

  evaluate() {
    this.node._tick();
    return {
      activePeers: this.node.getTopology().peerCount,
      incidentsRecorded: this.incidents.length,
      incidents: this.incidents
    };
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const watchdog = new EdgeSlaWatchdog('sla-watchdog-demo', 1000);
  watchdog.watchPeer('edge-eu-1', Date.now() - 5000);
  watchdog.watchPeer('edge-us-1');
  console.log(JSON.stringify(watchdog.evaluate(), null, 2));
}
