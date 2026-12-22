import {weeklyService} from './weekly-service.mjs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };
const weekly=process.env.CRM_ACCOUNT_FILE?weeklyService(resolve(process.env.CRM_ACCOUNT_FILE,'..')):null;
createServer(async (req, res) => {
  try {
    if(req.url==='/local-weekly'){
      if(!weekly){res.writeHead(404);res.end();return}
      if(req.method!=='POST'||req.headers.host!=='127.0.0.1:4173'||req.headers.origin!=='http://127.0.0.1:4173'||req.headers['sec-fetch-site']!=='same-origin'||req.headers['x-register']!=='weekly'){res.writeHead(403);res.end();return}
      return await weekly(req,res);
    }
    const register=req.url==='/local-accounts'?'accounts':req.url==='/local-contractors'?'contractors':req.url==='/local-wages'?'wages':null;
    const source=register==='accounts'?process.env.CRM_ACCOUNT_FILE:register==='contractors'?process.env.CRM_CONTRACTOR_FILE:process.env.CRM_WAGE_FILE;
    if(register && source){
      if(req.method!=='POST'||req.headers.host!=='127.0.0.1:4173'||req.headers.origin!=='http://127.0.0.1:4173'||req.headers['sec-fetch-site']!=='same-origin'||req.headers['x-register']!==register){
        res.writeHead(403);res.end();return;
      }
      const data=await readFile(source);
      res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin'});
      res.end(data);return;
    }
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403); res.end(); return; }
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': (types[extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(4173, '127.0.0.1', () => console.log('Local: http://127.0.0.1:4173'));
