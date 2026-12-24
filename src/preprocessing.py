import spacy
import pandas as pd
from sklearn.pipeline import Pipeline
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.feature_extraction.text import TfidfVectorizer

nlp = spacy.load("en_core_web_sm", disable=["parser", "ner"])


class TextPreprocessor(TransformerMixin, BaseEstimator):
    def __init__(self, min_length=3):
        self.min_length = min_length

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        X = pd.Series(X).copy()
        X = X.str.lower()
        X = X.str.replace(r"[^a-z0-9]+", " ", regex=True)

        cleaned = []

        for doc in nlp.pipe(X):
            words = [
                token.lemma_
                for token in doc
                if not token.is_stop and len(token.lemma_) >= self.min_length
            ]
            cleaned.append(" ".join(words) or doc.text.strip())

        return cleaned


text_pipeline = Pipeline(
    [
        ("clean", TextPreprocessor(min_length=3)),
        ("tfidf", TfidfVectorizer(max_features=2000, lowercase=False)),
    ]
)
