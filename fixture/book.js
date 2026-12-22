window.checkoutRules = {"inventory":"commit","recovery":"intent","discount":"current"};
window.book = function({id, quantity}) {
    const orders = JSON.parse(localStorage.getItem('orders') || '[]');
    const existing = orders.find(order => order.id === id);
    if (existing) return existing;
    const order = {id, quantity, total: quantity * 18};
    orders.push(order);
    localStorage.setItem('orders', JSON.stringify(orders));
    return order;
};
