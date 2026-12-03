# prediction-service

Microservicio de predicción del consumo eléctrico de un edificio de la UA. Es una de las partes de la Práctica 3 de Sistemas Distribuidos.

Lo que hace es recibir 7 valores (los consumos de los 3 días anteriores y la fecha que se quiere predecir), normalizarlos igual que en el entrenamiento, pasarlos por el modelo que entrené en Kaggle (exportado a ONNX) y devolver la predicción. Cada predicción se guarda en MongoDB.

En el sistema completo quien llama a este servicio es el orquestador, pero mientras tanto lo he probado con Postman.

## Cómo arrancarlo

Hace falta tener Node.js (yo uso la v26) y MongoDB corriendo en local.

```
npm install
copy .env.example .env
node server.js
```

(también se puede arrancar con `npm start`)

Si todo va bien sale:

```
Conexión a la base de datos establecida
Modelo ONNX cargado correctamente
Servidor en http://localhost:3002
```

El `.env` tiene tres variables:

```
PORT=3002
MONGO_URI=mongodb://localhost:27017/prediction
MODEL_VERSION=v1.0
```

`MODEL_VERSION` es la versión del modelo que devuelve `/ready`.

El `.env` no se sube a GitHub (está en el .gitignore), por eso he dejado un `.env.example` con lo mismo.

## Endpoints

He seguido lo que pone en el documento de contratos.

**GET /health** → comprueba que el servicio está encendido.
```json
{ "status": "ok", "service": "prediction-service" }
```

**GET /ready** → comprueba que el modelo está cargado. Si no lo está devuelve 503.
```json
{ "ready": true, "modelVersion": "v1.0" }
```

**GET /features** → devuelve los nombres de las 7 features en el orden en que hay que mandarlas.
```json
{ "features": ["consumo_t", "consumo_t-1", "consumo_t-2", "hora", "dia_semana", "mes", "dia_mes"] }
```

**POST /predictions** → hace la predicción y la guarda en MongoDB. Ejemplo de body (es la fila 20 del dataset, el valor real fue 26,5):
```json
{
  "features": [0.427, 16.86, 1.289, 9, 0, 1, 1],
  "meta": {
    "featureCount": 7,
    "dataId": "6772c1f3e2a0b12345678901",
    "source": "orchestrator",
    "correlationId": "0f8fad5b-d9cb-469f-a165-70867728950e"
  }
}
```
Respuesta (201):
```json
{
  "predictionId": "6b0eb43dad48148fae248c52",
  "prediction": 29.33011817932129,
  "timestamp": "2026-12-01T11:49:17.531Z",
  "latencyMs": 0.2
}
```

Errores:
- 400 si no se mandan 7 números (`Se esperan 7 valores numéricos`) o si `featureCount` no es 7 (`featureCount debe ser 7`).
- 503 si el modelo no está listo.
- 500 si falla otra cosa (el modelo o al guardar en Mongo).

## Cómo está organizado

Al principio lo hice todo en un único `server.js` y luego lo refactoricé siguiendo el PDF de refactorización. La versión original la he dejado en `server_old.js` como pide el PDF:

```
server.js                      -> conecta a Mongo, carga el modelo y arranca el servidor
server_old.js                  -> versión original, todo en un archivo (no se usa)
src/app.js                     -> crea la app de Express y registra las rutas
src/routes/                    -> qué URL va a qué función del controlador
src/controllers/               -> recibe la petición, comprueba los errores, mide la latencia, guarda y responde
src/services/prediction.service.js -> valida, normaliza y ejecuta el modelo (predict) y guarda en Mongo (savePrediction)
src/models/prediction.model.js     -> esquema de Mongoose
modelo/                        -> modelo.onnx y normalizacion.json
```

## Qué se guarda en MongoDB

Base de datos `prediction`, colección `predictions`. Por cada predicción se guarda:

- `dataId`: de qué muestra del acquisition-service sale la predicción
- `features`: los 7 valores sin normalizar
- `featureCount`: 7
- `prediction`: el resultado del modelo
- `latencyMs`: lo que tarda en predecir (medido con `performance.now()`)
- `source`: quién la ha pedido
- `correlationId`: para seguir la petición entre servicios
- `createdAt` y `updatedAt`: las fechas, las pone Mongoose solo

`dataId`, `source` y `correlationId` salen del `meta` de la petición; si no se mandan, no se guardan. Lo del `dataId` sirve para poder saber luego de qué muestra salió cada predicción.

## El modelo

Lo entrené en Kaggle con los CSV del Sprint 1. Es una MLP de 64 → 32 → 1 neuronas (ReLU en las ocultas y Softplus en la salida), con StandardScaler para normalizar y 70/15/15 para train/validación/test. Entrenó las 100 épocas sin que saltara el early stopping.

Resultados en test:

- MSE: 96,82
- MAE: 4,30
- RMSE: 9,84
- R²: 0,74

Comparé Keras con ONNX y la diferencia máxima fue de 0,00003, así que el modelo exportado da lo mismo.

## Cosas que me han pasado

- En la primera prueba usé la primera fila del dataset y la predicción salió 0. No era un fallo del código: el modelo con consumos muy bajos tiende a predecir 0 (se ve también en la gráfica de dispersión de Kaggle). Con una fila con pico salió 29,33 y el real era 26,5.
- npm avisa de que no ejecuta el script de instalación de `onnxruntime-node`. En Windows no hace falta porque el motor para CPU ya viene incluido.
- Después de añadir Mongo, Postman seguía enseñando la respuesta antigua (200) hasta que volví a darle a Send.

## Preguntas de reflexión (refactorización)

**1. Ventajas de usar express.Router()**
Las rutas quedan en su propio archivo y `server.js` solo arranca el servidor. Si hay que añadir más rutas no hace falta tocar lo demás.

**2. Por qué el servicio no usa req y res**
Porque eso es cosa de HTTP. El servicio solo hace la lógica (validar, normalizar, predecir) y así no depende de Express. El que se encarga de la petición y la respuesta es el controlador.

**3. Ventajas de cargar el modelo una sola vez**
Cargarlo es lento. Si se cargara en cada petición cada predicción tardaría mucho más. Así cada predicción tarda pocos milisegundos.

**4. Qué pasa si se predice antes de cargar el modelo**
La sesión estaría vacía y fallaría. Por eso el modelo se carga antes de hacer `app.listen`, y además ahora el servicio responde 503 si no está listo.

**5. Qué habría que cambiar si se usara otro modelo ONNX con las mismas entradas y salidas**
Solo el archivo `modelo.onnx` (y `normalizacion.json` si cambia la normalización). El código no, porque usa `inputNames[0]` y `outputNames[0]` en vez de nombres fijos.

**6. Por qué la refactorización tiene que mantener el comportamiento**
Porque el orquestador depende de que la API responda siempre igual. Lo comprobé con Postman: antes y después de refactorizar la misma petición daba 29,33.