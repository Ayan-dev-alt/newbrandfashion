import { useState } from "react";
import { Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { categories } from "../data/products";
import { useProducts } from "../context/ProductContext";
import { useConfirmation } from "../context/ConfirmationContext";
import { importDemoProducts, removeProduct, saveProduct } from "../services/products";
import { formatOrderDate } from "../utils/orderDate";

function getTodayDateInputValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function blankColor() {
  return {
    name: "",
    hex: "#000000",
    image: "",
    cloudinaryPublicId: "",
    imageFile: null,
  };
}

const blankForm = {
  name: "",
  category: categories[0],
  price: "",
  oldPrice: "",
  rating: "5",
  tag: "",
  description: "",
  deliveryDate: "",
  sizes: "",
  colors: [blankColor()],
};

function parseSizes(value) {
  const sizes = value.split(",").map((size) => size.trim()).filter(Boolean);
  if (!sizes.length) throw new Error("Add at least one size, or enter One Size.");
  if (sizes.length > 20) throw new Error("Add no more than 20 sizes.");
  if (sizes.some((size) => size.length > 30)) throw new Error("Each size must be 30 characters or fewer.");
  if (new Set(sizes.map((size) => size.toLowerCase())).size !== sizes.length) {
    throw new Error("Size options must be unique.");
  }
  return sizes;
}

function productForm(product) {
  const colors = (product.colors || []).map((color) => ({
    ...color,
    imageFile: null,
  }));
  return {
    name: product.name,
    category: product.category,
    price: String(product.price),
    oldPrice: String(product.oldPrice || ""),
    rating: String(product.rating || 5),
    tag: product.tag || "",
    description: product.description || "",
    deliveryDate: product.deliveryDate || "",
    sizes: (product.sizes || []).join(", "),
    colors: colors.length ? colors : [blankColor()],
  };
}

export default function AdminProducts() {
  const { products, usingDemoCatalog, loading, error: catalogError } = useProducts();
  const confirm = useConfirmation();
  const minimumDeliveryDate = getTodayDateInputValue();
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const startNew = () => {
    setEditing(null);
    setFormOpen(true);
    setForm(blankForm);
    setImageFile(null);
    setMessage("");
    setError("");
  };

  const closeForm = () => {
    setEditing(null);
    setFormOpen(false);
    setForm(blankForm);
    setImageFile(null);
  };

  const startEdit = (product) => {
    setEditing(product);
    setFormOpen(true);
    setForm(productForm(product));
    setImageFile(null);
    setMessage("");
    setError("");
  };

  const updateColor = (index, updates) => {
    setForm((current) => ({
      ...current,
      colors: current.colors.map((color, colorIndex) => (
        colorIndex === index ? { ...color, ...updates } : color
      )),
    }));
  };

  const addColor = () => {
    setForm((current) => ({
      ...current,
      colors: [...current.colors, blankColor()],
    }));
  };

  const removeColor = async (index) => {
    if (index === 0) return;
    const shouldRemove = await confirm({
      title: "Remove color option?",
      message: "Are you sure you want to remove this color option?",
      confirmLabel: "Remove",
    });
    if (!shouldRemove) return;
    setForm((current) => ({
      ...current,
      colors: current.colors.filter((_, colorIndex) => colorIndex !== index),
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const notice = await saveProduct({
        id: editing?.id,
        existingProduct: editing,
        imageFile,
        product: {
          name: form.name.trim(),
          category: form.category,
          price: Number(form.price),
          oldPrice: Number(form.oldPrice) || 0,
          rating: Number(form.rating),
          tag: form.tag.trim(),
          description: form.description.trim(),
          deliveryDate: form.deliveryDate,
          sizes: parseSizes(form.sizes),
          colors: form.colors.map((color) => ({
            ...color,
            name: color.name.trim(),
            hex: color.hex.toUpperCase(),
          })),
        },
      });
      setEditing(null);
      setFormOpen(false);
      setForm(blankForm);
      setImageFile(null);
      setMessage(notice || "Product saved and published to the store.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    const shouldDelete = await confirm({
      title: "Delete product?",
      message: `Are you sure you want to delete "${product.name}" from the catalog?`,
      confirmLabel: "Delete",
    });
    if (!shouldDelete) return;
    setError("");
    setMessage("");
    try {
      const notice = await removeProduct(product);
      if (editing?.id === product.id) closeForm();
      setMessage(notice || "Product deleted.");
    } catch (deleteError) {
      setError(deleteError.message);
    }
  };

  const handleImport = async () => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await importDemoProducts();
      setMessage("Sample catalog imported. You can edit or remove those products now.");
    } catch (importError) {
      setError(importError.message);
    } finally {
      setSaving(false);
    }
  };

  const managedProducts = usingDemoCatalog ? [] : products;

  return (
    <div className="admin-products">
      {catalogError && <p className="firebase-error" role="alert">Could not load products: {catalogError}</p>}
      {message && <p className="status" role="status">{message}</p>}
      {error && <p className="firebase-error" role="alert">{error}</p>}

      <div className="admin-products-toolbar">
        <p>Products saved here appear in the customer storefront.</p>
        <button className="gold-btn" disabled={saving} onClick={startNew}><Plus size={15} /> Add Product</button>
      </div>

      {formOpen && (
        <form className="admin-product-form" onSubmit={submit}>
          <div className="admin-product-form-heading">
            <h3>{editing ? "Edit Product" : "Add Product"}</h3>
            <button type="button" className="icon-btn" onClick={closeForm} aria-label="Close product form"><X size={17} /></button>
          </div>
          <div className="admin-product-fields">
            <label>
              Product name *
              <input required maxLength="120" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <label>
              Category *
              <select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label>
              Price (Rs.) *
              <input type="number" min="1" max="10000000" step="1" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
            </label>
            <label>
              Old price (optional)
              <input type="number" min="0" max="10000000" step="1" value={form.oldPrice} onChange={(event) => setForm({ ...form, oldPrice: event.target.value })} />
            </label>
            <label>
              Rating (0-5)
              <input type="number" min="0" max="5" step="0.1" value={form.rating} onChange={(event) => setForm({ ...form, rating: event.target.value })} />
            </label>
            <label>
              Badge (optional)
              <input maxLength="30" placeholder="NEW, SALE..." value={form.tag} onChange={(event) => setForm({ ...form, tag: event.target.value })} />
            </label>
            <label className="admin-product-description">
              Description *
              <textarea required maxLength="1000" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </label>
            <label className="admin-product-description">
              Available sizes *
              <input
                required
                maxLength="620"
                placeholder="S, M, L, XL or One Size"
                value={form.sizes}
                onChange={(event) => setForm({ ...form, sizes: event.target.value })}
              />
              <small>Enter each size once, separated by commas.</small>
            </label>
            <label className="admin-product-delivery-date">
              Delivery date *
              <input
                type="date"
                required
                min={minimumDeliveryDate}
                value={form.deliveryDate}
                onChange={(event) => setForm({ ...form, deliveryDate: event.target.value })}
              />
              <small>Customers will see this date on the product and order details.</small>
            </label>
            <div className="admin-product-description admin-product-color-options">
              <div className="admin-product-color-heading">
                <div>
                  <b>Product colors * (additional colors optional)</b>
                  <small>The primary color uses the product image by default; extra colors need their own image.</small>
                </div>
                <button type="button" className="outline-btn" disabled={form.colors.length >= 8} onClick={addColor}>
                  <Plus size={13} /> Add Color
                </button>
              </div>
              {form.colors.map((color, index) => (
                <div className="admin-color-variant" key={`${color.name}-${index}`}>
                  <label>
                    Color name *
                    <input
                      required
                      maxLength="50"
                      value={color.name}
                      placeholder="Black"
                      onChange={(event) => updateColor(index, { name: event.target.value })}
                    />
                  </label>
                  <label>
                    Swatch color *
                    <input
                      required
                      type="color"
                      value={color.hex || "#000000"}
                      onChange={(event) => updateColor(index, { hex: event.target.value })}
                    />
                  </label>
                  <label className="admin-color-variant-image">
                    {index === 0
                      ? `Image for ${color.name || "main color"} (optional)`
                      : `Image for ${color.name || "this color"} *`}
                    <input
                      type="file"
                      accept="image/*"
                      required={index > 0 && !color.image && !color.imageFile}
                      onChange={(event) => updateColor(index, { imageFile: event.target.files?.[0] || null })}
                    />
                    {color.imageFile && <small>{color.imageFile.name}</small>}
                    {color.image && <img src={color.image} alt={`${color.name || "Current"} color`} />}
                    {index === 0 && <small>Uses the main product image unless you choose a separate one.</small>}
                  </label>
                  {index > 0 && (
                    <button type="button" className="icon-btn admin-color-remove" aria-label={`Remove ${color.name || "color"} option`} onClick={() => removeColor(index)}>
                      <Trash2 size={15} /> Remove color
                    </button>
                  )}
                </div>
              ))}
            </div>
            <label className="admin-product-image">
              Product image {editing ? "(choose to replace)" : "*"} — saved to Cloudinary
              <input
                type="file"
                accept="image/*"
                required={!editing}
                onChange={(event) => setImageFile(event.target.files?.[0] || null)}
              />
              {imageFile && <small>{imageFile.name}</small>}
              {editing?.image && !imageFile && <img src={editing.image} alt="Current product" />}
              <small>Image only, maximum 5 MB. Its secure URL is saved with the product.</small>
            </label>
          </div>
          <button className="gold-btn" disabled={saving}>
            <Upload size={15} /> {saving ? "Saving..." : editing ? "Save Changes" : "Publish Product"}
          </button>
        </form>
      )}

      {loading ? <p>Loading catalog…</p> : usingDemoCatalog ? (
        <div className="admin-empty-catalog">
          <p>There are no live products in Firebase yet. The storefront currently shows demo items.</p>
          <button className="outline-btn" disabled={saving || Boolean(catalogError)} onClick={handleImport}>
            {saving ? "Importing..." : "Import demo items to manage"}
          </button>
        </div>
      ) : (
        <div className="admin-product-list">
          {managedProducts.map((product) => (
            <article className="admin-product-row" key={product.id}>
              <img src={product.image} alt="" />
              <div>
                <b>{product.name}</b>
                <small>{product.category} · Delivery by {formatOrderDate(product.deliveryDate)}</small>
              </div>
              <strong>Rs. {Number(product.price).toLocaleString()}</strong>
              <button className="outline-btn" onClick={() => startEdit(product)} aria-label={`Edit ${product.name}`}><Pencil size={14} /> Edit</button>
              <button className="icon-btn" onClick={() => handleDelete(product)} aria-label={`Delete ${product.name}`}><Trash2 size={16} /></button>
            </article>
          ))}
          {!managedProducts.length && <p>No live products yet. Add one above to publish it.</p>}
        </div>
      )}
    </div>
  );
}
