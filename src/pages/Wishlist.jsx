import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useProducts } from "../context/ProductContext";
import { useConfirmation } from "../context/ConfirmationContext";
import AddToCartButton from "../components/AddToCartButton";
import { getDeliveryTimeLabel } from "../utils/orderDate";

export default function Wishlist() {
  const { wishlist, toggleWishlist } = useCart();
  const { products } = useProducts();
  const confirm = useConfirmation();

  const confirmRemove = async (product) => {
    const shouldRemove = await confirm({
      title: "Remove from wishlist?",
      message: `Are you sure you want to remove "${product.name}" from your wishlist?`,
      confirmLabel: "Remove",
    });
    if (shouldRemove) toggleWishlist(product);
  };

  return (
    <main className="section wishlist-page">
      <div className="page-breadcrumb"><Link to="/">Home</Link><span>›</span><b>Wishlist</b></div>
      <h1 className="page-title">Wishlist</h1>
      {!wishlist.length ? (
        <div className="empty">
          <p>Your saved favourites will appear here.</p>
          <Link className="gold-btn wishlist-continue-btn" to="/shop">Continue Shopping</Link>
        </div>
      ) : (
        <div className="product-grid">
          {wishlist.map((product) => {
            const deliveryProduct = products.find((item) => item.id === product.id) || product;
            return (
              <article className="product-card" key={product.id}>
                <Link to={`/product/${product.id}`}><div className="product-image"><img src={product.image} alt={product.name} /></div></Link>
                <div className="product-info">
                  <Link className="product-title" to={`/product/${product.id}`}>{product.name}</Link>
                  <div className="price">Rs. {Number(product.price).toLocaleString()}</div>
                  <small className="product-card-delivery">
                    {getDeliveryTimeLabel(deliveryProduct)}
                  </small>
                  <div className="product-buttons">
                    <AddToCartButton product={product}>Add to Cart</AddToCartButton>
                    <button type="button" className="outline-btn" onClick={() => confirmRemove(product)}><Trash2 size={13} /> Remove</button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
