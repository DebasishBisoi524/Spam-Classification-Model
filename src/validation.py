import pandas as pd


def combine_text(row):
    return ",".join(row.dropna()).strip()


def prepare_dataset(df):

    # Check required columns
    if "v1" not in df or "v2" not in df:
        raise ValueError("Missing required columns")

    # Check labels
    if not df["v1"].isin(["ham", "spam"]).all():
        raise ValueError("Invalid label")

    # Collect message columns
    text_cols = ["v2"]

    for col in df.columns:
        if col.startswith("Unnamed:"):
            text_cols.append(col)

    # Create a clean dataframe
    data = pd.DataFrame()
    data["target"] = df["v1"]
    data["text"] = df[text_cols].apply(combine_text, axis=1)

    # Check empty messages
    if (data["text"] == "").any():
        raise ValueError("Empty SMS")

    # Remove duplicates
    data = data.drop_duplicates(ignore_index=True)

    return data
