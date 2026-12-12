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
  const response = await fetch("/crowned-nb-couture-beauty-logo.png");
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
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.filter = "grayscale(1) contrast(1.2)";
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const ink = pixels.data[index] < 190 ? 0 : 255;
      pixels.data[index] = ink; pixels.data[index + 1] = ink; pixels.data[index + 2] = ink; pixels.data[index + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally {
    URL.revokeObjectURL(logoUrl);
  }
}

async function getBrandWordmark() {
  await Promise.all([
    document.fonts.load('700 120px "Playfair Display"'),
    document.fonts.load('400 150px "Great Vibes"'),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 440;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the shipping label.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#080808";
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.font = '700 132px "Playfair Display"';
  context.fillText("New Brand", 600, 150);
  context.font = '400 174px "Great Vibes"';
  context.fillText("Fashion", 600, 345);
  context.strokeStyle = "#080808";
  context.lineWidth = 5;
  context.beginPath(); context.moveTo(55, 295); context.lineTo(280, 295); context.stroke();
  context.beginPath(); context.moveTo(920, 295); context.lineTo(1145, 295); context.stroke();
  return canvas.toDataURL("image/png");
}

async function svgIconPng(paths) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="none" stroke="#080808" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 128; canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the shipping label.");
  context.drawImage(image, 0, 0);
  return canvas.toDataURL("image/png");
}

async function getMonochromePolicyIcon(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Could not prepare the shipping label.");
  const imageUrl = URL.createObjectURL(await response.blob());
  try {
    const image = await new Promise((resolve, reject) => {
      const loaded = new Image();
      loaded.onload = () => resolve(loaded);
      loaded.onerror = () => reject(new Error("Could not prepare the shipping label."));
      loaded.src = imageUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the shipping label.");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let index = 0; index < pixels.data.length; index += 4) {
      const luminance = 0.299 * pixels.data[index] + 0.587 * pixels.data[index + 1] + 0.114 * pixels.data[index + 2];
      const ink = luminance < 190 ? 0 : 255;
      pixels.data[index] = ink; pixels.data[index + 1] = ink; pixels.data[index + 2] = ink; pixels.data[index + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

async function getOrderBarcode(order) {
  const orderId = formatOrderId(order.orderId || order.id).toUpperCase();
  const { default: JsBarcode } = await import("jsbarcode");
  const canvas = document.createElement("canvas");
  JsBarcode(canvas, orderId, {
    format: "CODE39",
    width: 2,
    height: 100,
    displayValue: false,
    margin: 0,
    background: "#ffffff",
    lineColor: "#000000",
  });
  return canvas.toDataURL("image/png");
}

async function createShippingLabelPdf(order) {
  const [pdfModule, logo, wordmark, qrCode, barcode, calendarIcon, truckIcon, phoneIcon, noExchangeIcon, noReturnIcon] = await Promise.all([
    import("jspdf"), getMonochromeLogo(), getBrandWordmark(), getOrderQrCode(order), getOrderBarcode(order),
    svgIconPng('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>'),
    svgIconPng('<path d="M10 17h4V5H2v12h3"/><path d="M14 9h4l4 4v4h-3"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>'),
    svgIconPng('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.35 1.9.69 2.8a2 2 0 0 1-.45 2.11L8.08 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.57 2.8.69A2 2 0 0 1 22 16.92z"/>'),
    getMonochromePolicyIcon("/label-img/label-img-1.jpg"), getMonochromePolicyIcon("/label-img/label-img-2.jpg"),
  ]);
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
    pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(Math.round(size * 1.3 * 10) / 10);
    pdf.text(Array.isArray(value) ? value : String(value ?? ""), x, y, options);
  };
  const fittedLabelText = (value, x, y, size, maxWidth, bold = false, options = {}) => {
    const text = String(value ?? "");
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    let fontSize = Math.round(size * 1.3 * 10) / 10;
    pdf.setFontSize(fontSize);
    while (pdf.getTextWidth(text) > maxWidth && fontSize > 7) {
      fontSize -= 0.5;
      pdf.setFontSize(fontSize);
    }
    pdf.text(text, x, y, options);
  };
  const bar = (title, x, y, w) => {
    pdf.setFillColor(18, 18, 18); pdf.roundedRect(x, y, w, 9, 1.5, 1.5, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFillColor(255, 255, 255); pdf.circle(x + 6, y + 3, 1.2, "F");
    pdf.ellipse(x + 6, y + 6.5, 2.4, 1.4, "F");
    labelText(title, x + 10, y + 6.5, 9, true); pdf.setTextColor(15, 15, 15);
  };
  pdf.setDrawColor(15, 15, 15); pdf.setLineWidth(0.8);
  pdf.roundedRect(1.8, 1.8, pageWidth - 3.6, pageHeight - 3.6, 3, 3, "S");
  let y = 5;
  pdf.addImage(logo, "JPEG", 7, y + 3, 53, 20);
  drawLine(63, y + 1, 63, y + 27, 0.6);
  pdf.addImage(wordmark, "PNG", 67, y, right - 69, 27);
  labelText("FASHION  •  BEAUTY  •  MORE", pageWidth / 2, y + 31, 6, true, { align: "center" });
  y += 35; drawLine(margin, y, right, y, 0.7);

  const createdAt = order.createdAt?.toDate?.() || (typeof order.createdAt === "string" ? new Date(order.createdAt) : order.createdAt);
  const shipDate = getOrderDeliveryDate(order);
  const headEnd = y + 20;
  const c1 = margin + 43; const c2 = margin + 91;
  drawLine(c1, y, c1, headEnd); drawLine(c2, y, c2, headEnd);
  labelText("Order ID", margin + 2, y + 5.5, 8.5, true);
  fittedLabelText(formatOrderId(order.orderId || order.id), margin + 2, y + 15.5, 14, c1 - margin - 5, true);
  pdf.setDrawColor(15, 15, 15); pdf.setLineWidth(0.65);
  pdf.addImage(calendarIcon, "PNG", c1 + 3, y + 1.7, 9.5, 9.5);
  labelText("Order Date", c1 + 13, y + 6, 8, true);
  fittedLabelText(formatOrderDate(createdAt), c1 + 13, y + 12.5, 8, c2 - c1 - 15);
  if (createdAt instanceof Date && !Number.isNaN(createdAt.getTime())) {
    fittedLabelText(createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), c1 + 13, y + 17.5, 7.5, c2 - c1 - 15);
  }
  pdf.addImage(truckIcon, "PNG", c2 + 3.5, y + 2.3, 10.5, 10.5);
  fittedLabelText("Shipping Date", c2 + 15, y + 6, 7.5, right - c2 - 17, true);
  fittedLabelText(shipDate ? formatOrderDate(shipDate) : "To be confirmed", c2 + 15, y + 12.5, 7.2, right - c2 - 17);
  fittedLabelText("(Expected)", c2 + 15, y + 17.5, 7, right - c2 - 17);
  y = headEnd; drawLine(margin, y, right, y, 0.7);

  const infoTop = y + 2; const infoBottom = infoTop + 59; const codeX = right - 45;
  drawLine(codeX, infoTop, codeX, infoBottom);
  bar("Customer Details", margin + 1, infoTop, 79);
  const details = [["Name", customer.name], ["Phone", customer.phone], ["Email", customer.email],
    ["City", customer.city], ["Area", customer.area], ["Town", customer.town || customer.city],
    ["Address", customer.address], ["Landmark", customer.landmark]];
  let fieldY = infoTop + 13;
  details.forEach(([key, value]) => {
    const lines = pdf.splitTextToSize(String(value || "—"), 64);
    labelText(key, margin + 3, fieldY, 8.5, true); labelText(":", margin + 25, fieldY, 8.5, true);
    labelText(lines, margin + 29, fieldY, 8.5); fieldY += Math.max(5.7, lines.length * 4.2);
  });
  pdf.addImage(qrCode, "PNG", codeX + 5.5, infoTop + 2, 34, 34);
  fittedLabelText(formatOrderId(order.orderId || order.id), codeX + 22.5, infoTop + 56, 9, 42, true, { align: "center" });
  // Keep the complete customer-facing order ID visible below its Code 39 barcode.
  pdf.addImage(barcode, "PNG", codeX + 1.5, infoTop + 39, 42, 13);
  y = infoBottom; drawLine(margin, y, right, y, 0.7);

  const tableY = y + 2; const prodEdge = margin + 66; const qtyEdge = margin + 100;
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
  const footerLine = pageHeight - 30;
  const summaryY = Math.max(productY + 1, footerLine - 31);
  const summaryHeight = 30;
  pdf.setDrawColor(35, 35, 35); pdf.roundedRect(margin + 1, summaryY, width - 2, summaryHeight, 2, 2, "S");
  [["Total Amount", total], ["Advance Payment", advancePaid], ["Remaining Balance", remaining]].forEach(([title, amount], index) => {
    const rowY = summaryY + index * 9.2;
    if (index === 2) { pdf.setFillColor(18, 18, 18); pdf.roundedRect(margin + 2, rowY, width - 4, 8.5, 1.5, 1.5, "F"); pdf.setTextColor(255, 255, 255); }
    labelText(title, margin + 3, rowY + 6, 11.5, true);
    labelText(":", pageWidth * 0.64, rowY + 6, 11.5, true, { align: "center" });
    labelText(receiptMoney(amount), right - 5, rowY + 6, 11.5, true, { align: "right" });
    pdf.setTextColor(15, 15, 15);
  });
  // Include delivery/subtotal in a small line when there is room, without changing the bold totals from the sample.
  if (summaryY - productY > 7) labelText(`Items ${receiptMoney(subtotal)}   Delivery ${receiptMoney(delivery)}`, right - 2, summaryY - 1, 5.5, false, { align: "right" });
  drawLine(margin, footerLine, right, footerLine, 0.6);
  const footerTop = footerLine + 1.5;
  drawLine(pageWidth * 0.20, footerTop, pageWidth * 0.20, pageHeight - 3, 0.5);
  labelText("Support Admin", pageWidth * 0.22, footerTop + 4, 8.5, true);
  labelText("New Brand Fashion", pageWidth * 0.22, footerTop + 10, 8.5, true);
  const supportLeft = pageWidth * 0.22;
  const supportRight = pageWidth * 0.58 - 3;
  pdf.addImage(phoneIcon, "PNG", supportLeft, footerTop + 16, 3.4, 3.4);
  fittedLabelText(supportNumber, supportLeft + 4.5, footerTop + 19.5, 9, supportRight - supportLeft - 4.5, true);
  drawLine(pageWidth * 0.58, footerLine, pageWidth * 0.58, pageHeight - 3);
  drawLine(pageWidth * 0.79, footerLine, pageWidth * 0.79, pageHeight - 3);
  labelText("No Parcel", pageWidth * 0.685, footerTop + 18.5, 8.5, true, { align: "center" });
  labelText("Return", pageWidth * 0.685, footerTop + 23, 8.5, true, { align: "center" });
  labelText("No Exchange", pageWidth * 0.89, footerTop + 21, 8.5, true, { align: "center" });
  // Simple black line icons keep the footer crisp on thermal printers.
  pdf.setDrawColor(15, 15, 15); pdf.setLineWidth(1.1);
  const headsetX = pageWidth * 0.105; const headsetY = footerTop + 11;
  pdf.ellipse(headsetX, headsetY, 6.3, 6.3, "S"); pdf.setFillColor(15, 15, 15);
  pdf.roundedRect(headsetX - 9, headsetY - 1.4, 3, 8.5, 1.2, 1.2, "F"); pdf.roundedRect(headsetX + 6, headsetY - 1.4, 3, 8.5, 1.2, 1.2, "F");
  pdf.roundedRect(headsetX - 1.5, headsetY + 7, 3.2, 2, 0.8, 0.8, "F");
  pdf.addImage(noReturnIcon, "PNG", pageWidth * 0.685 - 7, footerTop + 1, 14, 14);
  pdf.addImage(noExchangeIcon, "PNG", pageWidth * 0.89 - 7, footerTop + 1, 14, 14);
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
