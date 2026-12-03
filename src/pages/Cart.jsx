import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { useCart } from "../context/CartContext";

export default function Cart() {
  const { items, remove, change, total } = useCart();

  return (
    <main className="section cart-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>Cart</b></div>
      <div className="page-heading-row cart-heading">
        <h1 className="page-title">Your Cart</h1>
        <Link className="outline-btn continue-shopping" to="/shop">Continue Shopping →</Link>
      </div>
      {!items.length ? (
        <div className="empty cart-empty">
          <p>Your cart is empty.</p>
          <Link className="gold-btn" to="/shop">Continue shopping</Link>
        </div>
      ) : (
        <div className="cart-content">
          <div className="cart-list">
            <div className="cart-table-head">
              <span>Product</span><span>Price</span><span>Quantity</span><span>Total</span><span />
            </div>
            {items.map((product) => (
              <div className="cart-row" key={product.id}>
                <div className="cart-name">
                  <img src={product.image} alt={product.name} />
                  <div><b>{product.name}</b><small>{product.category}</small></div>
                </div>
                <span className="cart-price">Rs. {product.price.toLocaleString()}</span>
                <div className="qty">
                  <button onClick={() => change(product.id, product.qty - 1)} aria-label="Decrease quantity">−</button>
                  {product.qty}
                  <button onClick={() => change(product.id, product.qty + 1)} aria-label="Increase quantity">+</button>
                </div>
                <b className="cart-line-total">Rs. {(product.price * product.qty).toLocaleString()}</b>
                <button className="icon-btn" onClick={() => remove(product.id)} aria-label={`Remove ${product.name}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <aside className="cart-total">
            <h2>Order Summary</h2>
            <p>Subtotal <b>Rs. {total.toLocaleString()}</b></p>
            <p>Shipping <b>Calculated at checkout</b></p>
            <h3>Total <b>Rs. {total.toLocaleString()}</b></h3>
            <Link className="gold-btn wide" to="/checkout">Proceed to Checkout</Link>
          </aside>
        </div>
      )}
    </main>
  );
}
