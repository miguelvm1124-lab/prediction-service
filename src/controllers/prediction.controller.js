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

// GET /features -> nombres de las características
function getFeatures(req, res) {
  res.json({
    features: predictionService.getFeatures()
  });
}

// POST /predictions -> predecir y guardar en MongoDB
async function predict(req, res) {
  // 503 si el modelo no está listo
  if (!predictionService.isReady()) {
    return res.status(503).json({
      error: "Model is not ready"
    });
  }

  try {
    const { features, meta = {} } = req.body || {};

    // 1-4. Validar, normalizar y ejecutar el modelo (midiendo el tiempo)
    const inicio = Date.now();
    const prediccion = await predictionService.predict(features);
    const latencyMs = Date.now() - inicio;

    // 5. Guardar el resultado en MongoDB
    const documento = await storageService.savePrediction({
      features,
      prediction: prediccion,
      dataId: meta.dataId ?? null,
      source: meta.source ?? null,
      correlationId: meta.correlationId ?? null,
      modelVersion: predictionService.getModelVersion(),
      latencyMs
    });

    // 6. Responder según el contrato
    res.status(201).json({
      predictionId: documento._id,
      prediction: documento.prediction,
      timestamp: documento.createdAt,
      latencyMs: documento.latencyMs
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