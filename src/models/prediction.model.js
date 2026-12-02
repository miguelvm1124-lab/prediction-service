'use strict';
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Esquema de una predicción almacenada
const PredictionSchema = new Schema(
    {
        // Trazabilidad: ID del dato origen (meta.dataId)
        dataId: { type: String, default: null },

        // Features usadas para la predicción (sin normalizar)
        features: { type: [Number], required: true },

        // Resultado del modelo
        prediction: { type: Number, required: true },

        // Metadatos
        featureCount: { type: Number, required: true },
        source: { type: String, default: "unknown" },
        correlationId: { type: String, default: null },

        // Información técnica
        latencyMs: { type: Number, required: true },
        modelName: { type: String, default: "modelo.onnx" }
    },
    {
        // Añade automáticamente createdAt y updatedAt
        timestamps: true
    }
);

module.exports = mongoose.model("Prediction", PredictionSchema);