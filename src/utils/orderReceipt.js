import { formatOrderDate, getOrderDeliveryDate } from "./orderDate";
import { formatOrderId } from "./orderId";

const receiptMoney = (value) => `Rs. ${Math.round(Number(value) || 0).toLocaleString("en-US")}`;

async function getOrderQrCode(order) {
  const orderId = order.orderId;
  if (!orderId) throw new Error("Could not prepare the order code.");

  const { default: QRCode } = await import("qrcode");
  const trackingUrl = `${window.location.origin}/track-order/${encodeURIComponent(orderId)}`;
  return QRCode.toDataURL(trackingUrl, {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 256,
    color: { dark: "#000000", light: "#FFFFFF" },
  });
}

async function getMonochromeLogo() {
  const response = await fetch("/new-brand-logo.jpeg");
  if (!response.ok) throw new Error("Could not prepare the shipping label.");

  const logoUrl = URL.createObjectURL(await response.blob());
  try {
    const image = await new Promise((resolve, reject) => {
      const loadedImage = new Image();
      loadedImage.onload = () => resolve(loadedImage);
      loadedImage.onerror = () => reject(new Error("Could not prepare the shipping label."));
      loadedImage.src = logoUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the shipping label.");
    context.filter = "grayscale(1) contrast(1.2)";
    context.drawImage(image, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(logoUrl);
  }
}

async function createShippingLabelPdf(order) {
  const [pdfModule, logo, qrCode] = await Promise.all([import("jspdf"), getMonochromeLogo(), getOrderQrCode(order)]);
  const { jsPDF } = pdfModule;
  const pdf = new jsPDF({ unit: "mm", format: "a5", orientation: "portrait" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 5;
  const right = pageWidth - margin;
  const width = right - margin;
  const customer = order.customer || {};
  const items = Array.isArray(order.items) ? order.items : [];
  const total = Math.max(0, Number(order.total) || 0);
  const advancePaid = order.advanceConfirmed === true || Number(order.advancePaid) > 0
    ? Math.min(total, Math.max(0, Number(order.advancePaid) || 0)) : 0;
  const remaining = Math.max(0, total - advancePaid);
  const supportNumber = (import.meta.env.VITE_WHATSAPP_NUMBER || "03010228213").replace(/[^0-9+]/g, "");
  const drawLine = (x1, y1, x2, y2, weight = 0.4) => {
    pdf.setLineWidth(weight); pdf.line(x1, y1, x2, y2);
  };
  const labelText = (value, x, y, size = 7, bold = false, options = {}) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(size);
    pdf.text(Array.isArray(value) ? value : String(value ?? ""), x, y, options);
  };
  const bar = (title, x, y, w) => {
    pdf.setFillColor(18, 18, 18); pdf.roundedRect(x, y, w, 7, 1.5, 1.5, "F");
    pdf.setTextColor(255, 255, 255); labelText(title, x + 4, y + 5.1, 9, true); pdf.setTextColor(15, 15, 15);
  };
  pdf.setDrawColor(15, 15, 15); pdf.setLineWidth(0.8);
  pdf.roundedRect(1.8, 1.8, pageWidth - 3.6, pageHeight - 3.6, 3, 3, "S");
  let y = 5;
  pdf.addImage(logo, "JPEG", 7, y + 1, 53, 25);
  drawLine(63, y + 1, 63, y + 27, 0.6);
  labelText("New Brand", 68, y + 12, 19, true);
  labelText("Fashion", 73, y + 24, 18, true);
  labelText("F A S H I O N  /  B E A U T Y  /  M O R E", pageWidth / 2, y + 31, 6, true, { align: "center" });
  y += 35; drawLine(margin, y, right, y, 0.7);

  const createdAt = order.createdAt?.toDate?.() || (typeof order.createdAt === "string" ? new Date(order.createdAt) : order.createdAt);
  const shipDate = getOrderDeliveryDate(order);
  const headEnd = y + 20;
  const c1 = margin + 43; const c2 = margin + 91;
  drawLine(c1, y, c1, headEnd); drawLine(c2, y, c2, headEnd);
  labelText("Order ID", margin + 2, y + 5.5, 8.5, true);
  labelText(formatOrderId(order.orderId || order.id), margin + 2, y + 15.5, 14, true);
  labelText("Order Date", c1 + 4, y + 5.5, 8, true);
  labelText(formatOrderDate(createdAt), c1 + 4, y + 12.5, 8);
  labelText("Shipping Date", c2 + 4, y + 5.5, 8, true);
  labelText(shipDate ? formatOrderDate(shipDate) : "To be confirmed", c2 + 4, y + 12.5, 7.2);
  labelText("(Expected)", c2 + 4, y + 17.5, 7);
  y = headEnd; drawLine(margin, y, right, y, 0.7);

  const infoTop = y + 2; const infoBottom = infoTop + 59; const codeX = right - 45;
  drawLine(codeX, infoTop, codeX, infoBottom);
  bar("Customer Details", margin + 1, infoTop, 79);
  const details = [["Name", customer.name], ["Phone", customer.phone], ["Email", customer.email],
    ["City", customer.city], ["Area", customer.area], ["Town", customer.town],
    ["Address", customer.address], ["Landmark", customer.landmark]].filter(([, value]) => value);
  let fieldY = infoTop + 13;
  details.forEach(([key, value]) => {
    const lines = pdf.splitTextToSize(String(value), 64);
    labelText(key, margin + 3, fieldY, 8, true); labelText(":", margin + 25, fieldY, 8, true);
    labelText(lines, margin + 29, fieldY, 8); fieldY += Math.max(5.4, lines.length * 4);
  });
  pdf.addImage(qrCode, "PNG", codeX + 7, infoTop + 2, 30, 30);
  labelText("SCAN FOR ORDER DETAILS", codeX + 22.5, infoTop + 36, 6, true, { align: "center" });
  labelText(formatOrderId(order.orderId || order.id), codeX + 22.5, infoTop + 43, 9, true, { align: "center" });
  // Code 39 barcode carries the printed numeric order ID for warehouse scanners.
  const patterns = { "0":"nnnwwnwnn", "1":"wnnwnnnnw", "2":"nnwwnnnnw", "3":"wnwwnnnnn", "4":"nnnwwnnnw", "5":"wnnwwnnnn", "6":"nnwwwnnnn", "7":"nnnwnnwnw", "8":"wnnwnnwnn", "9":"nnwwnnwnn", "-":"nnnwnwnwn", "*":"nwnnwnwnn" };
  const barcode = `*${String(order.orderId || "").replace(/[^0-9-]/g, "")}*`;
  const modules = [];
  [...barcode].forEach((char) => { [...(patterns[char] || "")].forEach((kind, index) => modules.push({ n: kind === "w" ? 3 : 1, black: index % 2 === 0 })); modules.push({ n: 1, black: false }); });
  const moduleCount = modules.reduce((sum, module) => sum + module.n, 0); let bx = codeX + 2.5;
  modules.forEach((module) => { const bw = 40 * module.n / moduleCount; if (module.black) pdf.rect(bx, infoTop + 47, bw, 8, "F"); bx += bw; });
  y = infoBottom; drawLine(margin, y, right, y, 0.7);

  const tableY = y + 2; const prodEdge = margin + 70; const qtyEdge = margin + 101;
  pdf.setFillColor(18, 18, 18); pdf.roundedRect(margin + 1, tableY, width - 2, 8, 1.3, 1.3, "F");
  pdf.setTextColor(255, 255, 255);
  labelText("Product", margin + 4, tableY + 5.8, 9, true);
  labelText("Quantity", (prodEdge + qtyEdge) / 2, tableY + 5.8, 9, true, { align: "center" });
  labelText("Price", (qtyEdge + right) / 2, tableY + 5.8, 9, true, { align: "center" });
  pdf.setTextColor(15, 15, 15);
  let productY = tableY + 8;
  items.forEach((item) => {
    const qty = Number(item.quantity ?? item.qty) || 0; const price = Number(item.price) || 0;
    const options = [item.size && `Size ${item.size}`, item.color].filter(Boolean).join(" / ");
    const productName = `${item.name || "Product"}${options ? ` (${options})` : ""}`;
    const productLines = pdf.splitTextToSize(productName, 62); const rowH = Math.max(9, productLines.length * 4 + 3);
    pdf.setDrawColor(35, 35, 35); pdf.roundedRect(margin + 1, productY, width - 2, rowH, 1.3, 1.3, "S");
    drawLine(prodEdge, productY, prodEdge, productY + rowH, 0.35); drawLine(qtyEdge, productY, qtyEdge, productY + rowH, 0.35);
    labelText(productLines, margin + 4, productY + 5.8, 8.4);
    labelText(qty, (prodEdge + qtyEdge) / 2, productY + 5.8, 9, false, { align: "center" });
    labelText(receiptMoney(price * qty), right - 3, productY + 5.8, 8.4, false, { align: "right" });
    productY += rowH + 1;
  });

  const delivery = Math.max(0, Number(order.deliveryCharge) || 0);
  const subtotal = Number.isFinite(Number(order.subtotal)) ? Math.max(0, Number(order.subtotal))
    : items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity ?? item.qty) || 0), 0);
  const summaryY = Math.max(productY + 2, pageHeight - 69);
  const summaryHeight = 30;
  pdf.setDrawColor(35, 35, 35); pdf.roundedRect(margin + 1, summaryY, width - 2, summaryHeight, 2, 2, "S");
  [["Total Amount", total], ["Advance Payment", advancePaid], ["Remaining Balance", remaining]].forEach(([title, amount], index) => {
    const rowY = summaryY + index * 9.2;
    if (index === 2) { pdf.setFillColor(18, 18, 18); pdf.roundedRect(margin + 2, rowY, width - 4, 8.5, 1.5, 1.5, "F"); pdf.setTextColor(255, 255, 255); }
    labelText(title, margin + 5, rowY + 6, 11.5, true);
    labelText(receiptMoney(amount), right - 5, rowY + 6, 11.5, true, { align: "right" });
    pdf.setTextColor(15, 15, 15);
  });
  // Include delivery/subtotal in a small line when there is room, without changing the bold totals from the sample.
  if (summaryY - productY > 7) labelText(`Items ${receiptMoney(subtotal)}   Delivery ${receiptMoney(delivery)}`, right - 2, summaryY - 1, 5.5, false, { align: "right" });
  const footerLine = summaryY + summaryHeight + 4;
  drawLine(margin, footerLine, right, footerLine, 0.6);
  const footerY = pageHeight - 8;
  labelText("Support Admin", margin + 3, footerY - 9, 9, true);
  labelText("New Brand Fashion", margin + 3, footerY - 4, 9, true);
  labelText(`Phone: ${supportNumber}`, margin + 3, footerY, 9, true);
  drawLine(pageWidth * 0.58, footerLine, pageWidth * 0.58, pageHeight - 3);
  drawLine(pageWidth * 0.79, footerLine, pageWidth * 0.79, pageHeight - 3);
  labelText("NO PARCEL", pageWidth * 0.685, footerY - 5, 8, true, { align: "center" });
  labelText("RETURN", pageWidth * 0.685, footerY, 8, true, { align: "center" });
  labelText("NO", pageWidth * 0.89, footerY - 5, 8, true, { align: "center" });
  labelText("EXCHANGE", pageWidth * 0.89, footerY, 8, true, { align: "center" });
  return pdf;
}
function getLabelFilename(order) {
  return `${formatOrderId(order.orderId || order.id).replace(/[^a-z0-9-]/gi, "-")}-shipping-label.pdf`;
}

export async function downloadOrderProductDetails(order) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 16;
  const right = pageWidth - margin;
  const items = Array.isArray(order.items) ? order.items : [];
  const money = (value) => `Rs. ${Math.round(Number(value) || 0).toLocaleString("en-US")}`;
  let y = 20;

  pdf.setTextColor(20, 20, 20);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text("PRODUCT DETAILS", margin, y);
  y += 9;
  pdf.setFontSize(9);
  pdf.text(`Order ID: ${formatOrderId(order.orderId || order.id)}`, margin, y);
  y += 9;

  const drawHeader = () => {
    pdf.setFillColor(22, 22, 22);
    pdf.rect(margin, y, right - margin, 9, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text("Product", margin + 3, y + 6);
    pdf.text("Qty", right - 50, y + 6, { align: "center" });
    pdf.text("Unit price", right - 29, y + 6, { align: "right" });
    pdf.text("Amount", right - 2, y + 6, { align: "right" });
    pdf.setTextColor(20, 20, 20);
    y += 9;
  };
  drawHeader();

  items.forEach((item) => {
    const quantity = Number(item.quantity ?? item.qty) || 0;
    const price = Number(item.price) || 0;
    const options = [item.size && `Size: ${item.size}`, item.color && `Color: ${item.color}`].filter(Boolean).join("  /  ");
    const productLines = pdf.splitTextToSize(String(item.name || "Product"), 95);
    const optionLines = options ? pdf.splitTextToSize(options, 95) : [];
    const rowHeight = Math.max(14, 5 + productLines.length * 4 + optionLines.length * 3.5);
    if (y + rowHeight > 270) {
      pdf.addPage();
      y = 20;
      drawHeader();
    }
    pdf.setDrawColor(205, 205, 205);
    pdf.rect(margin, y, right - margin, rowHeight, "S");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text(productLines, margin + 3, y + 5);
    if (optionLines.length) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.text(optionLines, margin + 3, y + 5 + productLines.length * 4);
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text(String(quantity), right - 50, y + 6, { align: "center" });
    pdf.text(money(price), right - 29, y + 6, { align: "right" });
    pdf.text(money(price * quantity), right - 2, y + 6, { align: "right" });
    y += rowHeight;
  });

  y += 8;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.text("Product total", right - 45, y, { align: "right" });
  pdf.text(money(order.subtotal ?? items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity ?? item.qty) || 0), 0)), right - 2, y, { align: "right" });
  pdf.save(`${formatOrderId(order.orderId || order.id).replace(/[^a-z0-9-]/gi, "-")}-product-details.pdf`);
}

export async function downloadOrderLabel(order) {
  const pdf = await createShippingLabelPdf(order);
  pdf.save(getLabelFilename(order));
}

export async function printOrderLabel(order) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) throw new Error("Allow pop-ups to print.");

  try {
    const pdf = await createShippingLabelPdf(order);
    pdf.autoPrint();
    printWindow.location.href = pdf.output("bloburl");
  } catch (error) {
    printWindow.close();
    throw error;
  }
}
