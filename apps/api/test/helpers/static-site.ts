import { createServer, type Server } from 'http';
import type { AddressInfo } from 'net';

const TODO_PAGE = [
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Todos</title></head>',
  '<body><main><h1>todos</h1>',
  '<input placeholder="What needs to be done?" aria-label="New todo" id="new">',
  '<ul id="list"></ul></main>',
  '<script>',
  "const input = document.getElementById('new');",
  "input.addEventListener('keydown', (event) => {",
  "  if (event.key !== 'Enter' || !input.value.trim()) return;",
  "  const item = document.createElement('li');",
  "  item.dataset.testid = 'todo-item';",
  '  item.textContent = input.value.trim();',
  "  document.getElementById('list').appendChild(item);",
  "  input.value = '';",
  '});',
  '</script></body></html>',
].join('\n');

export interface StaticSite {
  url: string;
  close: () => Promise<void>;
}

export async function startStaticSite(): Promise<StaticSite> {
  const server: Server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(TODO_PAGE);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
