const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const reportsService = require('./reports.service');
const { generateExcelBuffer, generatePdfBuffer } = require('./export.service');

const respondWithReport = async (res, reportData, exportFormat, filenameBase) => {
  if (exportFormat === 'xlsx') {
    const buffer = await generateExcelBuffer(reportData);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.xlsx"`);
    return res.send(buffer);
  }

  if (exportFormat === 'pdf') {
    const buffer = await generatePdfBuffer(reportData);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.pdf"`);
    return res.send(buffer);
  }

  return sendSuccess(res, {
    message: `${reportData.title} generated`,
    data: reportData,
  });
};

const getPoultryReport = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const reportData = await reportsService.getPoultryReport(query);
  return respondWithReport(
    res,
    reportData,
    query.exportFormat || 'json',
    `poultry-${query.reportType || 'report'}`
  );
});

const getFeedReport = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const reportData = await reportsService.getFeedReport(query);
  return respondWithReport(
    res,
    reportData,
    query.exportFormat || 'json',
    `feed-${query.reportType || 'report'}`
  );
});

module.exports = {
  getPoultryReport,
  getFeedReport,
};
