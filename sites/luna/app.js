const orders = JSON.parse(localStorage.getItem('orders') || '[]');
function render() {
  if (orders.length) {
    const label = orders.length === 1 ? 'ticket' : 'tickets';
    document.getElementById('status').textContent =
      orders.length + ' ' + label + ' booked · $' + orders.length * 18;
  }
}
document.querySelector('button').onclick = () => {
  orders.push({ id: Date.now() });
  localStorage.setItem('orders', JSON.stringify(orders));
  render();
};
render();
