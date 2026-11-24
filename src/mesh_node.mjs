import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';

/**
 * KiroMeshNode represents a sovereign peer within the agentic telemetry network.
 * It coordinates health heartbeats, distributed state broadcasts, and task discovery.
 */
export class KiroMeshNode extends EventEmitter {
  constructor(options = {}) {
    super();
    this.id = options.id || `kiro-peer-${crypto.randomBytes(4).toString('hex')}`;
    this.port = options.port || 7400;
    this.capabilities = options.capabilities || ['telemetry', 'agent-routing'];
    this.peers = new Map();
    this.stateStore = new Map();
    this.sequence = 0;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs || 2000;
    this.peerTtlMs = options.peerTtlMs || 6000;
    this.timer = null;
    this.status = 'initialized';
  }

  start() {
    this.status = 'active';
    this.timer = setInterval(() => this._tick(), this.heartbeatIntervalMs);
    this.emit('started', { id: this.id, port: this.port });
    return this;
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.status = 'stopped';
    this.emit('stopped', { id: this.id });
    return this;
  }

  registerPeer(peerInfo) {
    if (!peerInfo || !peerInfo.id || peerInfo.id === this.id) return false;
    const existing = this.peers.get(peerInfo.id);
    const updated = {
      id: peerInfo.id,
      port: peerInfo.port || 7400,
      capabilities: peerInfo.capabilities || [],
      lastSeen: Date.now(),
      status: 'reachable',
      metadata: peerInfo.metadata || {}
    };
    this.peers.set(peerInfo.id, updated);
    if (!existing) {
      this.emit('peer:discovered', updated);
    } else {
      this.emit('peer:updated', updated);
    }
    return true;
  }

  publishState(key, payload) {
    this.sequence += 1;
    const entry = {
      key,
      payload,
      origin: this.id,
      sequence: this.sequence,
      timestamp: Date.now()
    };
    this.stateStore.set(key, entry);
    this.emit('state:updated', entry);
    return entry;
  }

  applyGossip(envelope) {
    if (!envelope || !envelope.key || !envelope.origin) return false;
    const current = this.stateStore.get(envelope.key);
    if (!current || envelope.sequence > current.sequence || 
       (envelope.sequence === current.sequence && envelope.timestamp > current.timestamp)) {
      this.stateStore.set(envelope.key, envelope);
      this.emit('state:synchronized', envelope);
      return true;
    }
    return false;
  }

  getTopology() {
    return {
      nodeId: this.id,
      status: this.status,
      peerCount: this.peers.size,
      activePeers: Array.from(this.peers.values()),
      stateKeys: Array.from(this.stateStore.keys())
    };
  }

  _tick() {
    const now = Date.now();
    for (const [peerId, peer] of this.peers.entries()) {
      if (now - peer.lastSeen > this.peerTtlMs) {
        this.peers.delete(peerId);
        this.emit('peer:expired', { id: peerId, reason: 'ttl_exceeded' });
      }
    }
    this.emit('heartbeat', {
      origin: this.id,
      timestamp: now,
      peers: this.peers.size,
      sequence: this.sequence
    });
  }
}
