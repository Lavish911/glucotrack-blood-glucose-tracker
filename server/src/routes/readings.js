const express = require('express');
const authenticate = require('../middleware/authMiddleware');
const readingController = require('../controllers/readingController');

const router = express.Router();

router.use(authenticate);

router.post('/', readingController.create);
router.get('/', readingController.list);
router.get('/:id', readingController.getById);
router.patch('/:id', readingController.update);
router.delete('/:id', readingController.remove);

module.exports = router;
