const express = require("express");
const controller = require("../controllers/prediction.controller");

const router = express.Router();

// Modelo y predicciones
router.get("/features", controller.getFeatures);
router.post("/predictions", controller.predict);

// Estado del servicio
router.get("/health", controller.health);
router.get("/ready", controller.ready);

module.exports = router;