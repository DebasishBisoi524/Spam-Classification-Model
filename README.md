# SpamCheck · SMS Spam Classifier

Paste an SMS into the browser or send it to FastAPI to classify it as **spam** or **ham** (a legitimate message). The percentage always estimates the probability of **spam**, even when the predicted label is ham.

| Example | SMS | Prediction | Spam probability |
| --- | --- | --- | ---: |
| Prize alert | Congratulations! Claim your free prize now. | Spam | 97.47% |
| Delivery | Your parcel is out for delivery. It should arrive by 5 pm today. | Ham | 41.61% |
| Personal | Are we meeting at 6 today? | Ham | 1.95% |

These examples come from the reference run. The browser displays the response from your trained model. A low score cannot guarantee that a message is safe.

## Christmas interface

The responsive frontend uses HTML, CSS, JavaScript and Three.js. FastAPI validates requests with Pydantic and runs the scikit-learn pipeline saved during training.

- **Interactive snow** — Move your pointer across the sky to scatter flakes. Click or tap for a burst of ice crystals. Choose **Off**, **Light**, **Steady** or **Heavy** from the Snowfall menu.
- **3D envelope** — Drag to rotate, tap to spin or use the arrow keys when the model has focus. Press **Home** to reset the view. The letter wears a Santa hat and the shield changes with the prediction.
- **Motion controls** — Pause the snow, ornaments and envelope together. Animation starts paused when the device requests reduced motion.
- **Offline preview** — Three.js, fonts and artwork are bundled locally. Browsers without WebGL 2 use Canvas 2D snow and a rendered envelope. Message classification requires the running API.

## Run locally

### 1. Clone the repository and create a virtual environment

The reference run used Python 3.12. Run the commands from the project root after cloning.

```bash
git clone https://github.com/DebasishBisoi524/Spam-Classification-Model.git
cd Spam-Classification-Model
python -m venv .venv
```

| Shell | Activation command |
| --- | --- |
| Windows PowerShell | `.\.venv\Scripts\Activate.ps1` |
| Windows Command Prompt | `.venv\Scripts\activate.bat` |
| macOS or Linux | `source .venv/bin/activate` |

If you downloaded the Christmas frontend separately, copy its `static/` directory and root `README.md` into the cloned project. Keep the subfolders under `static/` together. No npm installation or frontend build is required.

### 2. Install dependencies and train the model

