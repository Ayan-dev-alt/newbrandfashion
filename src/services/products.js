import {
  collection,
  deleteField,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, requireFirebase } from "../firebase";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const cloudinaryCloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryUploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim();

function validateImage(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) throw new Error("Choose an image.");
  if (file.size > MAX_IMAGE_SIZE) throw new Error("Image must be 5 MB or smaller.");
}

function validateProductOptions(sizes, colors, hasMainImage) {
  if (!Array.isArray(sizes) || sizes.length === 0 || sizes.length > 20) {
    throw new Error("Add 1 to 20 sizes.");
  }
  if (!Array.isArray(colors) || colors.length === 0 || colors.length > 8) {
    throw new Error("Add 1 to 8 colors.");
  }
  if (!hasMainImage) throw new Error("Upload a product image.");

  const sizeNames = sizes.map((size) => String(size).trim().toLowerCase());
  if (sizeNames.some((size) => !size || size.length > 30)) {
    throw new Error("Each size must be 30 characters or less.");
  }
  if (new Set(sizeNames).size !== sizeNames.length) {
    throw new Error("Size names must be unique.");
  }

  const colorNames = colors.map((color) => String(color.name || "").trim().toLowerCase());
  if (new Set(colorNames).size !== colorNames.length) {
    throw new Error("Color names must be unique.");
  }
  colors.forEach((color, index) => {
    if (!color.name || color.name.trim().length > 50 || !/^#[\da-f]{6}$/i.test(color.hex || "")) {
      throw new Error("Enter a color name and valid color code.");
    }
    if (index > 0 && !color.imageFile && !color.image) {
      throw new Error(`Upload an image for ${color.name}.`);
    }
    if (color.image && (typeof color.image !== "string" || !color.image.startsWith("https://") || color.image.length > 2048)) {
      throw new Error(`Choose a valid image for ${color.name}.`);
    }
    if (color.cloudinaryPublicId && color.cloudinaryPublicId.length > 300) {
      throw new Error(`Image details for ${color.name} are too long.`);
    }
    validateImage(color.imageFile);
  });
}

async function uploadProductImage(file) {
  if (!cloudinaryCloudName || !cloudinaryUploadPreset) {
    throw new Error("Image upload is unavailable. Please try again later.");
  }
  validateImage(file);
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", cloudinaryUploadPreset);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/upload`, {
    method: "POST",
    body: formData,
  });
  const result = await response.json();
  if (!response.ok || !result.secure_url || !result.public_id) {
    throw new Error("Could not upload image. Please try again.");
  }
  return { image: result.secure_url, cloudinaryPublicId: result.public_id };
}

export async function saveProduct({ id, product, imageFile, existingProduct }) {
  requireFirebase();
  validateImage(imageFile);
  if (!Number.isInteger(product.deliveryDays) || product.deliveryDays < 1 || product.deliveryDays > 365) {
    throw new Error("Enter a delivery time from 1 to 365 days.");
  }
  validateProductOptions(
    product.sizes,
    product.colors,
    Boolean(imageFile || existingProduct?.image || product.image),
  );
  const productRef = id ? doc(db, "products", id) : doc(collection(db, "products"));
  let uploadedImage = null;
  const uploadedImages = [];

  try {
    if (imageFile) {
      uploadedImage = await uploadProductImage(imageFile);
      uploadedImages.push(uploadedImage);
    }
    const mainProductImage = uploadedImage?.image || existingProduct?.image || product.image;
    const mainImagePublicId = uploadedImage?.cloudinaryPublicId
      || existingProduct?.cloudinaryPublicId
      || "";
    const savedColors = [];
    for (const [index, color] of product.colors.entries()) {
      let uploadedColorImage = null;
      if (color.imageFile) {
        uploadedColorImage = await uploadProductImage(color.imageFile);
        uploadedImages.push(uploadedColorImage);
      }
      savedColors.push({
        name: color.name,
        hex: color.hex,
        image: uploadedColorImage?.image || (index === 0 ? mainProductImage : color.image),
        cloudinaryPublicId: uploadedColorImage?.cloudinaryPublicId
          || (index === 0 ? mainImagePublicId : color.cloudinaryPublicId || ""),
      });
    }
    const savedProduct = {
      ...product,
      sizes: [...product.sizes],
      colors: savedColors,
      image: mainProductImage,
      cloudinaryPublicId: mainImagePublicId,
      active: true,
      updatedAt: serverTimestamp(),
    };
    if (!savedProduct.image) throw new Error("Upload a main product image.");

    if (id) {
      await updateDoc(productRef, { ...savedProduct, deliveryDate: deleteField() });
    } else {
      await setDoc(productRef, {
        ...savedProduct,
        createdAt: serverTimestamp(),
      });
    }
  } catch (saveError) {
    if (uploadedImages.length) {
      throw new Error("Could not save product. Please try again. Its image may have uploaded.");
    }
    throw new Error(saveError.code === "permission-denied"
      ? "You do not have access to save products."
      : "Could not save product. Please try again.");
  }

  if (uploadedImage && existingProduct?.cloudinaryPublicId) {
    return "Product saved. The old image may remain in the media library.";
  }
  return "";
}

export async function removeProduct(product) {
  requireFirebase();
  await deleteDoc(doc(db, "products", product.id));
  return product.cloudinaryPublicId
    ? "Product deleted. Its image may remain in the media library."
    : "";
}
