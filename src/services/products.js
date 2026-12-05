import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db, requireFirebase } from "../firebase";
import { products as demoProducts } from "../data/products";
import { isTodayOrFutureDateOnly } from "../utils/orderDate";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const cloudinaryCloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryUploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim();

function getDemoDeliveryDate() {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function validateImage(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > MAX_IMAGE_SIZE) throw new Error("Product images must be 5 MB or smaller.");
}

function validateProductOptions(sizes, colors, hasMainImage) {
  if (!Array.isArray(sizes) || sizes.length === 0 || sizes.length > 20) {
    throw new Error("Add between 1 and 20 available sizes.");
  }
  if (!Array.isArray(colors) || colors.length === 0 || colors.length > 8) {
    throw new Error("Add a primary color. You can add up to 7 more colors.");
  }
  if (!hasMainImage) throw new Error("Upload a main product image for the primary color.");

  const sizeNames = sizes.map((size) => String(size).trim().toLowerCase());
  if (sizeNames.some((size) => !size || size.length > 30)) {
    throw new Error("Each size must contain 1 to 30 characters.");
  }
  if (new Set(sizeNames).size !== sizeNames.length) {
    throw new Error("Size options must be unique.");
  }

  const colorNames = colors.map((color) => String(color.name || "").trim().toLowerCase());
  if (new Set(colorNames).size !== colorNames.length) {
    throw new Error("Color names must be unique.");
  }
  colors.forEach((color, index) => {
    if (!color.name || color.name.trim().length > 50 || !/^#[\da-f]{6}$/i.test(color.hex || "")) {
      throw new Error("Enter a color name and a valid swatch color.");
    }
    if (index > 0 && !color.imageFile && !color.image) {
      throw new Error(`Upload an image for the ${color.name} color.`);
    }
    if (color.image && (typeof color.image !== "string" || !color.image.startsWith("https://") || color.image.length > 2048)) {
      throw new Error(`The saved image for ${color.name} must be a secure image URL.`);
    }
    if (color.cloudinaryPublicId && color.cloudinaryPublicId.length > 300) {
      throw new Error(`The saved image reference for ${color.name} is too long.`);
    }
    validateImage(color.imageFile);
  });
}

async function uploadProductImage(file) {
  if (!cloudinaryCloudName || !cloudinaryUploadPreset) {
    throw new Error("Cloudinary is not configured. Set its cloud name and unsigned upload preset in .env.");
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
    throw new Error(result.error?.message || "Cloudinary could not upload this image.");
  }
  return { image: result.secure_url, cloudinaryPublicId: result.public_id };
}

export async function saveProduct({ id, product, imageFile, existingProduct }) {
  requireFirebase();
  validateImage(imageFile);
  if (!isTodayOrFutureDateOnly(product.deliveryDate)) {
    throw new Error("Choose a delivery date that is today or later.");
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
      await updateDoc(productRef, savedProduct);
    } else {
      await setDoc(productRef, {
        ...savedProduct,
        createdAt: serverTimestamp(),
      });
    }
  } catch (saveError) {
    const permissionHint = saveError.code === "permission-denied"
      ? " Deploy the latest firestore.rules and confirm your account has an enabled admins/{uid} record."
      : "";
    if (uploadedImages.length) {
      const count = uploadedImages.length;
      throw new Error(`${saveError.message}${permissionHint} ${count} Cloudinary image${count === 1 ? " was" : "s were"} uploaded, but the product record was not saved; check the catalog before retrying.`);
    }
    if (permissionHint) throw new Error(`${saveError.message}${permissionHint}`);
    throw saveError;
  }

  if (uploadedImage && existingProduct?.cloudinaryPublicId) {
    return "Product saved. The previous Cloudinary image remains in the media library; remove it there if no longer needed.";
  }
  return "";
}

export async function removeProduct(product) {
  requireFirebase();
  await deleteDoc(doc(db, "products", product.id));
  return product.cloudinaryPublicId
    ? "Product deleted. Its Cloudinary image remains in the media library; remove it there if no longer needed."
    : "";
}

export async function importDemoProducts() {
  requireFirebase();
  const existingProducts = await getDocs(query(collection(db, "products")));
  if (!existingProducts.empty) {
    throw new Error("The live product catalog already has products. Import is only available for an empty catalog.");
  }

  const batch = writeBatch(db);
  const deliveryDate = getDemoDeliveryDate();
  for (const product of demoProducts) {
    const { id, ...productData } = product;
    batch.set(doc(db, "products", id), {
      ...productData,
      description: "Premium quality, carefully selected for everyday style.",
      tag: product.tag || "",
      cloudinaryPublicId: "",
      colors: product.colors?.length ? product.colors : [{
        name: "Original",
        hex: "#000000",
        image: product.image,
        cloudinaryPublicId: "",
      }],
      sizes: product.sizes || ["S", "M", "L", "XL", "XXL"],
      deliveryDate,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}
