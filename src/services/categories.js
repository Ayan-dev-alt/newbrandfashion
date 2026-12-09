import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { categories as defaultNames } from "../data/products";
import { db, requireFirebase } from "../firebase";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const cloudinaryCloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryUploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim();
const imageByCategory = {
  "Men's Fashion": "/categoriesimg/category-4.jpeg",
  "Women's Fashion": "/categoriesimg/category-3.jpeg",
  Cosmetics: "/categoriesimg/category-5.jpeg",
  Skincare: "/categoriesimg/category-2.jpeg",
  Fragrances: "/categoriesimg/category-2.jpeg",
  Accessories: "/categoriesimg/category-1.jpeg",
  Footwear: "/categoriesimg/category-4.jpeg",
  Bags: "/categoriesimg/category-1.jpeg",
  "Baby Fashion": "/categoriesimg/category-1.jpeg",
};
const homeDefaults = new Set(["Men's Fashion", "Women's Fashion", "Cosmetics", "Fragrances", "Baby Fashion"]);

function categoryId(name) {
  return `category-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

export function watchCategories(onCategories, onError) {
  requireFirebase();
  const setupRef = doc(db, "storeSettings", "categories");
  let snapshotVersion = 0;
  return onSnapshot(collection(db, "categories"), (snapshot) => {
    const version = ++snapshotVersion;
    if (snapshot.empty) {
      getDoc(setupRef).then((setup) => {
        if (version !== snapshotVersion) return;
        onCategories(setup.exists() ? [] : defaultNames.map((name, position) => ({
          id: categoryId(name),
          name,
          image: imageByCategory[name] || imageByCategory.Accessories,
          cloudinaryPublicId: "",
          showOnHome: homeDefaults.has(name),
          position,
        })));
      }).catch(onError);
      return;
    }
    onCategories(snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)));
  }, onError);
}

export async function seedDefaultCategories() {
  requireFirebase();
  const setupRef = doc(db, "storeSettings", "categories");
  const setup = await getDoc(setupRef);
  if (setup.exists()) return;
  const existing = await getDocs(collection(db, "categories"));
  const batch = writeBatch(db);
  if (existing.empty) {
    defaultNames.forEach((name, position) => {
      batch.set(doc(db, "categories", categoryId(name)), {
        name,
        image: imageByCategory[name] || imageByCategory.Accessories,
        cloudinaryPublicId: "",
        showOnHome: homeDefaults.has(name),
        position,
        createdAt: serverTimestamp(),
      });
    });
  }
  batch.set(setupRef, { initialized: true, createdAt: serverTimestamp() });
  await batch.commit();
}

export async function addCategory({ name, imageFile }) {
  requireFirebase();
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > 60) throw new Error("Enter a name up to 60 characters.");
  if (!imageFile || !imageFile.type.startsWith("image/")) throw new Error("Choose an image.");
  if (imageFile.size > MAX_IMAGE_SIZE) throw new Error("Image must be 5 MB or smaller.");
  if (!cloudinaryCloudName || !cloudinaryUploadPreset) {
    throw new Error("Image upload is unavailable. Please try again later.");
  }
  const formData = new FormData();
  formData.append("file", imageFile);
  formData.append("upload_preset", cloudinaryUploadPreset);
  formData.append("folder", "new-brand-fashion/categories");
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/upload`, {
    method: "POST",
    body: formData,
  });
  const uploaded = await response.json();
  if (!response.ok || !uploaded.secure_url) throw new Error("Could not upload image. Please try again.");
  try {
    await addDoc(collection(db, "categories"), {
      name: cleanName,
      image: uploaded.secure_url,
      cloudinaryPublicId: uploaded.public_id || "",
      showOnHome: false,
      position: Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (saveError) {
    throw new Error(saveError.code === "permission-denied"
      ? "You do not have access to add categories."
      : "Could not add category. Please try again.");
  }
}

export function updateCategory(id, updates) {
  requireFirebase();
  return updateDoc(doc(db, "categories", id), updates);
}

export function removeCategory(id) {
  requireFirebase();
  return deleteDoc(doc(db, "categories", id));
}
