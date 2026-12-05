const asyncHandler = require('../utils/asyncHandler');
const tableService = require('../services/tableService');

const listTables = asyncHandler(async (req, res) => {
  const data = await tableService.listTables(req.tenantId);
  res.json({ success: true, data });
});

const createTable = asyncHandler(async (req, res) => {
  const data = await tableService.createTable(req.tenantId, req.body, req.user.id);
  res.status(201).json({ success: true, data, message: 'Table and QR code generated' });
});

const updateTable = asyncHandler(async (req, res) => {
  const data = await tableService.updateTable(req.tenantId, req.params.id, req.body, req.user.id);
  res.json({ success: true, data, message: 'Table updated' });
});

const updateTableStatus = asyncHandler(async (req, res) => {
  const data = await tableService.updateTableStatus(req.tenantId, req.params.id, req.body.status, req.user.id);
  res.json({ success: true, data, message: 'Table status updated' });
});

const deleteTable = asyncHandler(async (req, res) => {
  await tableService.deleteTable(req.tenantId, req.params.id, req.user.id);
  res.json({ success: true, message: 'Table deleted' });
});

const regenerateQr = asyncHandler(async (req, res) => {
  const data = await tableService.regenerateQrToken(req.tenantId, req.params.id, req.user.id);
  res.json({ success: true, data, message: 'New QR code generated and previous token revoked' });
});

const downloadQrPng = asyncHandler(async (req, res) => {
  const { buffer, tableNumber } = await tableService.getQrPngBuffer(req.tenantId, req.params.id);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `attachment; filename="table-${tableNumber}-qr.png"`);
  res.send(buffer);
});

const downloadQrPdf = asyncHandler(async (req, res) => {
  const { buffer, tableNumber } = await tableService.getQrPdfBuffer(req.tenantId, req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="table-${tableNumber}-qr.pdf"`);
  res.send(buffer);
});

module.exports = {
  listTables,
  createTable,
  updateTable,
  updateTableStatus,
  deleteTable,
  regenerateQr,
  downloadQrPng,
  downloadQrPdf
};
