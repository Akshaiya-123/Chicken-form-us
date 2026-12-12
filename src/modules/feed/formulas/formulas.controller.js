const asyncHandler = require('../../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../../utils/apiResponse');
const formulasService = require('./formulas.service');

const createFormula = asyncHandler(async (req, res) => {
  const data = await formulasService.createFormula(req.body, req.user, req);
  return sendCreated(res, 'Feed formula created', data);
});

const getFormulas = asyncHandler(async (req, res) => {
  const result = await formulasService.listFormulas(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Feed formulas fetched', data: result.items, meta: result.meta });
});

const getFormula = asyncHandler(async (req, res) => {
  const data = await formulasService.getFormulaById(req.params.id);
  return sendSuccess(res, { message: 'Feed formula fetched', data });
});

const getPrefill = asyncHandler(async (req, res) => {
  const data = await formulasService.getPrefillTemplateFromFormula(req.params.id);
  return sendSuccess(res, { message: 'Formula prefill template fetched', data });
});

module.exports = {
  createFormula,
  getFormulas,
  getFormula,
  getPrefill,
};
