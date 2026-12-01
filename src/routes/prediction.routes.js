const express = require("express");
const controller = require("../controllers/prediction.controller");

const router = express.Router();

// Estado del servicio
router.get("/health", controller.health);
router.get("/ready", controller.ready);

// Características y predicciones
router.get("/features", controller.getFeatures);
router.post("/predictions", controller.predict);

module.exports = router;