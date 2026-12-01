const predictionService = require("../services/prediction.service");
const storageService = require("../services/storage.service");

// GET /health -> el servicio está en funcionamiento
function health(req, res) {
    res.status(200).json({
        status: "ok",
        service: "prediction-service"
    });
}

// GET /ready -> el modelo está cargado y se puede predecir
function ready(req, res) {
    const modelVersion = predictionService.getModelVersion();

    if (!predictionService.isReady()) {
        return res.status(503).json({
            ready: false,
            modelVersion,
            message: "Model is not ready"
        });
    }

    res.status(200).json({
        ready: true,
        modelVersion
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
    if (!predictionService.isReady()) {
        return res.status(503).json({
            error: "Model is not ready"
        });
    }

    try {
        const { features, meta = {} } = req.body || {};

        // featureCount debe ser 7 (contrato)
        if (meta.featureCount !== undefined && meta.featureCount !== 7) {
            return res.status(400).json({
                error: "featureCount debe ser 7"
            });
        }

        const {prediction, latencyMs} =
                await predictionService.predict(features);

        // Guardar el resultado en MongoDB
        const documento = await storageService.savePrediction({
            dataId: meta.dataId ?? null,
            features,
            prediction,
            featureCount: meta.featureCount ?? features.length,
            source: meta.source ?? null,
            correlationId: meta.correlationId ?? null,
            latencyMs
        });

        res.status(201).json({
            predictionId: documento._id,
            prediction: prediction,
            timestamp: documento.createdAt,
            latencyMs: latencyMs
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