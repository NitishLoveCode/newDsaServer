'use strict'

const express = require('express');
const codeController = require("../controllers/codeController");
const {runCodeLimiter} = require("../middleware/rateLimiter");
const {runCodeSchema, validator} = require("../middleware/vilidator")


const router = express.Router();

router.post('/run-code', runCodeLimiter, validator(runCodeSchema), codeController.runCode);
router.get('/runtimes', codeController.listRuntimes)


module.exports = router










