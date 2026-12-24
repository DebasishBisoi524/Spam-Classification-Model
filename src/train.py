import joblib
import pandas as pd
from pathlib import Path

from .validation import prepare_dataset
from sklearn.pipeline import Pipeline
from .preprocessing import text_pipeline
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from .evaluate import evaluate_model



def train():

    # Load dataset
    df = pd.read_csv("data/raw/spam.csv", encoding="latin-1", dtype=str)

    # Validate Dataset
    df = prepare_dataset(df)

    # Extract features and target
    X = df["text"]
    y = df["target"].map({"ham": 0, "spam": 1})

    # Train-Test split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # Pipeline
    model = Pipeline(
        [("preprocess", text_pipeline), ("classifier", MultinomialNB())]
    )

    # Train the complete pipeline
    model.fit(X_train, y_train)

    # 6. Save processed dataset
    df['transformed_text'] = text_pipeline.named_steps['clean'].transform(X)
    df['target'] = y

    Path('data/processed').mkdir(parents=True, exist_ok=True)
    df.to_csv('data/processed/spam_processed.csv', index=False)

    # Evaluate the model
    evaluate_model(model, X_test, y_test)

    # Save the complete pipeline
    joblib.dump(model, "models/spam_pipeline.joblib")


if __name__ == "__main__":
    train()
