const Prediction = require("../models/prediction.model");

// Guardar una predicción en MongoDB
async function savePrediction(data) {
  const documento = await Prediction.create(data);
  return documento;
}

module.exports = {
  savePrediction
};