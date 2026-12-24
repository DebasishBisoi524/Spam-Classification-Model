import joblib


def load_pipeline():
    return joblib.load("models/spam_pipeline.joblib")


def predict_message(text, model):
    probability = float(model.predict_proba([text])[0, 1])
    return {
        "prediction": "spam" if probability > 0.5 else "ham",
        "spam_probability": f"{probability: .2%}",
    }
