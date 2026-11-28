(function () {
  let loading = false;

  function loadClient() {
    if (loading || window.__wlappLoaded) return;
    const source = document.querySelector('[data-wlapp-client]')?.dataset.wlappClient;
    if (!source) return;

    loading = true;
    const script = document.createElement('script');
    script.src = source;
    script.async = true;
    script.addEventListener('error', () => {
      loading = false;
      script.remove();
    }, { once: true });
    document.head.appendChild(script);
  }

  function scheduleClient() {
    if (document.querySelector('[data-wishlist-product-button], [data-wishlist-embed], [data-wishlist-page], .wlapp-count-entry')) {
      loadClient();
      return;
    }

    // The embed can add header links and card controls after the theme renders.
    if (window.requestIdleCallback) window.requestIdleCallback(loadClient, { timeout: 1200 });
    else window.setTimeout(loadClient, 0);
  }

  document.addEventListener('shopify:section:load', loadClient);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleClient, { once: true });
  } else {
    scheduleClient();
  }
})();
