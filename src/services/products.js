import {
  collection,
  deleteField,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db, firebaseProjectId, requireFirebase } from "../firebase";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const cloudinaryCloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryUploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim();

function validateImage(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) throw new Error("Choose an image.");
  if (file.size > MAX_IMAGE_SIZE) throw new Error("Image must be 5 MB or smaller.");
}

function validateProductOptions(sizes, colors, hasMainImage) {
  if (!Array.isArray(sizes) || sizes.length > 20) {
    throw new Error("Use up to 20 sizes.");
  }
  if (!Array.isArray(colors) || colors.length > 8) {
    throw new Error("Use up to 8 product colors.");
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

  let response;
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinaryCloudName)}/image/upload`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error("Could not reach Cloudinary. Check your network connection and cloud name.");
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.secure_url || !result?.public_id) {
    const cloudinaryError = String(result?.error?.message || "").toLowerCase();
    if (cloudinaryError.includes("preset")) {
      throw new Error("Cloudinary upload preset is missing or not enabled for unsigned uploads.");
    }
    if (cloudinaryError.includes("size") || cloudinaryError.includes("too large")) {
      throw new Error("Cloudinary rejected the image size. Each image must be 5 MB or smaller.");
    }
    if (cloudinaryError.includes("format") || cloudinaryError.includes("file type")) {
      throw new Error("Cloudinary rejected this image format. Choose a JPG, PNG, or WebP image.");
    }
    throw new Error(`Cloudinary upload failed (HTTP ${response.status}). Check the cloud name and upload preset.`);
  }
  return { image: result.secure_url, cloudinaryPublicId: result.public_id };
}

export async function uploadProductGalleryImages(files = []) {
  files.forEach(validateImage);
  const uploaded = [];
  for (const file of files) uploaded.push((await uploadProductImage(file)).image);
  return uploaded;
}

export async function saveProductGalleryImages(product, files = []) {
  requireFirebase();
  const currentGallery = [...new Set([product.image, ...(product.gallery || [])].filter(Boolean))];
  const extras = currentGallery.filter((image) => image !== product.image);
  if (extras.length + files.length > 4) {
    throw new Error("Use up to 5 product photos total: one main photo and up to four gallery photos.");
  }
  const uploaded = await uploadProductGalleryImages(files);
  const gallery = [...new Set([product.image, ...extras, ...uploaded].filter(Boolean))];
  try {
    await updateDoc(doc(db, "products", product.id), { gallery, updatedAt: serverTimestamp() });
  } catch (error) {
    error.code = error.code || "product-firestore-save-failed";
    throw error;
  }
  return gallery;
}

export async function saveProduct({ id, product, imageFile, galleryFiles = [], galleryImages = [], existingProduct }) {
  requireFirebase();
  if (typeof product.sku !== "string" || !product.sku.trim() || product.sku.length > 60) {
    throw new Error("Enter a product SKU from 1 to 60 characters.");
  }
  if (product.oldPrice !== 0 && product.oldPrice <= product.price) {
    throw new Error("Old price must be higher than the selling price, or left blank.");
  }
  validateImage(imageFile);
  galleryFiles.forEach(validateImage);
  const savedGalleryExtras = (galleryImages.length ? galleryImages : existingProduct?.gallery || [])
    .filter((image) => image && image !== existingProduct?.image);
  if (savedGalleryExtras.length + galleryFiles.length > 4) {
    throw new Error("Use up to 5 product photos total: one main photo and up to four gallery photos.");
  }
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
  let saveStep = "upload";

  try {
    if (imageFile) {
      uploadedImage = await uploadProductImage(imageFile);
      uploadedImages.push(uploadedImage);
    }
    const uploadedGalleryImages = [];
    for (const file of galleryFiles) {
      const uploadedGalleryImage = await uploadProductImage(file);
      uploadedImages.push(uploadedGalleryImage);
      uploadedGalleryImages.push(uploadedGalleryImage.image);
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
      gallery: [mainProductImage, ...savedGalleryExtras, ...uploadedGalleryImages],
      sizes: [...product.sizes],
      colors: savedColors,
      image: mainProductImage,
      cloudinaryPublicId: mainImagePublicId,
      active: true,
      updatedAt: serverTimestamp(),
    };
    if (!savedProduct.image) throw new Error("Upload a main product image.");

    saveStep = "firestore";
    if (id) {
      await updateDoc(productRef, { ...savedProduct, deliveryDate: deleteField() });
    } else {
      await setDoc(productRef, {
        ...savedProduct,
        createdAt: serverTimestamp(),
      });
    }
  } catch (saveError) {
    const denied = ["permission-denied", "firestore/permission-denied"].includes(saveError.code);
    const productError = saveStep === "upload"
      ? new Error(uploadedImages.length
        ? `Product photo upload failed partway through. ${saveError.message || "Check the Cloudinary upload preset and try again."} Earlier photos may already be uploaded.`
        : `Product photo upload failed. ${saveError.message || "Check the Cloudinary upload preset and try again."}`)
      : denied
        ? new Error(`Firestore rejected the product in Firebase project ${firebaseProjectId}. Deploy the matching firestore.rules there and confirm this admin account is enabled; uploaded photos may remain in Cloudinary.`)
        : new Error(`Photos uploaded, but Firestore could not save the product (${saveError.code || "unknown error"}) in project ${firebaseProjectId}. Check the Firestore rules and product values.`);
    productError.code = saveStep === "upload"
      ? "product-image-upload-failed"
      : denied ? "product-rules-denied" : "product-firestore-save-failed";
    throw productError;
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
