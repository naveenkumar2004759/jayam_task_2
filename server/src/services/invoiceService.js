const PDFDocument = require('pdfkit');

function formatRs(num) {
  return `Rs. ${Number(num || 0).toFixed(2)}`;
}

function generateInvoicePdf(order, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 45 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Invoice-${order.invoice.invoiceNumber || order.orderId}.pdf"`
  );

  doc.pipe(res);

  const companyName = process.env.COMPANY_NAME || 'Round Lifestyle Pvt. Ltd.';
  const companyAddress = process.env.COMPANY_ADDRESS || '42 Anna Salai, Guindy, Chennai, TN 600032';
  const companyGstin = process.env.COMPANY_GSTIN || '33AABCR1234F1Z5';
  const companyEmail = process.env.COMPANY_EMAIL || 'support@roundstore.com';

  // Header
  doc.fontSize(20).font('Helvetica-Bold').text('TAX INVOICE', { align: 'right' });
  doc.moveUp();
  doc.fontSize(16).text(companyName, { align: 'left' });
  doc.fontSize(9).font('Helvetica').fillColor('#4b5563');
  doc.text(companyAddress);
  doc.text(`GSTIN: ${companyGstin} | Email: ${companyEmail}`);

  doc.moveDown(1.2);
  doc.strokeColor('#d1d5db').lineWidth(1).moveTo(45, doc.y).lineTo(550, doc.y).stroke();
  doc.moveDown(0.8);

  // Invoice & Order Metadata
  const metaTop = doc.y;
  doc.fillColor('#111827').fontSize(10).font('Helvetica-Bold');
  doc.text(`Invoice Number: `, 45, metaTop, { continued: true }).font('Helvetica').text(order.invoice.invoiceNumber);
  doc
    .font('Helvetica-Bold')
    .text(`Invoice Date: `, 45, doc.y + 3, { continued: true })
    .font('Helvetica')
    .text(new Date(order.invoice.generatedAt || order.createdAt).toLocaleDateString('en-IN'));
  doc
    .font('Helvetica-Bold')
    .text(`Order ID: `, 45, doc.y + 3, { continued: true })
    .font('Helvetica')
    .text(order.orderId);
  doc
    .font('Helvetica-Bold')
    .text(`Order Date: `, 45, doc.y + 3, { continued: true })
    .font('Helvetica')
    .text(new Date(order.createdAt).toLocaleDateString('en-IN'));

  // Customer Details (right column)
  doc.font('Helvetica-Bold').text('Billed To:', 310, metaTop);
  doc.font('Helvetica').text(order.customerDetails.name, 310, metaTop + 14);
  doc.text(`${order.customerDetails.email} | ${order.customerDetails.mobile}`, 310);
  doc.text(
    `${order.billingAddress.addressLine}, ${order.billingAddress.city}, ${order.billingAddress.state} - ${order.billingAddress.pinCode}, ${order.billingAddress.country}`,
    310,
    doc.y,
    { width: 240 }
  );

  doc.moveDown(1.5);

  // Shipping & GST Details
  const addrTop = Math.max(doc.y, metaTop + 85);
  doc.font('Helvetica-Bold').text('Shipping Address:', 45, addrTop);
  doc
    .font('Helvetica')
    .text(
      `${order.shippingAddress.addressLine}, ${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.pinCode}, ${order.shippingAddress.country}`,
      45,
      addrTop + 14,
      { width: 240 }
    );

  if (order.gstDetails && order.gstDetails.hasGst) {
    doc.font('Helvetica-Bold').text('Customer GST Details:', 310, addrTop);
    doc.font('Helvetica').text(`Business: ${order.gstDetails.businessName}`, 310, addrTop + 14);
    doc.text(`GSTIN: ${order.gstDetails.gstin}`, 310);
    doc.text(`${order.gstDetails.businessAddress}, ${order.gstDetails.state}`, 310, doc.y, { width: 240 });
  }

  doc.moveDown(2.2);

  // Items Table Header
  const tableTop = doc.y + 10;
  doc.rect(45, tableTop, 505, 22).fill('#111827');
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9);
  doc.text('Product', 52, tableTop + 6, { width: 170 });
  doc.text('Qty', 225, tableTop + 6, { width: 30, align: 'right' });
  doc.text('MRP', 260, tableTop + 6, { width: 65, align: 'right' });
  doc.text('Offer Price', 330, tableTop + 6, { width: 70, align: 'right' });
  doc.text('Tax', 405, tableTop + 6, { width: 60, align: 'right' });
  doc.text('Total', 470, tableTop + 6, { width: 72, align: 'right' });

  let y = tableTop + 28;
  doc.fillColor('#111827').font('Helvetica').fontSize(9);

  for (const item of order.items) {
    const label = `${item.name} (${item.colour} / ${item.size})`;
    doc.text(label, 52, y, { width: 170 });
    doc.text(String(item.quantity), 225, y, { width: 30, align: 'right' });
    doc.text(formatRs(item.mrp), 260, y, { width: 65, align: 'right' });
    doc.text(formatRs(item.offerPrice), 330, y, { width: 70, align: 'right' });
    doc.text(
      item.gstApplicable ? `${item.gstPercentage}% (${formatRs(item.taxAmount)})` : '0%',
      405,
      y,
      { width: 60, align: 'right' }
    );
    doc.text(formatRs(item.itemTotal + (item.taxAmount || 0)), 470, y, { width: 72, align: 'right' });

    y += 24;
    doc.strokeColor('#e5e7eb').lineWidth(0.5).moveTo(45, y - 5).lineTo(550, y - 5).stroke();
  }

  // Totals Summary
  y += 12;
  doc.font('Helvetica').fontSize(10);
  doc.text('Subtotal (Excl. Tax):', 330, y, { width: 130, align: 'right' });
  doc.text(formatRs(order.pricing.subtotal), 465, y, { width: 78, align: 'right' });

  y += 18;
  doc.text('Total GST / Tax:', 330, y, { width: 130, align: 'right' });
  doc.text(formatRs(order.pricing.taxTotal), 465, y, { width: 78, align: 'right' });

  y += 18;
  doc.text('Shipping Charges:', 330, y, { width: 130, align: 'right' });
  doc.text(formatRs(order.pricing.shippingCharges), 465, y, { width: 78, align: 'right' });

  y += 22;
  doc.strokeColor('#111827').lineWidth(1).moveTo(330, y - 4).lineTo(550, y - 4).stroke();
  doc.font('Helvetica-Bold').fontSize(11);
  doc.text('Final Invoice Total:', 330, y, { width: 130, align: 'right' });
  doc.text(formatRs(order.pricing.finalPayable), 465, y, { width: 78, align: 'right' });

  // Footer
  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#6b7280')
    .text('This is a computer-generated invoice and does not require a physical signature.', 45, 760, {
      align: 'center',
      width: 505,
    });

  doc.end();
}

module.exports = { generateInvoicePdf };
