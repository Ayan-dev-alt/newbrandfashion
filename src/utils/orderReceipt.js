import { formatOrderDate } from "./orderDate";

const receiptMoney = (value) => `Rs. ${Math.round(Number(value) || 0).toLocaleString("en-US")}`;

async function getOrderQrCode(order) {
  const documentId = order.documentId || order.id;
  if (!documentId) throw new Error("Could not prepare the order code.");

  const { default: QRCode } = await import("qrcode");
  const trackingUrl = `${window.location.origin}/track-order/${encodeURIComponent(documentId)}`;
  return QRCode.toDataURL(trackingUrl, {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 256,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
}

async function getMonochromeLogo() {
  const response = await fetch("/new-brand-logo.jpeg");
  if (!response.ok) throw new Error("Could not prepare the receipt.");

  const logoUrl = URL.createObjectURL(await response.blob());
  try {
    const image = await new Promise((resolve, reject) => {
      const loadedImage = new Image();
      loadedImage.onload = () => resolve(loadedImage);
      loadedImage.onerror = () => reject(new Error("Could not prepare the receipt."));
      loadedImage.src = logoUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the receipt.");
    context.filter = "grayscale(1) contrast(1.2)";
    context.drawImage(image, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(logoUrl);
  }
}

async function createOrderReceiptPdf(order) {
  const [pdfModule, logo, qrCode] = await Promise.all([
    import("jspdf"),
    getMonochromeLogo(),
    getOrderQrCode(order),
  ]);
  const { jsPDF } = pdfModule;
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  const rightEdge = pageWidth - margin;
  let y = 54;

  pdf.addImage(logo, "JPEG", (pageWidth - 54) / 2, 9, 54, 36);
  pdf.setTextColor(20, 20, 20);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.text("ORDER RECEIPT", pageWidth / 2, y, { align: "center" });
  y += 7;
  pdf.setDrawColor(35, 35, 35);
  pdf.setLineWidth(0.35);
  pdf.line(margin, y, rightEdge, y);
  y += 8;

  const ensureSpace = (height) => {
    if (y + height > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  const addSection = (title) => {
    ensureSpace(14);
    pdf.setFillColor(28, 28, 28);
    pdf.rect(margin, y, contentWidth, 8, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text(title, margin + 3, y + 5.4);
    y += 12;
    pdf.setTextColor(25, 25, 25);
  };

  const addField = (label, value) => {
    const lines = pdf.splitTextToSize(String(value || "—"), contentWidth - 25);
    const height = 8 + Math.max(1, lines.length) * 4;
    ensureSpace(height);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.text(`${label}:`, margin, y);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text(lines, margin + 25, y);
    y += height;
  };

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text(`Order ID: ${order.orderId || "—"}`, margin, y);
  pdf.text(`Order date: ${formatOrderDate(order.placedAt || order.createdAt)}`, rightEdge, y, { align: "right" });
  y += 6;
  pdf.text(
    `Estimated delivery: ${order.deliveryDate ? formatOrderDate(order.deliveryDate) : "To be confirmed"}`,
    margin,
    y,
  );
  y += 6;

  addSection("CUSTOMER & DELIVERY");
  const customer = order.customer || {};
  const address = [
    customer.address,
    customer.area,
    customer.city,
    customer.landmark && `Landmark: ${customer.landmark}`,
  ].filter(Boolean).join(", ");
  addField("Name", customer.name);
  addField("Phone", customer.phone);
  if (customer.email) addField("Email", customer.email);
  addField("Address", address);

  addSection("ORDER ITEMS");
  const drawItemsHeader = () => {
    pdf.setFillColor(235, 235, 235);
    pdf.rect(margin, y, contentWidth, 8, "F");
    pdf.setTextColor(20, 20, 20);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.text("Product", margin + 2, y + 5.4);
    pdf.text("Qty", 125, y + 5.4, { align: "center" });
    pdf.text("Unit price", 158, y + 5.4, { align: "right" });
    pdf.text("Amount", rightEdge - 2, y + 5.4, { align: "right" });
    y += 8;
  };
  drawItemsHeader();

  const items = Array.isArray(order.items) ? order.items : [];
  let subtotal = 0;
  items.forEach((item) => {
    const quantity = Number(item.quantity ?? item.qty) || 0;
    const unitPrice = Number(item.price) || 0;
    const originalPrice = Math.max(unitPrice, Number(item.originalPrice ?? item.oldPrice) || unitPrice);
    subtotal += originalPrice * quantity;

    const nameLines = pdf.splitTextToSize(String(item.name || "Product"), 96);
    const details = [
      item.size && `Size: ${item.size}`,
      item.color && `Color: ${item.color}`,
      `Delivery: ${item.deliveryDate ? formatOrderDate(item.deliveryDate) : "To be confirmed"}`,
    ].filter(Boolean).join(" · ");
    const detailLines = details ? pdf.splitTextToSize(details, 96) : [];
    const rowHeight = Math.max(12, 4 + nameLines.length * 4 + detailLines.length * 3.5);
    if (y + rowHeight > pageHeight - margin) {
      pdf.addPage();
      y = margin;
      drawItemsHeader();
    }

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(25, 25, 25);
    pdf.text(nameLines, margin + 2, y + 4);
    if (detailLines.length) {
      pdf.setTextColor(90, 90, 90);
      pdf.setFontSize(7);
      pdf.text(detailLines, margin + 2, y + 4 + nameLines.length * 4);
    }
    pdf.setTextColor(25, 25, 25);
    pdf.setFontSize(8);
    pdf.text(String(quantity), 125, y + 5, { align: "center" });
    pdf.text(receiptMoney(unitPrice), 158, y + 5, { align: "right" });
    pdf.text(receiptMoney(unitPrice * quantity), rightEdge - 2, y + 5, { align: "right" });
    y += rowHeight;
    pdf.setDrawColor(220, 220, 220);
    pdf.setLineWidth(0.2);
    pdf.line(margin, y, rightEdge, y);
  });

  const total = Number(order.total) || 0;
  const deliveryCharge = Math.max(0, Number(order.deliveryCharge) || 0);
  const orderSubtotal = Number.isFinite(Number(order.subtotal))
    ? Math.max(0, Number(order.subtotal))
    : items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity ?? item.qty) || 0), 0);
  const advanceConfirmed = order.advanceConfirmed === true || Number(order.advancePaid) > 0;
  const advancePaid = advanceConfirmed
    ? Math.min(total, Math.max(0, Number(order.advancePaid) || 0))
    : 0;
  const discount = Math.max(0, subtotal - orderSubtotal);
  ensureSpace(78);
  y += 5;
  const addTotalRow = (label, value, { bold = false } = {}) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(bold ? 10 : 9);
    pdf.setTextColor(25, 25, 25);
    pdf.text(label, 130, y, { align: "right" });
    pdf.text(receiptMoney(value), rightEdge, y, { align: "right" });
    y += bold ? 7 : 6;
  };
  addTotalRow("Subtotal before discount", subtotal);
  addTotalRow("Discount", discount);
  addTotalRow("Your Order", orderSubtotal);
  addTotalRow("Delivery Charges", deliveryCharge);
  if (advanceConfirmed) addTotalRow("Advance received", advancePaid);
  pdf.setDrawColor(35, 35, 35);
  pdf.line(125, y - 2, rightEdge, y - 2);
  addTotalRow("Total Amount", total, { bold: true });

  y += 3;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.text("Payment: Cash on Delivery", margin + 34, y);
  y += 5;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.text("Any confirmed advance payment is listed above.", margin + 34, y);
  y += 5;
  pdf.text("Thank you for shopping with New Brand Fashion.", margin + 34, y);
  const qrY = y - 16;
  pdf.addImage(qrCode, "PNG", margin, qrY, 26, 26);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(6);
  pdf.text("SCAN TO TRACK", margin + 13, qrY + 28, { align: "center" });

  const pageCount = pdf.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(100, 100, 100);
    pdf.text(`Page ${page} of ${pageCount}`, rightEdge, pageHeight - 8, { align: "right" });
  }

  return pdf;
}

function getReceiptFilename(order) {
  return `${String(order.orderId || "order").replace(/[^a-z0-9-]/gi, "-")}-receipt.pdf`;
}

export async function downloadOrderReceipt(order) {
  const pdf = await createOrderReceiptPdf(order);
  pdf.save(getReceiptFilename(order));
}

export async function printOrderReceipt(order) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) throw new Error("Allow pop-ups to print.");

  try {
    const pdf = await createOrderReceiptPdf(order);
    pdf.autoPrint();
    printWindow.location.href = pdf.output("bloburl");
  } catch (error) {
    printWindow.close();
    throw error;
  }
}
