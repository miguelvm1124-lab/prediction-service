// ============================================================
// prediction-service · versión inicial (todo en un archivo)
// Carga el modelo ONNX y ofrece:
//   GET  /features     -> nombres de las 7 características
//   POST /predictions  -> predicción de consumo eléctrico
// ============================================================

const express = require("express");
const ort = require("onnxruntime-node");
const path = require("path");
const fs = require("fs");

const PORT = 3002;

// Rutas de los archivos del modelo
const modelPath = path.join(__dirname, "modelo", "modelo.onnx");
const normPath = path.join(__dirname, "modelo", "normalizacion.json");

// Parámetros de normalización calculados en Kaggle (StandardScaler)
const norm = JSON.parse(fs.readFileSync(normPath, "utf8"));

// Sesión de ONNX Runtime (se crea al arrancar)
let session;

const app = express();

// Middleware para interpretar peticiones JSON
app.use(express.json());

// ------------------------------------------------------------
// GET /features -> devuelve el orden de las características
// ------------------------------------------------------------
app.get("/features", (req, res) => {
  res.json({ features: norm.features });
});

// ------------------------------------------------------------
// POST /predictions -> valida, normaliza y ejecuta el modelo
// ------------------------------------------------------------
app.post("/predictions", async (req, res) => {
  try {
    const { features } = req.body || {};

    // 1. Validar: array de 7 números finitos
    if (
      !Array.isArray(features) ||
      features.length !== norm.mean.length ||
      !features.every(v => typeof v === "number" && Number.isFinite(v))
    ) {
      return res.status(400).json({
        error: `Se esperan ${norm.mean.length} valores numéricos`
      });
    }

    // 2. Normalizar: (valor - media) / desviación
    const datos = features.map((valor, i) =>
      (valor - norm.mean[i]) / norm.scale[i]
    );

    // 3. Construir el tensor de entrada [1, 7]
    const tensor = new ort.Tensor(
      "float32",
      Float32Array.from(datos),
      [1, datos.length]
    );

    // 4. Ejecutar la inferencia
    const resultado = await session.run({
      [session.inputNames[0]]: tensor
    });

    // 5. Devolver el consumo predicho
    const prediccion = resultado[session.outputNames[0]].data[0];

    res.json({ prediction: prediccion });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error al ejecutar la predicción" });
  }
});

// ------------------------------------------------------------
// Arranque: primero el modelo, después el servidor HTTP
// ------------------------------------------------------------
async function iniciar() {
  session = await ort.InferenceSession.create(modelPath);
  console.log("Modelo ONNX cargado correctamente");
  console.log("Entradas:", session.inputNames, "Salidas:", session.outputNames);

  app.listen(PORT, () => {
    console.log(`Servidor en http://localhost:${PORT}`);
  });
}

iniciar().catch(error => {
  console.error("Error al iniciar el servidor:", error);
  process.exit(1);
});