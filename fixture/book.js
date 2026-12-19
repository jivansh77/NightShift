window.checkoutRules = {"inventory":"snapshot","recovery":"attempt","discount":"cached"};
window.book = function({id, quantity}) {
    const orders = JSON.parse(localStorage.getItem('orders') || '[]');
    const order = {id, quantity, total: quantity * 18};
    orders.push(order);
    localStorage.setItem('orders', JSON.stringify(orders));
    return order;
};
