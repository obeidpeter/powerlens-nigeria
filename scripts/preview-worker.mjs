// Managed preview launches this development entry on loopback. Production uses the
// Sites Worker and its real DB binding, not this Node/SQLite adapter.
import http from 'node:http';
import {mkdir} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {createTestDB} from '../tests/hosted-corrections-db.mjs';

await import('./build-worker.mjs');
const {default:worker} = await import('../dist/server/index.js');
const localRoot = fileURLToPath(new URL('../.sites-runtime/',import.meta.url));
await mkdir(localRoot,{recursive:true});
const database = createTestDB(localRoot+'/corrections.sqlite');
const portIndex = process.argv.indexOf('--port');
const portArgument = process.argv.find(arg=>arg.startsWith('--port='));
const port = Number(portArgument?.slice(7) || (portIndex>=0 && process.argv[portIndex+1]) || process.env.PORT || 4173);
const server = http.createServer(async(incoming,outgoing) => {
  try {
    const headers = new Headers();
    for (const [name,value] of Object.entries(incoming.headers)) {
      if (value!==undefined && !name.toLowerCase().startsWith('oai-authenticated-')) headers.set(name,String(value));
    }
    const init = {method:incoming.method,headers};
    if (incoming.method!=='GET' && incoming.method!=='HEAD') {
      init.body = Readable.toWeb(incoming);
      init.duplex = 'half';
    }
    const request = new Request(new URL(incoming.url,'http://'+incoming.headers.host),init);
    const response = await worker.fetch(request,{DB:database}, {});
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500,{'Content-Type':'text/plain'});
    outgoing.end('Preview request failed');
  }
});
server.listen(port,'127.0.0.1',()=>console.log('PowerLens preview listening on http://127.0.0.1:'+port));
for (const signal of ['SIGTERM','SIGINT']) process.once(signal,()=>server.close(()=>database.close()));
