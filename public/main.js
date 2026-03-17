const content = document.getElementById('content');
const path = window.location.pathname;

const state = {
  cart: []
};

function byId(id) {
  return document.getElementById(id);
}

async function api(pathname, options = {}) {
  const response = await fetch(pathname, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'API error');
  return data;
}

function escapeHtml(input) {
  return String(input)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatPrice(price) {
  return `$${Number(price).toFixed(2)}`;
}

function renderAdmin() {
  content.innerHTML = byId('admin-template').innerHTML;
  const form = byId('restaurant-form');
  const list = byId('restaurant-list');
  const feedback = byId('admin-feedback');

  async function loadRestaurants() {
    const restaurants = await api('/api/restaurants');
    list.innerHTML = restaurants
      .map((restaurant) => {
        const rows = Array.from({ length: restaurant.tableCount }, (_, i) => i + 1)
          .map((table) => {
            const link = `${window.location.origin}/menu?restaurant=${restaurant.id}&table=${table}`;
            const qr = `https://api.qrserver.com/v1/create-qr-code/?size=130x130&data=${encodeURIComponent(link)}`;
            return `<div class="row"><strong>Table ${table}</strong><br/><small>${link}</small><br/><img class="qr" src="${qr}" alt="QR for table ${table}"/></div>`;
          })
          .join('');

        return `<section class="row"><h4>${escapeHtml(restaurant.name)}</h4><small>ID: ${restaurant.id}</small>${rows}</section>`;
      })
      .join('');
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    feedback.textContent = '';
    const values = new FormData(form);
    try {
      await api('/api/restaurants', {
        method: 'POST',
        body: JSON.stringify({
          name: values.get('name'),
          tableCount: Number(values.get('tableCount')),
          menu: JSON.parse(values.get('menuJson'))
        })
      });
      form.reset();
      feedback.textContent = 'Restaurant saved successfully.';
      await loadRestaurants();
    } catch (error) {
      feedback.textContent = error.message;
    }
  });

  loadRestaurants().catch((error) => {
    feedback.textContent = error.message;
  });
}

async function renderMenu() {
  content.innerHTML = byId('menu-template').innerHTML;
  const params = new URLSearchParams(window.location.search);
  const restaurantId = params.get('restaurant');
  const table = params.get('table');
  const menuState = byId('menu-state');
  const menuItems = byId('menu-items');
  const feedback = byId('menu-feedback');

  if (!restaurantId || !table) {
    menuState.textContent = 'Missing restaurant or table in URL.';
    return;
  }

  const restaurant = await api(`/api/restaurants/${restaurantId}`);
  menuState.innerHTML = `<strong>${escapeHtml(restaurant.name)}</strong> · Table ${escapeHtml(table)}`;

  menuItems.innerHTML = restaurant.menu
    .map((item, index) => {
      const options = Array.isArray(item.options) ? item.options : [];
      const optionsMarkup = options
        .map(
          (option) =>
            `<label><input type="checkbox" data-item="${index}" value="${escapeHtml(option)}"/> ${escapeHtml(option)}</label>`
        )
        .join('');
      return `<article class="row"><h4>${escapeHtml(item.name)} — ${formatPrice(item.price)}</h4><div>${optionsMarkup}</div><button type="button" data-add="${index}">Add to order</button></article>`;
    })
    .join('');

  menuItems.addEventListener('click', (event) => {
    if (!event.target.dataset.add) return;
    const idx = Number(event.target.dataset.add);
    const item = restaurant.menu[idx];
    const selectedOptions = [...menuItems.querySelectorAll(`input[data-item="${idx}"]:checked`)].map(
      (input) => input.value
    );

    state.cart.push({
      name: item.name,
      price: item.price,
      options: selectedOptions
    });

    feedback.textContent = `${state.cart.length} item(s) in order.`;
  });

  byId('submit-order').addEventListener('click', async () => {
    if (!state.cart.length) {
      feedback.textContent = 'Add at least one item.';
      return;
    }

    try {
      const order = await api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId,
          table,
          items: state.cart
        })
      });
      state.cart = [];
      feedback.textContent = `Order ${order.id} placed successfully.`;
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
}

function renderKitchen() {
  content.innerHTML = byId('kitchen-template').innerHTML;
  const input = byId('kitchen-restaurant-id');
  const list = byId('order-list');

  async function loadOrders() {
    const id = input.value.trim();
    if (!id) {
      list.textContent = 'Provide a restaurant ID to load orders.';
      return;
    }
    const orders = await api(`/api/orders?restaurantId=${id}`);
    list.innerHTML = orders
      .map(
        (order) => `<article class="row">
          <strong>Order ${order.id}</strong>
          <div>Table ${order.table}</div>
          <div>Status: ${order.status}</div>
          <ul>${order.items
            .map(
              (item) =>
                `<li>${escapeHtml(item.name)} ${
                  item.options?.length ? `(${item.options.map(escapeHtml).join(', ')})` : ''
                }</li>`
            )
            .join('')}</ul>
          <button data-serve="${order.id}" class="secondary">Mark as served</button>
        </article>`
      )
      .join('');
  }

  byId('load-orders').addEventListener('click', () => {
    loadOrders().catch((error) => {
      list.textContent = error.message;
    });
  });

  list.addEventListener('click', async (event) => {
    const orderId = event.target.dataset.serve;
    if (!orderId) return;

    await api(`/api/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'served' })
    });

    await loadOrders();
  });
}

if (path === '/admin' || path === '/') {
  renderAdmin();
} else if (path === '/menu') {
  renderMenu().catch((error) => {
    content.textContent = error.message;
  });
} else if (path === '/kitchen') {
  renderKitchen();
}
