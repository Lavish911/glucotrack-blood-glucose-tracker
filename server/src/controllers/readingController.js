const readingService = require('../services/readingService');

async function create(req, res) {
  const reading = await readingService.createReading(req.user.id, req.body);

  res.status(201).json({
    success: true,
    message: 'Reading created successfully',
    reading,
  });
}

async function list(req, res) {
  const readings = await readingService.listReadings(req.user.id, req.query);

  res.status(200).json({
    success: true,
    readings,
  });
}

async function getById(req, res) {
  const reading = await readingService.getReadingById(req.user.id, req.params.id);

  res.status(200).json({
    success: true,
    reading,
  });
}

async function update(req, res) {
  const reading = await readingService.updateReading(req.user.id, req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: 'Reading updated successfully',
    reading,
  });
}

async function remove(req, res) {
  await readingService.deleteReading(req.user.id, req.params.id);

  res.status(204).send();
}

module.exports = {
  create,
  list,
  getById,
  update,
  remove,
};
