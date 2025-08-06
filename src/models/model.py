# models.py

import os
import joblib
import pandas as pd
import mlflow
import mlflow.xgboost
import mlflow.pyfunc
from datetime import datetime
from xgboost import XGBClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score,
    f1_score, roc_auc_score
)
from preprocessing import Preprocessor

# 🔁 PyFunc Wrapper
class ChurnXGBWrapper(mlflow.pyfunc.PythonModel):
    def load_context(self, context):
        import xgboost as xgb
        self.model = xgb.XGBClassifier()
        self.model.load_model(context.artifacts["xgb_model"])

    def predict(self, context, model_input: pd.DataFrame, params=None):
        """
        Predict method that properly handles params for probability prediction
        """
        if params and params.get("proba", False):
            proba_result = self.model.predict_proba(model_input)
            print(f"XGB predict_proba shape: {proba_result.shape}")
            print(f"XGB predict_proba sample: {proba_result[:2]}")  # Show first 2 rows
            return proba_result
        else:
            prediction_result = self.model.predict(model_input)
            print(f"XGB predict shape: {prediction_result.shape}")
            print(f"XGB predict sample: {prediction_result[:2]}")
            return prediction_result


# Updated XGBoostModel class with proper params schema
class XGBoostModel:
    def __init__(self, model=None):
        self.model = model or XGBClassifier(use_label_encoder=False, eval_metric='logloss')
        self.scaler = None

    def fit(self, X, y, experiment_name="churn"):
        """Fit model with MLflow pyfunc wrapper and proper params schema."""
        import mlflow
        from mlflow.models import infer_signature
        from mlflow.types import Schema, ColSpec, ParamSpec, ParamSchema
        
        mlflow.set_tracking_uri("http://localhost:5050")
        mlflow.set_experiment(experiment_name)

        with mlflow.start_run() as run:
            # Fit model
            self.model.fit(X, y)

            # Save raw model to file
            model_path = "models/xgb_model.json"
            os.makedirs("models", exist_ok=True)
            self.model.save_model(model_path)

            # Create input signature
            input_signature = infer_signature(X, self.model.predict(X))
            
            # Define params schema to allow 'proba' parameter
            params_schema = ParamSchema([
                ParamSpec("proba", "boolean", False, None)
            ])
            
            # Update signature with params
            from mlflow.models.signature import ModelSignature
            signature = ModelSignature(
                inputs=input_signature.inputs,
                outputs=input_signature.outputs,
                params=params_schema
            )

            # Log model using custom pyfunc wrapper with signature
            mlflow.pyfunc.log_model(
                artifact_path="model",
                python_model=ChurnXGBWrapper(),
                artifacts={"xgb_model": model_path},
                signature=signature
            )

            return run.info.run_id

    def predict(self, X):
        return self.model.predict(X)

    def predict_proba(self, X):
        return self.model.predict_proba(X)

    def save_model(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self.model.save_model(path)
        if self.scaler:
            joblib.dump(self.scaler, path.replace('.json', '_scaler.pkl'))

    @classmethod
    def load_model_from_mlflow(cls, model_name, version="latest"):
        try:
            mlflow.set_tracking_uri("http://localhost:5050")

            if version == "latest":
                model_uri = f"models:/{model_name}/latest"
            elif version.isdigit():
                model_uri = f"models:/{model_name}/versions/{version}"
            else:
                model_uri = f"models:/{model_name}/{version}"

            model = mlflow.pyfunc.load_model(model_uri)
            return model  # Now a PyFunc model
        except Exception as e:
            print(f"Error loading model from MLflow: {e}")
            return None


# 🔁 Factory and Training
def create_xgboost_model():
    return XGBoostModel()


def train_and_evaluate_model(data_path, experiment_name="churn"):
    mlflow.set_tracking_uri("http://localhost:5050")
    mlflow.set_experiment(experiment_name)

    try:
        client = mlflow.tracking.MlflowClient()
        client.search_experiments()
        print(f"Connected to MLflow server at: {mlflow.get_tracking_uri()}")
    except Exception as e:
        print(f"Could not connect to MLflow server: {e}")
        return None, None

    model = create_xgboost_model()
    preprocessor = Preprocessor()
    df = preprocessor.load_data(data_path)

    df = preprocessor.preprocess_data(df)  # handles dropna()

    y = df['Churn'].map({'No': 0, 'Yes': 1})
    X = preprocessor.fit_transform(df.drop(columns=['Churn']))

    preprocessor.save("models/preprocessor.pkl")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    run_id = model.fit(X_train, y_train, experiment_name)

    # Evaluate
    y_pred = model.predict(X_test)
    y_proba = model.predict_proba(X_test)[:, 1]

    metrics = {
        'test_accuracy': accuracy_score(y_test, y_pred),
        'test_precision': precision_score(y_test, y_pred),
        'test_recall': recall_score(y_test, y_pred),
        'test_f1_score': f1_score(y_test, y_pred),
        'test_roc_auc': roc_auc_score(y_test, y_proba)
    }

    with mlflow.start_run(run_id=run_id):
        mlflow.log_metrics(metrics)

    print("📊 Test Metrics:")
    for k, v in metrics.items():
        print(f"{k}: {v:.4f}")

    return model, run_id


# Entrypoint for CLI training
def main():
    train_data_path = 'data/WA_Fn-UseC_-Telco-Customer-Churn.csv'
    model, run_id = train_and_evaluate_model(train_data_path)
    if run_id:
        print(f"Model trained successfully, Run ID: {run_id}")
        print("View run in MLflow UI: http://localhost:5050")


if __name__ == "__main__":
    main()
