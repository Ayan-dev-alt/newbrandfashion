import { useState } from "react";
import {
  Eye,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Tags,
} from "lucide-react";
import { products, categories } from "../data/products";
import BrandLogo from "../components/BrandLogo";

const nav = [
  ["Dashboard", LayoutDashboard],
  ["Products", Package],
  ["Categories", Tags],
  ["Orders", ShoppingBag],
  ["Settings", Settings],
];

export default function Admin() {
  const [active, setActive] = useState("Dashboard");

  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <div className="brand admin-brand">
          <BrandLogo className="admin-brand-logo" />
          <small>ADMIN PANEL</small>
        </div>
        {nav.map(([name, Icon]) => (
          <button
            className={active === name ? "selected" : ""}
            onClick={() => setActive(name)}
            key={name}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
        <button className="logout">
          <LogOut size={17} />
          Logout
        </button>
      </aside>
      <main className="admin-main">
        <div className="admin-top">
          Welcome, Admin <span>●</span>
        </div>
        <h1>{active}</h1>
        {active === "Dashboard" ? (
          <>
            <div className="stats">
              <div><small>Total Orders</small><strong>128</strong></div>
              <div><small>Total Earnings</small><strong>Rs. 67,480</strong></div>
              <div><small>Customers</small><strong>1,248</strong></div>
            </div>
            <div className="admin-panel">
              <h3>Recent Orders</h3>
              <table>
                <thead>
                  <tr><th>Order ID</th><th>Customer</th><th>Total</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {["Ali Raza", "Ayesha Khan", "Usman Ali"].map((customer, index) => (
                    <tr key={customer}>
                      <td>#100{index + 1}</td>
                      <td>{customer}</td>
                      <td>Rs. 2,999</td>
                      <td><span className="pill">{index ? "Delivered" : "Pending"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : active === "Products" ? (
          <div className="admin-panel">
            <button className="gold-btn"><Plus size={15} /> Add Product</button>
            <table>
              <thead>
                <tr><th>Product</th><th>Category</th><th>Price</th><th>Action</th></tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.category}</td>
                    <td>Rs. {product.price}</td>
                    <td><button className="outline-btn"><Eye size={14} /> View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : active === "Categories" ? (
          <div className="admin-panel">
            {categories.map((category) => (
              <p className="category-admin" key={category}>
                {category}<span>Active</span>
              </p>
            ))}
          </div>
        ) : active === "Orders" ? (
          <div className="admin-panel">
            <p>Order management will display live Firestore orders after Firebase configuration.</p>
          </div>
        ) : (
          <div className="admin-panel">
            <h3>Store Settings</h3>
            <p>Store name: New Brand Fashion</p>
            <p>Admin email: newbrandfashion38@gmail.com</p>
            <p>Configure contact details and WhatsApp number in .env.</p>
          </div>
        )}
      </main>
    </div>
  );
}
