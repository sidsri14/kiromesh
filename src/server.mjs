import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KiroMeshNode } from './mesh_node.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 7400;

const localNode = new KiroMeshNode({
  id: process.env.NODE_ID || 'kiromesh-core-alpha',
  port: PORT,
  capabilities: ['telemetry-hub', 'scheduler', 'task-broker']
});

localNode.start();

// Seed initial system state
localNode.publishState('swarm.capacity', { availableWorkers: 8, memoryMb: 16384, status: 'ready' });
localNode.publishState('swarm.activeTask', { taskId: 'mesh-bootstrap-01', stage: 'active', priority: 'high' });

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/api/topology') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(localNode.getTopology()));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/state') {
    const states = Object.fromEntries(localNode.stateStore.entries());
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(states));
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/publish') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { key, payload } = JSON.parse(body || '{}');
        if (!key) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'key is required' }));
          return;
        }
        const updated = localNode.publishState(key, payload);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(updated));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'invalid json' }));
      }
    });
    return;
  }

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    const htmlPath = path.join(__dirname, '..', 'public', 'index.html');
    if (fs.existsSync(htmlPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(fs.readFileSync(htmlPath));
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(`<!DOCTYPE html><html><body><h1>KiroMesh Node ${localNode.id} Active</h1></body></html>`);
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not found' }));
});

if (process.env.NODE_ENV !== 'test') {
  server.listen(PORT, () => {
    console.log(`[KiroMesh] Node ${localNode.id} listening on http://localhost:${PORT}`);
  });
}

export { server, localNode };
