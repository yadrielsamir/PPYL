/* PPYL theme scripts */
(function () {
  'use strict';

  var PPYL = window.PPYL || {};

  /* ---------- Helpers ---------- */
  function formatMoney(cents, format) {
    if (typeof cents === 'string') cents = cents.replace('.', '');
    format = format || PPYL.moneyFormat || '${{amount}}';
    var placeholder = /\{\{\s*(\w+)\s*\}\}/;

    function withDelimiters(number, precision, thousands, decimal) {
      if (isNaN(number) || number == null) return '0';
      var fixed = (number / 100).toFixed(precision);
      var parts = fixed.split('.');
      var dollars = parts[0].replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1' + thousands);
      return dollars + (parts[1] ? decimal + parts[1] : '');
    }

    var match = format.match(placeholder);
    var value = '';
    switch (match ? match[1] : 'amount') {
      case 'amount_no_decimals': value = withDelimiters(cents, 0, ',', '.'); break;
      case 'amount_with_comma_separator': value = withDelimiters(cents, 2, '.', ','); break;
      case 'amount_no_decimals_with_comma_separator': value = withDelimiters(cents, 0, '.', ','); break;
      case 'amount_with_apostrophe_separator': value = withDelimiters(cents, 2, "'", '.'); break;
      default: value = withDelimiters(cents, 2, ',', '.');
    }
    return format.replace(placeholder, value);
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  /* ---------- Mobile menu ---------- */
  function initMenu() {
    var toggle = document.querySelector('[data-menu-toggle]');
    if (!toggle) return;
    var header = document.querySelector('.section-header') || document.querySelector('.header');

    toggle.addEventListener('click', function () {
      var open = !document.body.classList.contains('menu-open');
      if (header) {
        document.documentElement.style.setProperty('--header-bottom', header.getBoundingClientRect().bottom + 'px');
      }
      document.body.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('menu-open')) toggle.click();
    });
  }

  /* ---------- Cart count + toast ---------- */
  function updateCartCount(count) {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = count;
      el.hidden = count === 0;
      el.classList.remove('is-bumped');
      void el.offsetWidth;
      el.classList.add('is-bumped');
    });
  }

  var toastTimer;
  function showToast(message) {
    var toast = document.getElementById('CartToast');
    if (!toast) return;
    toast.querySelector('.toast__msg').textContent = message;
    toast.hidden = false;
    requestAnimationFrame(function () { toast.classList.add('is-visible'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('is-visible');
      setTimeout(function () { toast.hidden = true; }, 250);
    }, 4000);
  }

  /* ---------- Quantity steppers ---------- */
  function initQuantity(root) {
    root.querySelectorAll('[data-quantity]').forEach(function (wrap) {
      var input = wrap.querySelector('input');
      wrap.querySelectorAll('[data-qty-change]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var step = parseInt(btn.getAttribute('data-qty-change'), 10);
          var min = parseInt(input.min || '0', 10);
          var next = Math.max(min, (parseInt(input.value, 10) || 0) + step);
          if (next === parseInt(input.value, 10)) return;
          input.value = next;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
    });
  }

  /* ---------- Product page ---------- */
  function initProduct(section) {
    var variantsEl = section.querySelector('[data-variants]');
    var variants = variantsEl ? JSON.parse(variantsEl.textContent) : null;
    var picker = section.querySelector('[data-variant-picker]');
    var form = section.querySelector('form.product-form');
    var idInput = section.querySelector('[data-variant-id]');
    var addBtn = section.querySelector('[data-add-button]');
    var addLabel = section.querySelector('[data-add-label]');
    var priceWrap = section.querySelector('.product__price [data-price]');
    var gallery = section.querySelector('[data-gallery]');
    var thumbs = section.querySelectorAll('[data-thumb]');
    var errorEl = section.querySelector('[data-form-error]');

    function goToMedia(mediaId, smooth) {
      if (!gallery || !mediaId) return;
      var item = gallery.querySelector('[data-media-id="' + mediaId + '"]');
      if (!item) return;
      gallery.scrollTo({ left: item.offsetLeft - gallery.offsetLeft, behavior: smooth ? 'smooth' : 'auto' });
      setActiveThumb(mediaId);
    }

    function setActiveThumb(mediaId) {
      thumbs.forEach(function (t) {
        t.classList.toggle('is-active', t.getAttribute('data-thumb') === String(mediaId));
      });
    }

    thumbs.forEach(function (t) {
      t.addEventListener('click', function () { goToMedia(t.getAttribute('data-thumb'), true); });
    });

    if (gallery && thumbs.length) {
      gallery.addEventListener('scroll', debounce(function () {
        var index = Math.round(gallery.scrollLeft / gallery.clientWidth);
        var item = gallery.children[index];
        if (item) setActiveThumb(item.getAttribute('data-media-id'));
      }, 80));
    }

    function selectedOptions() {
      var values = [];
      picker.querySelectorAll('fieldset').forEach(function (fs, i) {
        var checked = fs.querySelector('input:checked');
        values[i] = checked ? checked.value : null;
      });
      return values;
    }

    function findVariant(options) {
      return variants.find(function (v) {
        return v.options.every(function (val, i) { return val === options[i]; });
      });
    }

    function markAvailability(options) {
      picker.querySelectorAll('fieldset').forEach(function (fs, i) {
        fs.querySelectorAll('input').forEach(function (input) {
          var test = options.slice();
          test[i] = input.value;
          var match = variants.find(function (v) {
            return v.available && v.options.every(function (val, j) { return val === test[j]; });
          });
          input.classList.toggle('is-unavailable', !match);
        });
      });
    }

    function renderPrice(variant) {
      if (!priceWrap) return;
      var onSale = variant.compare_at_price && variant.compare_at_price > variant.price;
      priceWrap.classList.toggle('price--sale', !!onSale);
      var html = '<span class="price__current">' + formatMoney(variant.price) + '</span>';
      if (onSale) html += '<s class="price__compare">' + formatMoney(variant.compare_at_price) + '</s>';
      priceWrap.innerHTML = html;
    }

    function setButton(state) {
      if (!addBtn) return;
      addBtn.disabled = state !== 'available';
      addLabel.textContent = state === 'available' ? PPYL.strings.addToCart
        : state === 'soldout' ? PPYL.strings.soldOut : PPYL.strings.unavailable;
    }

    function onOptionChange() {
      var options = selectedOptions();
      options.forEach(function (val, i) {
        var label = picker.querySelector('[data-selected-label="' + i + '"]');
        if (label) label.textContent = val;
      });
      markAvailability(options);

      var variant = findVariant(options);
      if (!variant) { setButton('unavailable'); return; }

      if (idInput) idInput.value = variant.id;
      renderPrice(variant);
      setButton(variant.available ? 'available' : 'soldout');
      if (variant.featured_media) goToMedia(variant.featured_media.id, true);

      var url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url.toString());
    }

    var activeItem = gallery && gallery.querySelector('.gallery__item.is-active');
    if (activeItem && activeItem !== gallery.firstElementChild) goToMedia(activeItem.getAttribute('data-media-id'), false);

    if (picker && variants) {
      picker.addEventListener('change', onOptionChange);
      markAvailability(selectedOptions());
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        if (!window.fetch) return;
        e.preventDefault();
        var buy = form.closest('.buy');
        if (buy) buy.classList.add('is-loading');
        if (errorEl) errorEl.hidden = true;

        fetch(PPYL.routes.cart_add_url + '.js', {
          method: 'POST',
          headers: { 'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json' },
          body: new FormData(form)
        })
          .then(function (res) {
            return res.json().then(function (data) {
              if (!res.ok) throw new Error(data.description || data.message || PPYL.strings.error);
              return data;
            });
          })
          .then(function () { return fetch(PPYL.routes.cart_js_url).then(function (r) { return r.json(); }); })
          .then(function (cart) {
            updateCartCount(cart.item_count);
            showToast(PPYL.strings.added);
          })
          .catch(function (err) {
            if (errorEl) { errorEl.textContent = err.message; errorEl.hidden = false; }
          })
          .finally(function () { if (buy) buy.classList.remove('is-loading'); });
      });
    }
  }

  /* ---------- Related products ---------- */
  function initRecommendations() {
    document.querySelectorAll('[data-recommendations]').forEach(function (el) {
      var url = el.getAttribute('data-url');
      if (!url || el.querySelector('.grid')) return;
      fetch(url)
        .then(function (r) { return r.text(); })
        .then(function (text) {
          var html = new DOMParser().parseFromString(text, 'text/html');
          var fresh = html.querySelector('[data-recommendations]');
          if (fresh && fresh.innerHTML.trim().length) el.innerHTML = fresh.innerHTML;
        })
        .catch(function () {});
    });
  }

  /* ---------- Cart page ---------- */
  function initCart() {
    var form = document.querySelector('[data-cart-form]');
    if (!form) return;
    var submit = debounce(function () {
      form.classList.add('is-updating');
      form.submit();
    }, 500);
    form.querySelectorAll('[data-cart-qty]').forEach(function (input) {
      input.addEventListener('change', submit);
    });
  }

  /* ---------- Collection filters ---------- */
  function initFilters() {
    var form = document.querySelector('[data-collection-filters]');
    if (!form) return;
    form.addEventListener('change', function () {
      var params = new URLSearchParams(new FormData(form));
      window.location.search = params.toString();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMenu();
    initQuantity(document);
    document.querySelectorAll('[data-product]').forEach(initProduct);
    initRecommendations();
    initCart();
    initFilters();
  });
})();
