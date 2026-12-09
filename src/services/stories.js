import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db, requireFirebase } from "../firebase";

const MAX_STORY_SIZE = 5 * 1024 * 1024;
const cloudinaryCloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryUploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim();

export function watchStories(onStories, onError) {
  requireFirebase();
  return onSnapshot(collection(db, "stories"), (snapshot) => {
    const stories = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    onStories(stories);
  }, onError);
}

export async function createStory({ title, imageFile }) {
  requireFirebase();
  if (!title.trim() || title.trim().length > 30) throw new Error("Enter a name up to 30 characters.");
  if (!imageFile || !imageFile.type.startsWith("image/")) throw new Error("Choose an image.");
  if (imageFile.size > MAX_STORY_SIZE) throw new Error("Image must be 5 MB or smaller.");
  if (!cloudinaryCloudName || !cloudinaryUploadPreset) {
    throw new Error("Image upload is unavailable. Please try again later.");
  }

  const formData = new FormData();
  formData.append("file", imageFile);
  formData.append("upload_preset", cloudinaryUploadPreset);
  formData.append("folder", "new-brand-fashion/stories");
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/upload`, {
    method: "POST",
    body: formData,
  });
  const result = await response.json();
  if (!response.ok || !result.secure_url) throw new Error("Could not upload image. Please try again.");

  try {
    await addDoc(collection(db, "stories"), {
      title: title.trim(),
      image: result.secure_url,
      cloudinaryPublicId: result.public_id || "",
      createdAt: serverTimestamp(),
    });
  } catch (saveError) {
    throw new Error(saveError.code === "permission-denied"
      ? "You do not have access to add stories."
      : "Could not save story. Please try again.");
  }
}

export async function deleteStory(story) {
  requireFirebase();
  await deleteDoc(doc(db, "stories", story.id));
  return story.cloudinaryPublicId
    ? "Story deleted. Its image may remain in the media library."
    : "Story removed from the store.";
}
