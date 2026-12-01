const mongoose = require("mongoose");

// Esquema de cada predicción almacenada
const predictionSchema = new mongoose.Schema({
  // Vector de características recibido (sin normalizar)
  features: {
    type: [Number],
    required: true,
    validate: {
      validator: values =>
        values.length === 7 && values.every(Number.isFinite),
      message: "Expected seven finite numeric features"
    }
  },

  // Resultado del modelo
  prediction: {
    type: Number,
    required: true
  },

  // Metadatos enviados por el orquestador
  featureCount: {
    type: Number,
    required: true
  },
  dataId: {
    type: String,
    default: null
  },
  source: {
    type: String,
    default: null
  },
  correlationId: {
    type: String,
    default: null
  },

  // Información de la ejecución
  modelVersion: {
    type: String,
    required: true
  },
  latencyMs: {
    type: Number,
    required: true
  }
}, {
  timestamps: true,
  collection: "predictions"
});

module.exports = mongoose.model("Prediction", predictionSchema);