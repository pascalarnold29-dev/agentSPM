const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

function initStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORE_FILE)) {
    fs.writeFileSync(
      STORE_FILE,
      JSON.stringify({ restaurants: [], orders: [] }, null, 2),
      'utf8'
    );
  }
}

function readStore() {
  initStore();
  return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
}

function writeStore(store) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(reqPath, res) {
  const filePath = path.join(PUBLIC_DIR, reqPath === '/' ? 'index.html' : reqPath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    const ext = path.extname(filePath);
    const contentTypes = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8'
    };

    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'text/plain; charset=utf-8' });
    res.end(content);
  });
}

function randomId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function routes(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/api/restaurants') {
    const store = readStore();
    return sendJson(res, 200, store.restaurants);
  }

  if (req.method === 'POST' && url.pathname === '/api/restaurants') {
    return parseBody(req)
      .then((body) => {
        if (!body.name || !Array.isArray(body.menu)) {
          return sendJson(res, 400, { error: 'name and menu are required' });
        }

        const restaurant = {
          id: randomId('rest'),
          name: body.name,
          tableCount: Number(body.tableCount || 10),
          menu: body.menu,
          createdAt: new Date().toISOString()
        };

        const store = readStore();
        store.restaurants.push(restaurant);
        writeStore(store);
        sendJson(res, 201, restaurant);
      })
      .catch((error) => sendJson(res, 400, { error: error.message }));
  }

  if (req.method === 'GET' && url.pathname.startsWith('/api/restaurants/')) {
    const id = url.pathname.split('/')[3];
    const store = readStore();
    const restaurant = store.restaurants.find((r) => r.id === id);
    if (!restaurant) return sendJson(res, 404, { error: 'Restaurant not found' });
    return sendJson(res, 200, restaurant);
  }

  if (req.method === 'POST' && url.pathname === '/api/orders') {
    return parseBody(req)
      .then((body) => {
        if (!body.restaurantId || !body.table || !Array.isArray(body.items) || !body.items.length) {
          return sendJson(res, 400, { error: 'restaurantId, table, items are required' });
        }

        const store = readStore();
        const restaurant = store.restaurants.find((r) => r.id === body.restaurantId);
        if (!restaurant) return sendJson(res, 404, { error: 'Restaurant not found' });

        const order = {
          id: randomId('ord'),
          restaurantId: body.restaurantId,
          table: String(body.table),
          items: body.items,
          status: 'new',
          createdAt: new Date().toISOString()
        };

        store.orders.push(order);
        writeStore(store);
        sendJson(res, 201, order);
      })
      .catch((error) => sendJson(res, 400, { error: error.message }));
  }

  if (req.method === 'GET' && url.pathname === '/api/orders') {
    const restaurantId = url.searchParams.get('restaurantId');
    const store = readStore();
    const orders = restaurantId
      ? store.orders.filter((order) => order.restaurantId === restaurantId)
      : store.orders;
    return sendJson(res, 200, orders);
  }

  if (req.method === 'PATCH' && url.pathname.startsWith('/api/orders/')) {
    return parseBody(req)
      .then((body) => {
        const orderId = url.pathname.split('/')[3];
        const store = readStore();
        const order = store.orders.find((item) => item.id === orderId);
        if (!order) return sendJson(res, 404, { error: 'Order not found' });
        order.status = body.status || order.status;
        writeStore(store);
        sendJson(res, 200, order);
      })
      .catch((error) => sendJson(res, 400, { error: error.message }));
  }

  if (url.pathname === '/admin' || url.pathname === '/menu' || url.pathname === '/kitchen') {
    return serveStatic('/index.html', res);
  }

  serveStatic(url.pathname, res);
}

initStore();

http
  .createServer(routes)
  .listen(PORT, () => console.log(`Restaurant QR app running on http://localhost:${PORT}`));