The requirements include spaCy’s English model. Make sure the [SMS Spam Collection](https://www.kaggle.com/datasets/uciml/sms-spam-collection-dataset) is available at `data/raw/spam.csv`.

```bash
python -m pip install -r requirements.txt
python -c "from pathlib import Path; Path('models').mkdir(exist_ok=True); Path('data/processed').mkdir(parents=True, exist_ok=True)"
python -m src.train
```

Training prints a classification report and writes two files that Git ignores. Train once after cloning.

| Generated file | Contents |
| --- | --- |
| `data/processed/spam_processed.csv` | Original `text`, cleaned `transformed_text` and numeric `target` (0 for ham, 1 for spam) |
| `models/spam_pipeline.joblib` | Text cleaner, fitted TF-IDF vectorizer and trained classifier |

### 3. Start FastAPI

With the virtual environment active, run the development server.

```bash
python -m uvicorn api.main:app --reload
```

If you use uv and the FastAPI CLI, you can also run `uv run fastapi dev api/main.py`.

Open [SpamCheck](http://127.0.0.1:8000/ui/). FastAPI serves the contents of `static/` under `/ui/`. Opening `static/index.html` directly lets you preview the animation only.

## Check a message

1. Paste a message or choose **Prize alert**, **Delivery** or **Personal**.
2. Select **Check message** or press **Ctrl + Enter** (**Cmd + Enter** on macOS).
3. Read the predicted label, percentage and spam probability bar. A green check indicates likely ham. A red warning indicates likely spam.
4. Edit the message to dismiss the result or cancel a pending request. Select **Clear** to start over.

The page sends your text to the FastAPI server on submission. Remove personal details and verification codes first.

## API reference

| Method | Path | Purpose |
| --- | --- | --- |
| GET | [`/ui/`](http://127.0.0.1:8000/ui/) | Open the browser interface |
| GET | [`/docs`](http://127.0.0.1:8000/docs) | Try requests in Swagger UI |
| GET | `/` | Return the welcome message |
| GET | `/health` | Check that the API is running |
| POST | `/predict` | Classify one SMS |

### Example request

Send JSON to `http://127.0.0.1:8000/predict` with `Content-Type: application/json`.

```json
{
  "text": "Congratulations! Claim your free prize now."
}
```

### Example response · HTTP 200

```json
{
  "prediction": "spam",
  "spam_probability": " 97.47%"
}
```

The frontend trims whitespace from the percentage string. The classifier predicts spam when the unrounded probability exceeds 50%.

| Status | What to check |
| --- | --- |
| 422 | Send only the required `text` field. It must contain a string of 1–5,000 characters after trimming. |
| 503 | Check that the saved pipeline exists. Run `python -m src.train` if it is missing. |
| 500 | Check the server logs for a prediction error. |

The first prediction loads and caches the pipeline per worker. Restart the server after retraining. A successful health check confirms the server is running. It does not load the model.

## Training and evaluation

The reference run started with 5,572 records. After rejoining message fragments from extra columns, trimming whitespace and removing duplicates, the dataset contained **4,516 ham messages and 642 spam messages**.

1. Split the messages into 80% training and 20% test data using stratification and `random_state=42`.
2. Normalize the text, retain digits and use spaCy to lemmatize words and remove stopwords. If filtering removes every token, keep the normalized text so short replies such as `OK` survive.
3. Fit TF-IDF on the training messages only, using up to 2,000 features.
4. Train Multinomial Naive Bayes and evaluate it on 1,032 held-out messages.

| Accuracy | Spam precision | Spam recall | Spam F1 |
| ---: | ---: | ---: | ---: |
| 97.3% | 98.1% | 79.7% | 87.9% |

The classifier detected 102 of 128 spam messages, missed 26 and incorrectly flagged 2 of 904 legitimate messages. The English preprocessing rules may discard useful text in other scripts.

## Project structure

| Path | Responsibility |
| --- | --- |
| `static/index.html` | Page structure, example messages and controls |
| `static/css/styles.css` | Responsive layout, form and result styles |
| `static/css/christmas.css` | Night sky, ornaments and snowfall menu |
| `static/js/app.js` | Input validation, clipboard, requests and results |
| `static/js/scene.js` | Three.js envelope, Santa hat, shield and rotation controls |
| `static/js/snow.js` | Particle rendering, pointer interaction, intensity and Canvas fallback |
| `static/js/landscape.js` | Snowbanks, trees, stars and lights |
| `static/assets/` | Local fonts, licenses, ornaments and fallback artwork |
| `static/vendor/` | Three.js browser bundle and MIT license |
| `api/main.py` | Create the app, register routers and serve the UI |
| `api/router/predict.py` | Cache the model and handle predictions |
| `api/router/health.py` | Respond to health checks |
| `api/schemas.py` | Define Pydantic schemas |
| `src/validation.py` | Validate labels and prepare the dataset |
| `src/preprocessing.py` | Clean messages and build the TF-IDF pipeline |
| `src/train.py` | Train the model and export the CSV and pipeline |
| `src/evaluate.py` | Generate the classification report |
| `src/predict.py` | Load the pipeline and format predictions |

## Author and credits

[**Debasish Bisoi**](https://github.com/DebasishBisoi524)

The frontend was created with ChatGPT. The 3D scene and snowfall use [Three.js](https://threejs.org/). [particlesGL](https://github.com/naughtyduk/particlesGL) inspired the pointer interaction. The snow implementation is independent and includes no particlesGL code.
