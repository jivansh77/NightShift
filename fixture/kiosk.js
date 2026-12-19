(function () {
  if (typeof window === 'undefined') return;

  const params = new URLSearchParams(window.location.search);
  const family = params.get('family');
  if (!family) return;

  const buyButton = document.getElementById('buy');
  const againButton = document.getElementById('again');
  const quantitySelect = document.getElementById('quantity');
  const confirmation = document.getElementById('confirmation');
  const promoButton = document.getElementById('promo');

  againButton.hidden = true;
  let initial = null;
  if (family === 'race') {
    document.querySelector('h1').textContent =
      'Luna / Buyer ' + params.get('intent') + ' · Seats left at opening: ' + params.get('seats');
  }
  if (family === 'price') {
    if (promoButton) promoButton.style.display = 'block';
    promoButton.onclick = () => {
      initial = Number(quantitySelect.value);
      promoButton.textContent = 'GROUP applied · $6 off 3+ tickets';
    };
  }

  buyButton.onclick = async (e) => {
    e.preventDefault();
    confirmation.style.display = 'block';
    confirmation.textContent = 'Processing...';
    confirmation.dataset.state = 'pending';
    buyButton.disabled = true;

    try {
      const response = await fetch('/reserve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: params.get('intent'),
          quantity: Number(quantitySelect.value),
          initial,
        }),
      });
      const data = await response.json();

      if (data.state === 'confirmed') {
        confirmation.textContent = 'Confirmed · $' + data.order.total;
        confirmation.dataset.state = 'confirmed';
      } else {
        confirmation.textContent = 'Sold out';
        confirmation.dataset.state = 'sold-out';
      }
    } catch {
      confirmation.textContent = 'Connection lost · Retry';
      confirmation.dataset.state = 'disconnected';
      buyButton.textContent = 'Retry';
    } finally {
      buyButton.disabled = false;
    }
  };
})();
