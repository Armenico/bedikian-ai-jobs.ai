document.addEventListener('DOMContentLoaded', () => {
  // 1. Category Filter
  const filterBtns = document.querySelectorAll('.filter-btn');
  const agentCards = document.querySelectorAll('.agent-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      agentCards.forEach(card => {
        card.style.display = (filter === 'all' || card.dataset.category === filter) ? 'flex' : 'none';
      });
    });
  });

  // 2. Live Price Display Update when customer switches Package Tier on a KI-Mitarbeiter card
  document.querySelectorAll('.card-tier-select').forEach(select => {
    select.addEventListener('change', () => {
      const card = select.closest('.agent-card');
      const priceEl = card?.querySelector('.dynamic-card-price');
      const selectedOpt = select.options[select.selectedIndex];
      if (priceEl && selectedOpt) {
        priceEl.textContent = selectedOpt.dataset.price + ' €';
      }
    });
  });

  // 3. Direct Add to Shopify Cart (resolves exact Variant Index 0/1/2 from Shopify Product Handle)
  const toast = document.getElementById('cart-toast');
  const toastText = document.getElementById('cart-toast-text');
  const headerCartCount = document.getElementById('header-cart-count');

  function showToast(message) {
    if (!toast || !toastText) return;
    toastText.textContent = message;
    toast.classList.add('show');
    setTimeout(() => { toast.classList.remove('show'); }, 5500);
  }

  document.querySelectorAll('.add-role-to-cart').forEach(btn => {
    btn.addEventListener('click', async () => {
      const card = btn.closest('.agent-card');
      const tierSelect = card?.querySelector('.card-tier-select');
      const tierIndex = tierSelect ? parseInt(tierSelect.value, 10) : 0;
      const tierLabel = tierSelect ? tierSelect.options[tierSelect.selectedIndex].dataset.tierName : 'Starter (Grundgerüst)';
      const tierPrice = tierSelect ? tierSelect.options[tierSelect.selectedIndex].dataset.price : '';

      const roleName = btn.dataset.roleName || 'KI-Mitarbeiter';
      const productHandle = btn.dataset.productHandle || '';
      let variantId = (btn.dataset.variantId || '').trim();
      const originalText = btn.textContent;

      btn.disabled = true;
      btn.textContent = 'Wird hinzugefügt...';

      try {
        if (!variantId && productHandle && window.Shopify && window.Shopify.routes) {
          const prodRes = await fetch(`${window.Shopify.routes.root}products/${productHandle}.js`);
          if (prodRes.ok) {
            const prodData = await prodRes.json();
            if (prodData && prodData.variants && prodData.variants.length > 0) {
              const chosenVariant = prodData.variants[tierIndex] || prodData.variants[0];
              variantId = String(chosenVariant.id);
            }
          }
        }

        if (variantId && window.Shopify && window.Shopify.routes) {
          const addRes = await fetch(`${window.Shopify.routes.root}cart/add.js`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              items: [{
                id: parseInt(variantId, 10),
                quantity: 1,
                properties: {
                  'KI-Mitarbeiter': roleName,
                  'Gewählter Umfang': tierLabel,
                  'Onboarding & Review': 'Inklusive'
                }
              }]
            })
          });

          if (addRes.ok) {
            const cartRes = await fetch(`${window.Shopify.routes.root}cart.js`);
            if (cartRes.ok && headerCartCount) {
              const cartData = await cartRes.json();
              headerCartCount.textContent = `Warenkorb (${cartData.item_count})`;
            }
            btn.textContent = '✓ Im Warenkorb';
            showToast(`${roleName} (${tierLabel}) liegt im Warenkorb.`);
            setTimeout(() => {
              btn.disabled = false;
              btn.textContent = originalText;
            }, 1800);
            return;
          }
        }

        // Fallback only if CSV products are not yet imported in Shopify Admin
        btn.disabled = false;
        btn.textContent = originalText;
        alert(`Hinweis für Shop-Admin: Bitte importiere die Datei "shopify-produkte-ki-mitarbeiter-v2.csv" unter Shopify -> Produkte -> Importieren, damit "${roleName}" (${tierPrice} €) direkt im Warenkorb ausgecheckt werden kann.`);
      } catch (err) {
        console.error('Warenkorb-Fehler:', err);
        btn.disabled = false;
        btn.textContent = originalText;
      }
    });
  });
});