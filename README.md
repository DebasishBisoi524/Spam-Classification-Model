# SpamCheck · SMS Spam Classifier

Paste an SMS into a browser or send it to a FastAPI endpoint to classify it as **spam** or **ham** (a legitimate message). SpamCheck shows the model’s estimated probability of spam as a percentage.

| Example | SMS | Prediction | Spam probability |
| - | - | - | -: |
| Prize alert | Congratulations! Claim your free prize now. | Spam | 97.47% |
| Delivery | Your parcel is out for delivery. It should arrive by 5 pm today. | Ham | 41.61% |
| Personal | Are we meeting at 6 today? | Ham | 1.95% |

The browser interface uses plain HTML, CSS and JavaScript. FastAPI validates each request with Pydantic and runs the same scikit-learn pipeline used during training.

## Run locally

### 1. Clone the repository and create a virtual environment

The reference run used Python 3.12. Run the remaining commands from the project root.

```bash
git clone https://github.com/DebasishBisoi524/Spam-Classification-Model.git
cd Spam-Classification-Model
python -m venv .venv
```

| Shell | Activation command |
| - | - |
| Windows PowerShell | `.\.venv\Scripts\Activate.ps1` |
| Windows Command Prompt | `.venv\Scripts\activate.bat` |
| macOS or Linux | `source .venv/bin/activate` |

### 2. Install dependencies and train the model

The requirements file includes spaCy’s English model. The training script reads the [SMS Spam Collection](https://www.kaggle.com/datasets/uciml/sms-spam-collection-dataset) from `data/raw/spam.csv`.

```bash
python -m pip install -r requirements.txt
python -c "from pathlib import Path; Path('models').mkdir(exist_ok=True)"
python -m src.train
```

Training prints a classification report and generates two files locally. Git ignores both, so train once after cloning.

| Generated file | Contents |
| - | - |
| `data/processed/spam_processed.csv` | Original `text`, cleaned `transformed_text` and numeric `target` (0 for ham, 1 for spam) |
| `models/spam_pipeline.joblib` | Text cleaner, fitted TF-IDF vectorizer and trained classifier |

### 3. Start the server

```bash
python -m uvicorn api.main:app --reload
```

Open [**SpamCheck**](http://127.0.0.1:8000/ui/). FastAPI serves the page and the prediction endpoint together. Opening the HTML file directly bypasses the server.

## Check a message

1. Paste a message or choose **Prize alert**, **Delivery** or **Personal**.

2. Select **Check message** or press **Ctrl + Enter** (**Cmd + Enter** on macOS).

3. Read the predicted label and the circular probability gauge. The percentage always refers to spam, including when the label is ham.

4. Edit the message to dismiss the previous result or select **Clear** to start over.

The page sends text to the FastAPI server when you submit it. Remove personal details and verification codes before checking a message.

## API reference

| Method | Path | Purpose |
| - | - | - |
| GET | [`/ui/`](http://127.0.0.1:8000/ui/) | Open the responsive browser interface |
| GET | [`/docs`](http://127.0.0.1:8000/docs) | Try requests in Swagger UI |
| GET | `/` | Return the welcome message |
| GET | `/health` | Check that the API is running |
| POST | `/predict` | Classify one SMS |

Send JSON to `http://127.0.0.1:8000/predict` with `Content-Type: application/json`.

```json
{
  "text": "Congratulations! Claim your free prize now."
}
```

**Example response · HTTP 200**

```json
{
  "prediction": "spam",
  "spam_probability": " 97.47%"
}
```

The frontend trims whitespace from the percentage string. The classifier uses the unrounded probability and predicts spam when it exceeds 50%.

| Status | What to check |
| - | - |
| 422 | Send only the required `text` field. It must be a string containing 1–5,000 characters after trimming. |
| 503 | Check that the saved pipeline exists. Run `python -m src.train` from the project root if it is missing. |
| 500 | Check the server logs for a prediction error. |

The first prediction loads the pipeline and caches it per worker. Restart the server after retraining. A successful health check confirms the server is running but does not load the model.

## Training and evaluation

The training script reads 5,572 records, rejoins message fragments from extra columns, trims whitespace and removes duplicates. The resulting dataset contains **4,516 ham messages and 642 spam messages**.

1. Split the messages into 80% training and 20% testing data using stratification and `random_state=42`.

2. Normalize the text, retain digits and use spaCy to lemmatize words and remove stopwords. If filtering removes every token, keep the normalized text so short replies such as `OK` survive.

3. Fit TF-IDF on the training messages only, using up to 2,000 features.

4. Train Multinomial Naive Bayes and evaluate it on 1,032 held-out messages.

| Accuracy | Spam precision | Spam recall | Spam F1 |
| -: | -: | -: | -: |
| 97.3% | 98.1% | 79.7% | 87.9% |

On this split the classifier detected 102 of 128 spam messages and flagged 2 of 904 legitimate messages incorrectly. It missed 26 spam messages. A low spam score cannot confirm that a message is safe. The English preprocessing rules may discard useful text in other scripts.

## Project structure

| Path | Responsibility |
| - | - |
| `static/index.html` | Browser interface, styling and calls to `/predict` |
| `api/main.py` | Create the FastAPI app, register routers and serve `/ui/` |
| `api/router/predict.py` | Cache the model and handle prediction requests |
| `api/router/health.py` | Respond to health checks |
| `api/schemas.py` | Define Pydantic schemas |
| `src/validation.py` | Validate labels and prepare the dataset |
| `src/preprocessing.py` | Clean messages and build the TF-IDF pipeline |
| `src/train.py` | Train the model and export the processed CSV and pipeline |
| `src/evaluate.py` | Generate the classification report |
| `src/predict.py` | Load the pipeline and format predictions |

## Author and credits

[**Debasish Bisoi**](https://github.com/DebasishBisoi524)

The frontend in `static/index.html` was generated with ChatGPT.
