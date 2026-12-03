const predictionService = require("../services/prediction.service");

const MODEL_VERSION = process.env.MODEL_VERSION || "v1.0";

// Comprobar que el servicio está encendido
function health(req, res) {
    res.json({
        status: "ok",
        service: "prediction-service"
    });
}

// Comprobar que el modelo está cargado y se puede predecir
function ready(req, res) {
    if (predictionService.isModelReady()) {
        return res.json({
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
    // Si el modelo no está cargado no se puede predecir
    if (!predictionService.isModelReady()) {
        return res.status(503).json({
            error: "Model is not ready"
        });
    }

    try {
        const { features, meta = {} } = req.body || {};

        // El contrato exige featureCount = 7
        if (meta.featureCount !== undefined && meta.featureCount !== 7) {
            return res.status(400).json({
                error: "featureCount debe ser 7"
            });
        }

        // Hacer la predicción midiendo lo que tarda
        const inicio = performance.now();
        const prediccion = await predictionService.predict(features);
        const latencyMs = Number((performance.now() - inicio).toFixed(2));

        // Guardar la predicción con sus metadatos
        const guardada = await predictionService.savePrediction({
            dataId: meta.dataId,
            features: features,
            featureCount: features.length,
            prediction: prediccion,
            latencyMs: latencyMs,
            source: meta.source,
            correlationId: meta.correlationId
        });

        // Respuesta según el contrato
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