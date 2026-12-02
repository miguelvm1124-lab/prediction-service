'use strict';

const predictionService = require("../services/prediction.service");

const MODEL_VERSION = process.env.MODEL_VERSION || "v1.0";

// Comprobar que el servicio está en funcionamiento
function health(req, res) {
    res.json({
        status: "ok",
        service: "prediction-service"
    });
}

// Comprobar que el modelo ONNX está cargado y listo
function ready(req, res) {
    if (predictionService.isModelReady()) {
        return res.status(200).json({
            ready: true,
            modelVersion: MODEL_VERSION
        });
    }

    res.status(503).json({
        ready: false,
        modelVersion: MODEL_VERSION,
        message: "Model is not ready"
    });
}

// Consultar características
function getFeatures(req, res) {
    res.json({
        features: predictionService.getFeatures()
    });
}

// Procesar petición de predicción
async function predict(req, res) {

    // 503 si el modelo no está listo
    if (!predictionService.isModelReady()) {
        return res.status(503).json({
            error: "Model is not ready"
        });
    }

    try {
        const { features, meta } = req.body || {};

        // featureCount debe ser 7 (contrato)
        if (meta && meta.featureCount !== undefined && meta.featureCount !== 7) {
            return res.status(400).json({
                error: "featureCount debe ser 7"
            });
        }

        const guardada = await predictionService.predict(features, meta || {});

        res.status(201).json({
            predictionId: guardada._id,
            prediction: guardada.prediction,
            timestamp: guardada.createdAt,
            latencyMs: guardada.latencyMs
        });

    } catch (error) {
        console.error(error);

        res.status(error.status || 500).json({
            error: error.status === 400
                ? error.message
                : "Error al ejecutar la predicción"
        });
    }
}

module.exports = {
    health,
    ready,
    getFeatures,
    predict
};