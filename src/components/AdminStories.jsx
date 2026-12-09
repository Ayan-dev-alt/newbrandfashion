import { useEffect, useState } from "react";
import { ImagePlus, LoaderCircle, Trash2, Upload } from "lucide-react";
import { useConfirmation } from "../context/ConfirmationContext";
import { createStory, deleteStory, watchStories } from "../services/stories";
import { friendlyError } from "../utils/friendlyError";

export default function AdminStories() {
  const confirm = useConfirmation();
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => watchStories(
    (items) => { setStories(items); setLoading(false); },
    (loadError) => { setError(friendlyError(loadError, "Could not load stories.")); setLoading(false); },
  ), []);

  useEffect(() => {
    if (!imageFile) { setPreview(""); return undefined; }
    const objectUrl = URL.createObjectURL(imageFile);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true); setError(""); setMessage("");
    try {
      await createStory({ title, imageFile });
      setTitle(""); setImageFile(null);
      setMessage("Story published on the home page.");
    } catch (saveError) { setError(friendlyError(saveError, "Could not publish story.")); }
    finally { setSaving(false); }
  };

  const remove = async (story) => {
    const approved = await confirm({
      title: "Delete this story?",
      message: `“${story.title}” will be removed from the home page. This cannot be undone.`,
      confirmLabel: "Delete story",
    });
    if (!approved) return;
    setDeleting(story.id); setError(""); setMessage("");
    try { setMessage(await deleteStory(story)); }
    catch (deleteError) { setError(friendlyError(deleteError, "Could not delete story.")); }
    finally { setDeleting(""); }
  };

  return (
    <div className="admin-stories">
      <div className="admin-stories-intro">
        <div className="admin-stories-icon"><ImagePlus size={20} /></div>
        <div><h2>Home page stories</h2><p>Add one image per story. Published stories appear below Categories.</p></div>
      </div>
      {error && <p className="firebase-error" role="alert">{error}</p>}
      {message && <p className="admin-story-message" role="status">{message}</p>}
      <form className="admin-story-form" onSubmit={submit}>
        <label>Story name <input value={title} maxLength={30} required placeholder="e.g. New Arrivals" onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="admin-story-upload">
          {preview ? <img src={preview} alt="Selected story preview" /> : <span><Upload size={22} /> Select one story image</span>}
          <input type="file" accept="image/*" required={!imageFile} onChange={(event) => setImageFile(event.target.files?.[0] || null)} />
          <small>{imageFile ? imageFile.name : "JPG, PNG or WebP · up to 5 MB"}</small>
        </label>
        <button className="gold-btn" type="submit" disabled={saving || !imageFile}>
          {saving ? <LoaderCircle className="admin-story-spin" size={16} /> : <Upload size={16} />}
          {saving ? "Publishing…" : "Publish story"}
        </button>
      </form>
      <div className="admin-story-list-head"><h3>Published stories</h3><span>{stories.length} {stories.length === 1 ? "story" : "stories"}</span></div>
      {loading ? <p>Loading stories…</p> : stories.length ? (
        <div className="admin-story-list">
          {stories.map((story) => (
            <article className="admin-story-row" key={story.id}>
              <img src={story.image} alt="" />
              <div><strong>{story.title}</strong><small>One image · visible on home page</small></div>
              <button type="button" className="outline-btn" disabled={deleting === story.id} onClick={() => remove(story)}>
                <Trash2 size={15} /> {deleting === story.id ? "Deleting…" : "Delete"}
              </button>
            </article>
          ))}
        </div>
      ) : <div className="admin-story-empty">No stories yet. Upload one image to publish your first story.</div>}
    </div>
  );
}
