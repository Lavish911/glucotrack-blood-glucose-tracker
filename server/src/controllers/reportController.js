const reportService = require('../services/reportService');

async function daily(req, res) {
  const report = await reportService.getDailyReport(req.user.id, req.query);

  res.status(200).json({
    success: true,
    ...report,
  });
}

async function monthToDate(req, res) {
  const report = await reportService.getMonthToDateReport(req.user.id, req.query);

  res.status(200).json({
    success: true,
    ...report,
  });
}

async function previousMonth(req, res) {
  const report = await reportService.getPreviousMonthReport(req.user.id, req.query);

  res.status(200).json({
    success: true,
    ...report,
  });
}

module.exports = {
  daily,
  monthToDate,
  previousMonth,
};
