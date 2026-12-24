# SMS Spam Classifier

A Machine Learning project that classifies SMS messages as **Spam** or **Ham (Legitimate Messages)** using Natural Language Processing (NLP) and FastAPI.

The project uses a scikit-learn pipeline integrating spaCy, TF-IDF vectorization and Multinomial Naive Bayes.

## Technologies Used

- Python
- Pandas
- Scikit-learn
- spaCy
- FastAPI
- Pydantic
- Joblib
- Uvicorn

## Dataset

[SMS Spam Collection Dataset – Kaggle](https://www.kaggle.com/datasets/uciml/sms-spam-collection-dataset)

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/DebasishBisoi524/Spam-Classification-Model.git
cd Spam-Classification-Model
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

### 3. Activate the virtual environment

```powershell
.\.venv\Scripts\Activate.ps1
```

### 4. Install dependencies

```bash
pip install pandas scikit-learn spacy joblib "fastapi[standard]" pydantic
python -m spacy download en_core_web_sm
```

## Model Training

Place `spam.csv` inside `data/raw/` and run:

```bash
python -m src.train
```

The training script performs:

- Data validation and duplicate removal
- Text preprocessing and lemmatization
- Stratified train-test splitting
- TF-IDF vectorization
- Multinomial Naive Bayes training
- Model evaluation and serialization

### Generated Files

| File | Description |
|---|---|
| `data/processed/spam_processed.csv` | Processed dataset |
| `models/spam_pipeline.joblib` | Trained ML pipeline |

## Model Performance

| Metric | Score |
|---|---:|
| Accuracy | 97.3% |
| Spam Precision | 98.1% |
| Spam Recall | 79.7% |
| Spam F1 Score | 87.9% |

## Run FastAPI

```bash
python -m uvicorn api.main:app --reload
```

Swagger UI: http://127.0.0.1:8000/docs

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Welcome message |
| GET | `/health` | API health check |
| POST | `/predict` | Predict SMS classification |

### Example Request

```json
{
    "text": "Congratulations! Claim your free prize now."
}
```

### Example Response

```json
{
    "prediction": "spam",
    "spam_probability": "97.47%"
}
```

## Project Structure

```text
Spam-Classification-Model/
├── api/
│   ├── routers/
│   │   ├── health.py
│   │   └── predict.py
│   ├── main.py
│   └── schemas.py
├── data/
│   ├── raw/
│   └── processed/
├── models/
│   └── spam_pipeline.joblib
├── src/
│   ├── validation.py
│   ├── preprocessing.py
│   ├── train.py
│   ├── evaluate.py
│   └── predict.py
├── Spam.ipynb
└── README.md
```

## Author

**Debasish Bisoi**

GitHub: [DebasishBisoi524](https://github.com/DebasishBisoi524)