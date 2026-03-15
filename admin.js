(function () {
  'use strict';

  var API_BASE = window.API_BASE || '';

  var els = function (id) { return document.getElementById(id); };
  var loginCard = els('admin-login-card');
  var productsCard = els('admin-products-card');
  var logoutBtn = els('admin-logout');
  var loginForm = els('admin-login-form');
  var loginError = els('admin-login-error');
  var productsError = els('admin-products-error');
  var productsBody = els('admin-products-body');

  function setLoggedIn(loggedIn) {
    if (!loginCard || !productsCard || !logoutBtn) return;
    loginCard.style.display = loggedIn ? 'none' : 'block';
    productsCard.style.display = loggedIn ? 'block' : 'none';
    logoutBtn.style.display = loggedIn ? 'inline-flex' : 'none';
  }

  function showError(el, msg) {
    if (!el) return;
    if (!msg) {
      el.style.display = 'none';
      el.textContent = '';
    } else {
      el.style.display = 'block';
      el.textContent = msg;
    }
  }

  function fetchJson(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    opts.credentials = 'include';
    return fetch(API_BASE + path, opts).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (body) {
          var err = new Error(body.error || ('Request failed with ' + r.status));
          err.status = r.status;
          throw err;
        });
      }
      return r.json();
    });
  }

  function loadMe() {
    fetchJson('/api/admin/me')
      .then(function () {
        setLoggedIn(true);
        loadProducts();
      })
      .catch(function () {
        setLoggedIn(false);
      });
  }

  function onLoginSubmit(e) {
    e.preventDefault();
    showError(loginError, '');
    var pwd = (document.getElementById('admin-password').value || '').trim();
    if (!pwd) {
      showError(loginError, 'Введите пароль администратора.');
      return;
    }
    fetchJson('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: pwd })
    })
      .then(function () {
        document.getElementById('admin-password').value = '';
        setLoggedIn(true);
        loadProducts();
      })
      .catch(function (err) {
        if (err.status === 401) {
          showError(loginError, 'Неверный пароль.');
        } else {
          showError(loginError, err.message || 'Ошибка входа.');
        }
      });
  }

  function onLogout() {
    fetchJson('/api/admin/logout', { method: 'POST' })
      .catch(function () {})
      .finally(function () {
        setLoggedIn(false);
      });
  }

  function loadProducts() {
    showError(productsError, '');
    fetchJson('/api/admin/products')
      .then(function (list) {
        renderProducts(list || []);
      })
      .catch(function (err) {
        showError(productsError, err.message || 'Не удалось загрузить товары.');
      });
  }

  function renderProducts(list) {
    if (!productsBody) return;
    productsBody.innerHTML = '';
    list.forEach(function (p) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td><input class=\"admin-inline-input\" data-field=\"name\" value=\"' + escapeHtml(p.name || '') + '\"></td>' +
        '<td><input class=\"admin-inline-input\" data-field=\"category\" value=\"' + escapeHtml(p.category || '') + '\"></td>' +
        '<td><input class=\"admin-inline-input\" data-field=\"price\" type=\"number\" step=\"0.01\" min=\"0\" value=\"' + (p.priceCents ? (p.priceCents / 100).toFixed(2) : (p.price || 0).toFixed ? p.price.toFixed(2) : p.price) + '\"></td>' +
        '<td><input class=\"admin-inline-input\" data-field=\"image\" value=\"' + escapeHtml(p.image || '') + '\"></td>' +
        '<td class=\"admin-grid-actions\">' +
          '<button type=\"button\" class=\"btn btn-secondary\" data-action=\"save\">Save</button>' +
          '<button type=\"button\" class=\"btn btn-secondary\" data-action=\"delete\">Delete</button>' +
        '</td>';
      tr.dataset.id = p.id;
      productsBody.appendChild(tr);
    });
  }

  function escapeHtml(s) {
    var div = document.createElement('div');
    div.textContent = s == null ? '' : String(s);
    return div.innerHTML;
  }

  function onTableClick(e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    var tr = btn.closest('tr');
    if (!tr || !tr.dataset.id) return;
    var id = tr.dataset.id;
    var action = btn.getAttribute('data-action');
    if (action === 'save') {
      var name = tr.querySelector('input[data-field=\"name\"]').value.trim();
      var price = parseFloat(tr.querySelector('input[data-field=\"price\"]').value);
      var image = tr.querySelector('input[data-field=\"image\"]').value.trim();
      var category = tr.querySelector('input[data-field=\"category\"]').value.trim();
      if (!name || !price || price <= 0) {
        showError(productsError, 'Укажите корректное имя и цену.');
        return;
      }
      showError(productsError, '');
      fetchJson('/api/admin/products/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: JSON.stringify({ name: name, price: price, image: image || null, category: category || null })
      })
        .then(loadProducts)
        .catch(function (err) {
          showError(productsError, err.message || 'Не удалось сохранить товар.');
        });
    } else if (action === 'delete') {
      if (!confirm('Удалить этот товар?')) return;
      fetchJson('/api/admin/products/' + encodeURIComponent(id), {
        method: 'DELETE'
      })
        .then(loadProducts)
        .catch(function (err) {
          showError(productsError, err.message || 'Не удалось удалить товар.');
        });
    }
  }

  function onNewSave() {
    var name = (document.getElementById('admin-new-name').value || '').trim();
    var price = parseFloat((document.getElementById('admin-new-price').value || '').trim());
    var image = (document.getElementById('admin-new-image').value || '').trim();
    var category = (document.getElementById('admin-new-category').value || '').trim();
    if (!name || !price || price <= 0) {
      showError(productsError, 'Укажите имя и положительную цену.');
      return;
    }
    showError(productsError, '');
    fetchJson('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify({ name: name, price: price, image: image || null, category: category || null })
    })
      .then(function () {
        document.getElementById('admin-new-name').value = '';
        document.getElementById('admin-new-price').value = '';
        document.getElementById('admin-new-image').value = '';
        document.getElementById('admin-new-category').value = '';
        loadProducts();
      })
      .catch(function (err) {
        showError(productsError, err.message || 'Не удалось создать товар.');
      });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', onLoginSubmit);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener('click', onLogout);
  }
  if (productsBody) {
    productsBody.addEventListener('click', onTableClick);
  }
  var newSaveBtn = document.getElementById('admin-new-save');
  if (newSaveBtn) {
    newSaveBtn.addEventListener('click', onNewSave);
  }

  loadMe();
})();

