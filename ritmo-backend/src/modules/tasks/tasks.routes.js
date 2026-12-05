const express = require('express');
const {
	validateCreateTask,
	validateUpdateTask,
	validateTaskStatus,
	validateTaskDayParam,
} = require('./tasks.validator');
const tasksController = require('./tasks.controller');
const { verifyToken } = require('../../middlewares/auth.middleware');
const { validateIdParam } = require('../../middlewares/id-param.middleware');

const router = express.Router();

router.param('id', validateIdParam);

router.post('/', verifyToken, validateCreateTask, tasksController.create);
router.get('/', verifyToken, tasksController.getTasks);
router.get('/:id', verifyToken, tasksController.getTaskById);
router.put('/:id', verifyToken, validateUpdateTask, tasksController.updateTask);
router.patch('/:id/status', verifyToken, validateTaskStatus, tasksController.changeStatus);
router.put('/:id/days/:date', verifyToken, validateTaskDayParam, tasksController.checkTaskDay);
router.delete('/:id/days/:date', verifyToken, validateTaskDayParam, tasksController.uncheckTaskDay);
router.delete('/:id', verifyToken, tasksController.deleteTask);

module.exports = router;