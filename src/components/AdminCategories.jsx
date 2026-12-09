import { useEffect, useState } from "react";
import { Check, ImagePlus, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useCategories } from "../context/CategoryContext";
import { useConfirmation } from "../context/ConfirmationContext";
import { addCategory, removeCategory, seedDefaultCategories, updateCategory } from "../services/categories";
import { useProducts } from "../context/ProductContext";
import { friendlyError } from "../utils/friendlyError";

export default function AdminCategories() {
  const { categoryItems } = useCategories();
  const { products } = useProducts();
  const confirm = useConfirmation();
  const [name, setName] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [savingId, setSavingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [initializing, setInitializing] = useState(true);
  const homeCount = categoryItems.filter((category) => category.showOnHome).length;

  useEffect(() => {
    seedDefaultCategories()
      .catch((seedError) => setError(friendlyError(seedError, "Could not load categories.")))
      .finally(() => setInitializing(false));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError(""); setMessage("");
    if (categoryItems.some((category) => category.name.trim().toLowerCase() === name.trim().toLowerCase())) {
      setError("Name already exists.");
      return;
    }
    setSaving(true);
    try {
      await addCategory({ name, imageFile });
      setName(""); setImageFile(null);
      formElement.reset();
      setMessage("Category added. Select it below to show it on the home page.");
    } catch (saveError) { setError(friendlyError(saveError, "Could not add category.")); }
    finally { setSaving(false); }
  };

  const toggleHome = async (category) => {
    if (!category.showOnHome && homeCount >= 5) {
      setError("Choose up to five. Remove one first.");
      return;
    }
    setSavingId(category.id); setError(""); setMessage("");
    try {
      await updateCategory(category.id, { showOnHome: !category.showOnHome });
    } catch (updateError) { setError(friendlyError(updateError, "Could not update category.")); }
    finally { setSavingId(""); }
  };

  const remove = async (category) => {
    const productCount = products.filter((product) => product.category === category.name).length;
    const approved = await confirm({
      title: "Delete category?",
      message: `Delete “${category.name}”?${productCount ? ` ${productCount} product${productCount === 1 ? " uses" : "s use"} it and will stay in All Products.` : ""}`,
      confirmLabel: "Delete category",
    });
    if (!approved) return;
    setDeletingId(category.id); setError(""); setMessage("");
    try {
      await removeCategory(category.id);
      setMessage("Category deleted.");
    } catch (deleteError) { setError(friendlyError(deleteError, "Could not delete category.")); }
    finally { setDeletingId(""); }
  };

  return (
    <div className="admin-categories">
      <div className="admin-stories-intro">
        <div className="admin-stories-icon"><ImagePlus size={20} /></div>
        <div><h2>Store categories</h2><p>Add and remove categories, then choose up to five for the home page.</p></div>
      </div>
      {error && <p className="firebase-error" role="alert">{error}</p>}
      {message && <p className="admin-story-message" role="status">{message}</p>}
      <form className="admin-category-form" onSubmit={submit}>
        <label>Category name
          <input value={name} maxLength={60} required placeholder="e.g. New Arrivals" onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="admin-category-image">Category image <input type="file" accept="image/*" required onChange={(event) => setImageFile(event.target.files?.[0] || null)} /></label>
        <button className="gold-btn" type="submit" disabled={initializing || saving || !imageFile}>
          {saving ? <LoaderCircle className="admin-story-spin" size={15} /> : <Plus size={15} />}
          {saving ? "Adding…" : "Add category"}
        </button>
      </form>
      <div className="admin-story-list-head"><h3>Categories</h3><span>{homeCount}/5 shown on home</span></div>
      <div className="admin-category-list">
        {categoryItems.map((category) => {
          const productCount = products.filter((product) => product.category === category.name).length;
          return (
            <article className="admin-category-row" key={category.id}>
              <img src={category.image} alt="" />
              <div className="admin-category-name"><strong>{category.name}</strong><small>{productCount} {productCount === 1 ? "product" : "products"}</small></div>
              <label className="admin-category-home-toggle">
                <input type="checkbox" checked={Boolean(category.showOnHome)} disabled={initializing || Boolean(savingId) || (!category.showOnHome && homeCount >= 5)} onChange={() => toggleHome(category)} />
                <span>{category.showOnHome ? <Check size={13} /> : null}</span>
                <small>Home</small>
              </label>
              <button type="button" className="outline-btn admin-category-delete" disabled={initializing || deletingId === category.id} onClick={() => remove(category)}>
                <Trash2 size={14} />{deletingId === category.id ? "Deleting…" : "Delete"}
              </button>
            </article>
          );
        })}
        {!categoryItems.length && <div className="admin-story-empty">Loading categories…</div>}
      </div>
    </div>
  );
}
