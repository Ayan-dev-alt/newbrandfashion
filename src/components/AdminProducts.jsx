import { useState } from "react";
import { Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { useProducts } from "../context/ProductContext";
import { useCategories } from "../context/CategoryContext";
import { useConfirmation } from "../context/ConfirmationContext";
import { removeProduct, saveProduct } from "../services/products";
import { getDeliveryTimeLabel, getProductDeliveryDays } from "../utils/orderDate";
import { friendlyError } from "../utils/friendlyError";

const blankForm = {
  name: "",
  sku: "",
  category: "",
  price: "",
  oldPrice: "",
  rating: "5",
  tag: "",
  description: "",
  deliveryDays: "7",
  sizes: "",
  colors: [],
};
const PRODUCT_SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL", "XXXL", "One Size", "Custom Size"];

function parseSizes(value) {
  const sizes = value.split(",").map((size) => size.trim()).filter(Boolean);
  if (!sizes.length) throw new Error("Add a size.");
  if (sizes.length > 20) throw new Error("Use up to 20 sizes.");
  if (sizes.some((size) => size.length > 30)) throw new Error("Keep sizes under 30 characters.");
  if (new Set(sizes.map((size) => size.toLowerCase())).size !== sizes.length) {
    throw new Error("Use different size names.");
  }
  return sizes;
}

function productForm(product, categories) {
  const colors = (product.colors || []).map((color) => ({
    ...color,
    imageFile: null,
  }));
  return {
    name: product.name,
    sku: product.sku || "",
    category: categories.includes(product.category) ? product.category : "",
    price: String(product.price),
    oldPrice: String(product.oldPrice || ""),
    rating: String(product.rating || 5),
    tag: product.tag || "",
    description: product.description || "",
    deliveryDays: String(getProductDeliveryDays(product) ?? ""),
    sizes: (product.sizes || []).join(", "),
    colors,
  };
}

export default function AdminProducts() {
  const { products, loading, error: catalogError } = useProducts();
  const { categories } = useCategories();
  const confirm = useConfirmation();
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(blankForm);
  const [imageFile, setImageFile] = useState(null);
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selectedSizes = form.sizes.split(",").map((size) => size.trim()).filter(Boolean);
  const sizeOptions = [...PRODUCT_SIZE_OPTIONS, ...selectedSizes.filter((size) => !PRODUCT_SIZE_OPTIONS.includes(size))];

  const startNew = () => {
    setEditing(null);
    setFormOpen(true);
    setForm({ ...blankForm, category: categories[0] || "" });
    setImageFile(null);
    setGalleryFiles([]);
    setMessage("");
    setError("");
  };

  const closeForm = () => {
    setEditing(null);
    setFormOpen(false);
    setForm(blankForm);
    setImageFile(null);
    setGalleryFiles([]);
  };

  const startEdit = (product) => {
    setEditing(product);
    setFormOpen(true);
    setForm(productForm(product, categories));
    setImageFile(null);
    setGalleryFiles([]);
    setMessage("");
    setError("");
  };

  const toggleSize = (size, checked) => {
    const currentSizes = form.sizes.split(",").map((value) => value.trim()).filter(Boolean);
    const nextSizes = checked
      ? [...currentSizes, size]
      : currentSizes.filter((value) => value !== size);
    setForm({ ...form, sizes: nextSizes.join(", ") });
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
        galleryFiles,
        product: {
          name: form.name.trim(),
          sku: form.sku.trim(),
          category: form.category,
          price: Number(form.price),
          oldPrice: Number(form.oldPrice) || 0,
          rating: Number(form.rating),
          tag: form.tag.trim(),
          description: form.description.trim(),
          deliveryDays: Number(form.deliveryDays),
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
      setGalleryFiles([]);
      setMessage(notice || "Product saved and published to the store.");
    } catch (saveError) {
      if (saveError.code === "product-image-upload-failed") {
        setError(saveError.message);
      } else if (saveError.code === "product-rules-denied") {
        setError(saveError.message);
      } else if (saveError.code === "product-firestore-save-failed") {
        setError(saveError.message);
      } else {
        setError(friendlyError(saveError, "Could not save product."));
      }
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
      setError(friendlyError(deleteError, "Could not delete product."));
    }
  };

  const managedProducts = products;

  return (
    <div className="admin-products">
      {catalogError && <p className="firebase-error" role="alert">{catalogError}</p>}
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
            <label className="admin-product-image">
              Product image {editing ? "(choose to replace)" : "*"}
              <input
                type="file"
                accept="image/*"
                required={!editing}
                onChange={(event) => setImageFile(event.target.files?.[0] || null)}
              />
              {imageFile && <small>{imageFile.name}</small>}
              {editing?.image && !imageFile && <img src={editing.image} alt="Current product" />}
              <small>Choose the main product photo.</small>
            </label>
            <label className="admin-product-image admin-product-gallery">
              Gallery images (optional)
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => {
                  const files = Array.from(event.target.files || []);
                  const savedExtras = (editing?.gallery || []).filter((image) => image && image !== editing?.image).length;
                  if (files.length + savedExtras > 3) {
                    setError("Use up to 4 photos total, including the main photo.");
                    setGalleryFiles([]);
                    event.target.value = "";
                    return;
                  }
                  setError("");
                  setGalleryFiles(files);
                }}
              />
              {galleryFiles.length > 0 && <small>{galleryFiles.length} new image{galleryFiles.length === 1 ? "" : "s"} selected</small>}
              {(editing?.gallery || []).length > 0 && !galleryFiles.length && <small>{editing.gallery.length} saved gallery images</small>}
              {(editing?.gallery || []).length > 0 && !galleryFiles.length && <div className="admin-product-gallery-preview">{editing.gallery.map((image) => <img key={image} src={image} alt="Saved product gallery" />)}</div>}
              <small>Up to 4 photos total; each image can be 5 MB.</small>
            </label>
            <label>
              Product name *
              <input required maxLength="120" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <label>
              SKU *
              <input required maxLength="60" placeholder="e.g. HC-001" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
            </label>
            <label>
              Category *
              <select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>
                <option value="" disabled>Select category</option>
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
            <label className="admin-product-description">
              Description *
              <textarea required maxLength="1000" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </label>
            <fieldset className="admin-product-size-options">
              <legend>Available sizes *</legend>
              {sizeOptions.map((size) => (
                <label key={size}>
                  <input type="checkbox" checked={selectedSizes.includes(size)} onChange={(event) => toggleSize(size, event.target.checked)} />
                  <span>{size === "Custom Size" ? "Custom Size (message seller)" : size}</span>
                </label>
              ))}
              <small>Select all sizes offered for this product.</small>
            </fieldset>
          </div>
          <button className="gold-btn" disabled={saving}>
            <Upload size={15} /> {saving ? "Saving..." : editing ? "Save Changes" : "Publish Product"}
          </button>
        </form>
      )}

      {loading ? <p>Loading catalog…</p> : (
        <div className="admin-product-list">
          {managedProducts.map((product) => (
            <article className="admin-product-row" key={product.id}>
              <img src={product.image} alt="" />
              <div>
                <b>{product.name}</b>
                <small>{categories.includes(product.category) ? product.category : "Uncategorized"} · {getDeliveryTimeLabel(product)}</small>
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
