import { useState } from "react";
import { Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { useProducts } from "../context/ProductContext";
import { useCategories } from "../context/CategoryContext";
import { useConfirmation } from "../context/ConfirmationContext";
import { removeProduct, saveProduct, saveProductGalleryImages, uploadProductGalleryImages } from "../services/products";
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
  sizesEnabled: false,
  colors: [],
};

function parseSizes(value, enabled) {
  if (!enabled) return [];
  const sizes = value.split(",").map((size) => size.trim()).filter(Boolean);
  if (!sizes.length) throw new Error("Add at least one size, or turn size options off.");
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
    sizesEnabled: Boolean(product.sizes?.length),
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
  const [uploadedGalleryImages, setUploadedGalleryImages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const startNew = () => {
    setEditing(null);
    setFormOpen(true);
    setForm({ ...blankForm, category: categories[0] || "" });
    setImageFile(null);
    setGalleryFiles([]);
    setUploadedGalleryImages([]);
    setMessage("");
    setError("");
  };

  const closeForm = () => {
    setEditing(null);
    setFormOpen(false);
    setForm(blankForm);
    setImageFile(null);
    setGalleryFiles([]);
    setUploadedGalleryImages([]);
  };

  const startEdit = (product) => {
    setEditing(product);
    setFormOpen(true);
    setForm(productForm(product, categories));
    setImageFile(null);
    setGalleryFiles([]);
    setUploadedGalleryImages([]);
    setMessage("");
    setError("");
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
        galleryImages: uploadedGalleryImages,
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
          sizes: parseSizes(form.sizes, form.sizesEnabled),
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
      setUploadedGalleryImages([]);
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

  const saveGalleryImages = async () => {
    if (!galleryFiles.length) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (editing) {
        const gallery = await saveProductGalleryImages(editing, galleryFiles);
        setEditing({ ...editing, gallery });
        setMessage("Product photos saved. You can add another photo now.");
      } else {
        const images = await uploadProductGalleryImages(galleryFiles);
        setUploadedGalleryImages((current) => [...current, ...images]);
        setMessage("Photos ready. They will be attached when you publish the product.");
      }
      setGalleryFiles([]);
      const picker = document.getElementById("admin-product-gallery-input");
      if (picker) picker.value = "";
    } catch (saveError) {
      setError(friendlyError(saveError, "Could not save product photos."));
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
            <div className="admin-product-image admin-product-gallery">
              <label htmlFor="admin-product-gallery-input">Gallery images (optional)</label>
              <div className="admin-product-gallery-row">
                <input
                  id="admin-product-gallery-input"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(event) => {
                    const files = Array.from(event.target.files || []);
                    const savedExtras = editing
                      ? (editing.gallery || []).filter((image) => image && image !== editing.image).length
                      : uploadedGalleryImages.length;
                    if (files.length + savedExtras > 4) {
                      setError("Use up to 5 photos total: one main photo and up to four gallery photos.");
                      setGalleryFiles([]);
                      event.target.value = "";
                      return;
                    }
                    setError("");
                    setGalleryFiles(files);
                  }}
                />
                <button type="button" className="outline-btn" disabled={saving || !galleryFiles.length} onClick={saveGalleryImages}>
                  <Upload size={15} /> Save image{galleryFiles.length === 1 ? "" : "s"}
                </button>
              </div>
              {galleryFiles.length > 0 && <small>{galleryFiles.length} new image{galleryFiles.length === 1 ? "" : "s"} selected</small>}
              {(editing?.gallery || []).length > 0 && !galleryFiles.length && <small>{editing.gallery.length} saved gallery images</small>}
              {!editing && uploadedGalleryImages.length > 0 && <small>{uploadedGalleryImages.length} image{uploadedGalleryImages.length === 1 ? "" : "s"} saved for this product</small>}
              {(editing?.gallery || []).length > 0 && !galleryFiles.length && <div className="admin-product-gallery-preview">{editing.gallery.map((image) => <img key={image} src={image} alt="Saved product gallery" />)}</div>}
              <small>Select and save up to four gallery photos here, plus one main photo. After saving, use this same picker for more. Each image can be 5 MB.</small>
            </div>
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
            <fieldset className={`admin-product-size-options${form.sizesEnabled ? " is-enabled" : " is-disabled"}`}>
              <legend>Size options (optional)</legend>
              <button
                type="button"
                className="admin-size-toggle"
                role="switch"
                aria-checked={form.sizesEnabled}
                onClick={() => setForm((current) => ({ ...current, sizesEnabled: !current.sizesEnabled }))}
              >
                <span className="admin-size-toggle-track" aria-hidden="true"><span /></span>
                <span>{form.sizesEnabled ? "Sizes enabled" : "Sizes disabled"}</span>
              </button>
              <label className="admin-size-entry">
                Available sizes
                <input
                  type="text"
                  value={form.sizes}
                  disabled={!form.sizesEnabled || saving}
                  placeholder="e.g. S, M, L or 28, 30, 32"
                  onChange={(event) => setForm((current) => ({ ...current, sizes: event.target.value }))}
                />
              </label>
              <small className="admin-size-help">{form.sizesEnabled ? "Enter any sizes separated by commas." : "Turn on to add sizes. The disabled field will not be used when saving."}</small>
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
