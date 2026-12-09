document.addEventListener('DOMContentLoaded', () => {
  const filterBtns = document.querySelectorAll('.filter-btn');
  const agentCards = document.querySelectorAll('.agent-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      agentCards.forEach(card => {
        card.style.display = (filter === 'all' || card.dataset.category === filter) ? 'block' : 'none';
      });
    });
  });

  const sizeBtns = document.querySelectorAll('.size-option');
  const agentCheckboxes = document.querySelectorAll('.agent-config-input');
  const totalDisplay = document.getElementById('config-total-price');
  const monthlyDisplay = document.getElementById('config-monthly-price');
  const discountDisplay = document.getElementById('config-discount-badge');
  const roiDisplay = document.getElementById('config-roi-hours');
  const checkoutBtn = document.getElementById('shopify-checkout-trigger');

  let multiplier = 1.0;
  let sizeLabel = 'Solo / KMU (1–15 MA)';

  function recalculatePricing() {
    if (!totalDisplay) return;
    let baseSum = 0;
    let totalHoursSaved = 0;
    let count = 0;
    const selectedNames = [];

    agentCheckboxes.forEach(cb => {
      const row = cb.closest('.config-checkbox-row');
      if (cb.checked) {
        row.classList.add('selected');
        baseSum += parseFloat(cb.dataset.price || 0);
        totalHoursSaved += parseInt(cb.dataset.hours || 0, 10);
        count++;
        selectedNames.push(cb.dataset.name);
      } else {
        row.classList.remove('selected');
      }
    });

    let discountRate = 0;
    if (count === 2) discountRate = 0.10;
    if (count >= 3) discountRate = 0.15;

    const rawSetup = baseSum * multiplier;
    const finalSetup = Math.round(rawSetup * (1 - discountRate));
    const monthlyCare = count > 0 ? Math.round((190 * count) * (multiplier === 1.8 ? 1.4 : 1)) : 0;

    totalDisplay.textContent = finalSetup.toLocaleString('de-DE') + ' €';
    if (monthlyDisplay) monthlyDisplay.textContent = monthlyCare.toLocaleString('de-DE') + ' € / Monat';
    if (roiDisplay) roiDisplay.textContent = '~' + Math.round(totalHoursSaved * (multiplier === 1 ? 1 : 1.35)) + ' Std. / Monat';
    if (discountDisplay) {
      if (discountRate > 0) {
        discountDisplay.style.display = 'inline-block';
        discountDisplay.textContent = `Paket-Rabatt: -${Math.round(discountRate * 100)} % aktiv`;
      } else {
        discountDisplay.style.display = 'none';
      }
    }

    if (checkoutBtn) {
      checkoutBtn.dataset.summary = JSON.stringify({
        companySize: sizeLabel,
        agents: selectedNames,
        setupTotal: finalSetup,
        monthlyCare: monthlyCare
      });
    }
  }

  sizeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      sizeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      multiplier = parseFloat(btn.dataset.multiplier || '1.0');
      sizeLabel = btn.dataset.label || '';
      recalculatePricing();
    });
  });

  agentCheckboxes.forEach(cb => cb.addEventListener('change', recalculatePricing));

  document.querySelectorAll('.quick-select-agent').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const checkbox = document.getElementById(targetId);
      if (checkbox) {
        checkbox.checked = true;
        recalculatePricing();
        document.getElementById('konfigurator')?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', async () => {
      const payload = JSON.parse(checkoutBtn.dataset.summary || '{}');
      if (!payload.agents || payload.agents.length === 0) {
        alert('Bitte wählen Sie mindestens einen KI-Mitarbeiter im Konfigurator aus.');
        return;
      }

      const items = [];
      agentCheckboxes.forEach(cb => {
        if (cb.checked && cb.dataset.variantId && cb.dataset.variantId.trim() !== '') {
          items.push({
            id: parseInt(cb.dataset.variantId.trim(), 10),
            quantity: 1,
            properties: {
              'Unternehmensgröße': payload.companySize,
              'Kalkuliertes Setup': payload.setupTotal + ' €'
            }
          });
        }
      });

      if (items.length > 0 && window.Shopify && window.Shopify.routes) {
        try {
          checkoutBtn.textContent = 'Wird in Shopify Warenkorb gelegt...';
          const res = await fetch(window.Shopify.routes.root + 'cart/add.js', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items })
          });
          if (res.ok) {
            window.location.href = '/checkout';
            return;
          }
        } catch (e) {
          console.warn('Shopify Cart Fallback aktiv:', e);
        }
      }

      const noteField = document.getElementById('ContactForm-body');
      const contactSection = document.getElementById('projekt-anfrage');
      if (noteField && contactSection) {
        noteField.value = `KI-Agentur Anfrage (Festpreis-Konfiguration):\n` +
          `- Unternehmensgröße: ${payload.companySize}\n` +
          `- Gewählte KI-Mitarbeiter: ${payload.agents.join(', ')}\n` +
          `- Geschätzter Festpreis (Setup): ${payload.setupTotal} € netto\n` +
          `- Optionaler Betrieb & Monitoring: ${payload.monthlyCare} € / Monat`;
        contactSection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  recalculatePricing();
});