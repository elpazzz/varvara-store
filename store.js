(function () {
  'use strict';

  var API_BASE = window.API_BASE || '';

  var products = [
    { id: '1', name: 'Plush Bunny', category: 'amigurumi', price: 38, image: 'https://images.unsplash.com/photo-1587654780291-39c9594dc99f?w=600&q=80' },
    { id: '2', name: 'Crochet Tote Bag', category: 'bags', price: 45, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&q=80' },
    { id: '3', name: 'Bear & Bunny Set', category: 'amigurumi', price: 72, image: 'https://images.unsplash.com/photo-1610701596007-11502861dcfa?w=600&q=80' },
    { id: '4', name: 'Heart Pillow', category: 'pillows', price: 42, image: 'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=600&q=80' }
  ];

  let cart = JSON.parse(localStorage.getItem('varvara_store_cart') || '[]');

  const el = (id) => document.getElementById(id);
  const productsEl = el('products');
  const filtersEl = el('shop-filters');
  const cartCountEl = el('cart-count');
  const cartItemsEl = el('cart-items');
  const cartTotalEl = el('cart-total');
  const cartDrawer = el('cart-drawer');
  const cartOverlay = el('cart-overlay');

  var currentFilter = 'all';

  function loadProducts() {
    fetch(API_BASE + '/api/products')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (list) {
        if (list && list.length > 0) {
          products = list.map(function (p) {
            var cat = (p.category || '').toString().toLowerCase();
            return {
              id: String(p.id),
              name: p.name,
              category: cat || null,
              price: p.price != null ? p.price : Math.round((p.priceCents || 0) / 100),
              image: p.image || null
            };
          });
        }
        renderProducts();
      })
      .catch(function () {
        renderProducts();
      });
  }

  function saveCart() {
    localStorage.setItem('varvara_store_cart', JSON.stringify(cart));
    updateCartUI();
  }

  function totalItems() {
    return cart.reduce((sum, item) => sum + item.qty, 0);
  }

  function totalPrice() {
    return cart.reduce((sum, item) => {
      const p = products.find(function (pr) { return pr.id === item.id; });
      return sum + (p ? p.price * item.qty : 0);
    }, 0);
  }

  function updateCartUI() {
    const count = totalItems();
    if (cartCountEl) {
      cartCountEl.textContent = count;
      cartCountEl.dataset.count = count;
    }
    renderCartItems();
    if (cartTotalEl) cartTotalEl.textContent = '$' + totalPrice();
  }

  function renderProducts() {
    if (!productsEl) return;
    var visible = products.filter(function (p) {
      if (!currentFilter || currentFilter === 'all') return true;
      var cat = (p.category || '').toString().toLowerCase();
      return cat === currentFilter;
    });

    productsEl.innerHTML = visible.map(function (p) {
      const imgStyle = p.image ? ' background-image: url(\'' + p.image + '\');' : '';
      return (
        '<article class="product-card" data-id="' + p.id + '">' +
          '<div class="product-image" style="' + imgStyle + '" aria-hidden="true"></div>' +
          '<div class="product-info">' +
            '<h3 class="product-name">' + escapeHtml(p.name) + '</h3>' +
            '<p class="product-price">$' + p.price + '</p>' +
            '<button type="button" class="btn btn-primary btn-add" data-id="' + p.id + '">Add to cart</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    productsEl.querySelectorAll('.btn-add').forEach(function (btn) {
      btn.addEventListener('click', function () {
        addToCart(btn.getAttribute('data-id'));
      });
    });
  }

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function addToCart(productId) {
    const existing = cart.find(function (item) { return item.id === productId; });
    if (existing) existing.qty += 1;
    else cart.push({ id: productId, qty: 1 });
    saveCart();
    openCart();
  }

  function removeFromCart(productId) {
    cart = cart.filter(function (item) { return item.id !== productId; });
    saveCart();
  }

  function renderCartItems() {
    if (!cartItemsEl) return;
    if (cart.length === 0) {
      cartItemsEl.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
      return;
    }
    cartItemsEl.innerHTML = cart.map(function (item) {
      const p = products.find(function (pr) { return pr.id === item.id; });
      if (!p) return '';
      const imgStyle = p.image ? ' background-image: url(\'' + p.image + '\');' : '';
      return (
        '<div class="cart-item" data-id="' + p.id + '">' +
          '<div class="cart-item-image" style="' + imgStyle + '"></div>' +
          '<div class="cart-item-details">' +
            '<p class="cart-item-name">' + escapeHtml(p.name) + ' × ' + item.qty + '</p>' +
            '<p class="cart-item-price">$' + (p.price * item.qty) + '</p>' +
            '<button type="button" class="cart-item-remove" data-id="' + p.id + '">Remove</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    cartItemsEl.querySelectorAll('.cart-item-remove').forEach(function (btn) {
      btn.addEventListener('click', function () {
        removeFromCart(btn.getAttribute('data-id'));
      });
    });
  }

  function openCart() {
    if (cartDrawer) cartDrawer.setAttribute('aria-hidden', 'false');
    if (cartOverlay) cartOverlay.setAttribute('aria-hidden', 'false');
    if (cartDrawer) cartDrawer.classList.add('is-open');
    if (cartOverlay) cartOverlay.classList.add('is-open');
  }

  function closeCart() {
    if (cartDrawer) cartDrawer.setAttribute('aria-hidden', 'true');
    if (cartOverlay) cartOverlay.setAttribute('aria-hidden', 'true');
    if (cartDrawer) cartDrawer.classList.remove('is-open');
    if (cartOverlay) cartOverlay.classList.remove('is-open');
  }

  if (el('cart-trigger')) el('cart-trigger').addEventListener('click', openCart);
  if (el('cart-close')) el('cart-close').addEventListener('click', closeCart);
  if (cartOverlay) cartOverlay.addEventListener('click', closeCart);

  if (el('checkout-btn')) {
    el('checkout-btn').addEventListener('click', function () {
      if (cart.length === 0) return;
      var btn = el('checkout-btn');
      var origText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Redirecting…';

      var origin = window.location.origin || (window.location.protocol + '//' + window.location.host);
      var successUrl = origin + (window.location.pathname.replace(/\/?index\.html$/, '') || '') + '/success.html?session_id={CHECKOUT_SESSION_ID}';
      var cancelUrl = origin + (window.location.pathname.replace(/\/?index\.html$/, '') || '') + '/cancel.html';

      fetch(API_BASE + '/api/checkout/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map(function (item) { return { id: item.id, qty: item.qty }; }),
          successUrl: successUrl,
          cancelUrl: cancelUrl
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.url) {
            window.location.href = data.url;
            return;
          }
          throw new Error(data.error || 'Checkout failed');
        })
        .catch(function (err) {
          btn.disabled = false;
          btn.textContent = origText;
          alert(err.message || 'Checkout failed. Is the backend running and Stripe configured?');
        });
    });
  }

  if (el('custom-order-btn')) {
    el('custom-order-btn').addEventListener('click', function () {
      alert('Custom order: In a real site, this could open a form or email mailto:. Add your contact or form here.');
    });
  }

  if (el('subscribe-btn')) {
    el('subscribe-btn').addEventListener('click', function () {
      var input = el('footer-email');
      var email = input && input.value ? input.value.trim() : '';
      if (!email) {
        alert('Please enter your email address.');
        return;
      }
      alert('Thanks for subscribing! In production you’d send this to your newsletter provider.');
    });
  }

  function setFilter(value) {
    currentFilter = value || 'all';
    if (filtersEl) {
      filtersEl.querySelectorAll('.shop-filter').forEach(function (btn) {
        var v = btn.getAttribute('data-filter') || 'all';
        btn.classList.toggle('shop-filter-active', v === currentFilter);
      });
    }
    renderProducts();
  }

  if (filtersEl) {
    filtersEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.shop-filter');
      if (!btn) return;
      var value = btn.getAttribute('data-filter') || 'all';
      setFilter(value);
    });
  }

  document.querySelectorAll('.category-link[data-filter]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      var value = link.getAttribute('data-filter') || 'all';
      setFilter(value);
    });
  });

  loadProducts();
  updateCartUI();
})();
