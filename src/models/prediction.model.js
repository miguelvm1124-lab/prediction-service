'use strict';
const mongoose = require("mongoose");
const Schema = mongoose.Schema;

// Esquema de una predicción guardada en MongoDB
const PredictionSchema = new Schema({
    // Muestra de la que sale la predicción (meta.dataId)
    dataId: { type: String },

    // Las 7 features sin normalizar
    features: { type: [Number], required: true },
    featureCount: { type: Number, required: true },

    // Resultado del modelo y lo que ha tardado
    prediction: { type: Number, required: true },
    latencyMs: { type: Number, required: true },

    // Quién la ha pedido y para seguir la petición entre servicios
    source: { type: String },
    correlationId: { type: String }
}, {
    // createdAt y updatedAt automáticos
    timestamps: true
});

module.exports = mongoose.model("Prediction", PredictionSchema);