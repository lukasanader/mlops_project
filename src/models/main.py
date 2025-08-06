from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict
from datetime import datetime, timedelta
import pandas as pd
import mlflow
import joblib
import os
import requests
import sqlite3
from .model import XGBoostModel, train_and_evaluate_model

app = FastAPI(
    title="Churn Prediction API",
    description="MLOps-powered customer churn prediction service",
    version="2.0.0"
)

# Allow CORS for demo/frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables
current_model = None
preprocessor = None
model_version = "latest"
model_loaded_at = None
THRESHOLDS = {"low": 0.3, "high": 0.7}
DB_PATH = "/Users/lukasanader/Desktop/mlops_project/src/monitoring.db"

AIRFLOW_DAG_TRIGGER_URL = "http://localhost:8080/api/v1/dags/churn_monitor_dag/dagRuns"

# --- Pydantic Schemas ---
class CustomerData(BaseModel):
    gender: str
    SeniorCitizen: int
    Partner: str
    Dependents: str
    tenure: float
    PhoneService: str
    MultipleLines: str
    InternetService: str
    OnlineSecurity: str
    OnlineBackup: str
    DeviceProtection: str
    TechSupport: str
    StreamingTV: str
    StreamingMovies: str
    Contract: str
    PaperlessBilling: str
    PaymentMethod: str
    MonthlyCharges: float
    TotalCharges: float

    class Config:
        schema_extra = {
            "example": {
                "gender": "Female",
                "SeniorCitizen": 0,
                "Partner": "Yes",
                "Dependents": "No",
                "tenure": 12,
                "PhoneService": "Yes",
                "MultipleLines": "No",
                "InternetService": "Fiber optic",
                "OnlineSecurity": "No",
                "OnlineBackup": "Yes",
                "DeviceProtection": "No",
                "TechSupport": "No",
                "StreamingTV": "Yes",
                "StreamingMovies": "No",
                "Contract": "Month-to-month",
                "PaperlessBilling": "Yes",
                "PaymentMethod": "Electronic check",
                "MonthlyCharges": 70.35,
                "TotalCharges": 845.5
            }
        }

class PredictionResponse(BaseModel):
    customer_id: Optional[str] = None
    churn_probability: float
    churn_prediction: int
    risk_level: str
    confidence: float
    model_version: str
    prediction_timestamp: str

class ModelStatus(BaseModel):
    model_loaded: bool
    model_version: str
    loaded_at: str
    mlflow_tracking_uri: str

class RetrainingStatus(BaseModel):
    status: str
    message: str
    started_at: str

class DriftMetric(BaseModel):
    timestamp: str
    feature_name: str
    p_value: float
    is_drifted: bool
    ks_statistic: float

class PerformanceMetric(BaseModel):
    timestamp: str
    run_id: str
    accuracy: float
    precision: float
    recall: float
    f1_score: float
    auc_score: float
    experiment_name: str

# --- Utils ---
def load_model():
    global current_model, preprocessor, model_version, model_loaded_at, THRESHOLDS

    try:

        # Get MLflow URI from environment, defaulting to localhost if not set
        MLFLOW_TRACKING_URI = os.getenv("MLFLOW_TRACKING_URI", "http://localhost:5050")

        # Set MLflow tracking URI
        mlflow.set_tracking_uri(MLFLOW_TRACKING_URI)
        client = mlflow.tracking.MlflowClient()

        # Get the experiment by name
        experiment = client.get_experiment_by_name("churn")
        if not experiment:
            raise ValueError("Experiment 'churn' not found")

        # Get the latest run from that experiment
        runs = client.search_runs(
            experiment_ids=[experiment.experiment_id],
            order_by=["start_time DESC"],
            max_results=1
        )

        if not runs:
            raise ValueError(f"No runs found in experiment 'churn'")

        latest_run = runs[0]

        # Load the model artifact from the latest run
        model_uri = f"runs:/{latest_run.info.run_id}/model"
        current_model = mlflow.pyfunc.load_model(model_uri)

        # Optional: try to load preprocessor
        preprocessor_path = "models/preprocessor.pkl"
        if os.path.exists(preprocessor_path):
            preprocessor = joblib.load(preprocessor_path)
        else:
            preprocessor = None

        # Load threshold params from the run
        THRESHOLDS["low"] = float(latest_run.data.params.get("low_risk_threshold", 0.3))
        THRESHOLDS["high"] = float(latest_run.data.params.get("high_risk_threshold", 0.7))

        model_version = "latest"
        model_loaded_at = datetime.now().isoformat()
        print(f"Model loaded from run {latest_run.info.run_id} at {model_loaded_at}")

    except Exception as e:
        print(f"Failed to load model: {e}")
        current_model = None

def preprocess_input(customer: CustomerData) -> pd.DataFrame:
    try:
        df = pd.DataFrame([customer.dict()])
        df_processed = preprocessor.transform(df)

        # List of one-hot encoded columns that should be boolean
        bool_cols = [
            'MultipleLines_No phone service',
            'MultipleLines_Yes',
            'InternetService_Fiber optic',
            'InternetService_No',
            'OnlineSecurity_No internet service',
            'OnlineSecurity_Yes',
            'OnlineBackup_No internet service',
            'OnlineBackup_Yes',
            'DeviceProtection_No internet service',
            'DeviceProtection_Yes',
            'TechSupport_No internet service',
            'TechSupport_Yes',
            'StreamingTV_No internet service',
            'StreamingTV_Yes',
            'StreamingMovies_No internet service',
            'StreamingMovies_Yes',
            'Contract_One year',
            'Contract_Two year',
            'PaymentMethod_Credit card (automatic)',
            'PaymentMethod_Electronic check',
            'PaymentMethod_Mailed check'
        ]

        # Cast columns to bool if they exist in the dataframe
        for col in bool_cols:
            if col in df_processed.columns:
                df_processed[col] = df_processed[col].astype(bool)

        return df_processed
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Preprocessing failed: {e}")

def determine_risk(prob: float):
    if prob < THRESHOLDS["low"]:
        return "Low"
    elif prob < THRESHOLDS["high"]:
        return "Medium"
    return "High"

def get_db_connection():
    """Get database connection"""
    return sqlite3.connect(DB_PATH)

# --- Events ---
@app.on_event("startup")
async def on_startup():
    print("🚀 Starting API...")
    load_model()

# --- Routes ---
@app.get("/")
async def root():
    return {
        "status": "running",
        "version": "2.0.0",
        "docs": "/docs"
    }

@app.get("/health")
async def health():
    return {
        "healthy": True,
        "model_loaded": current_model is not None,
        "timestamp": datetime.now().isoformat()
    }

@app.get("/model/status", response_model=ModelStatus)
async def model_status():
    return ModelStatus(
        model_loaded=current_model is not None,
        model_version=model_version,
        loaded_at=model_loaded_at or "Never",
        mlflow_tracking_uri="http://localhost:5050"
    )

@app.get("/monitoring/drift")
async def get_drift_metrics(days: int = 30):
    """Get drift metrics for the last N days"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cutoff_date = (datetime.now() - timedelta(days=days)).isoformat()
        
        cursor.execute('''
            SELECT timestamp, feature_name, p_value, is_drifted, ks_statistic
            FROM drift_metrics
            WHERE timestamp >= ?
            ORDER BY timestamp DESC
        ''', (cutoff_date,))
        
        rows = cursor.fetchall()
        conn.close()
        
        metrics = []
        for row in rows:
            p_value = row[2]
            metrics.append(DriftMetric(
                timestamp=row[0],
                feature_name=row[1],
                p_value=row[2],
                is_drifted=p_value < 0.1,
                ks_statistic=row[4]
            ))
        
        return {"drift_metrics": metrics}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch drift metrics: {e}")

@app.get("/monitoring/performance")
async def get_performance_metrics(days: int = 30):
    """Get model performance metrics for the last N days"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        cutoff_date = (datetime.now() - timedelta(days=days)).isoformat()
        
        cursor.execute('''
            SELECT timestamp, run_id, accuracy, precision, recall, f1_score, auc_score, experiment_name
            FROM model_performance
            WHERE timestamp >= ?
            ORDER BY timestamp DESC
        ''', (cutoff_date,))
        
        rows = cursor.fetchall()
        conn.close()
        
        metrics = []
        for row in rows:
            metrics.append(PerformanceMetric(
                timestamp=row[0],
                run_id=row[1],
                accuracy=row[2],
                precision=row[3],
                recall=row[4],
                f1_score=row[5],
                auc_score=row[6],
                experiment_name=row[7]
            ))
        
        return {"performance_metrics": metrics}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch performance metrics: {e}")

@app.get("/monitoring/summary")
async def get_monitoring_summary():
    """Get monitoring dashboard summary"""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Get recent drift detection results
        cursor.execute('''
            SELECT feature_name, is_drifted, COUNT(*) as count
            FROM drift_metrics
            WHERE timestamp >= datetime('now', '-7 days')
            GROUP BY feature_name, is_drifted
        ''')
        drift_summary = cursor.fetchall()
        
        # Get latest model performance
        cursor.execute('''
            SELECT accuracy, precision, recall, f1_score, auc_score, timestamp
            FROM model_performance
            ORDER BY timestamp DESC
            LIMIT 1
        ''')
        latest_performance = cursor.fetchone()
        
        # Get drift counts
        cursor.execute('''
            SELECT 
                SUM(CASE WHEN is_drifted = 1 THEN 1 ELSE 0 END) as drifted_count,
                COUNT(*) as total_checks
            FROM drift_metrics
            WHERE timestamp >= datetime('now', '-7 days')
        ''')
        drift_counts = cursor.fetchone()
        
        conn.close()
        
        return {
            "drift_summary": {
                "total_checks": drift_counts[1] if drift_counts else 0,
                "drifted_features": drift_counts[0] if drift_counts else 0,
                "drift_rate": (drift_counts[0] / drift_counts[1] * 100) if drift_counts and drift_counts[1] > 0 else 0
            },
            "latest_performance": {
                "accuracy": latest_performance[0] if latest_performance else 0,
                "precision": latest_performance[1] if latest_performance else 0,
                "recall": latest_performance[2] if latest_performance else 0,
                "f1_score": latest_performance[3] if latest_performance else 0,
                "auc_score": latest_performance[4] if latest_performance else 0,
                "timestamp": latest_performance[5] if latest_performance else None
            }
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch monitoring summary: {e}")

@app.post("/predict", response_model=PredictionResponse)
async def predict(customer: CustomerData):
    if current_model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    try:
        df = preprocess_input(customer)
        # Get binary prediction
        prediction = current_model.predict(df)[0]
        
        # Get probability prediction - fix the indexing issue
        proba_result = current_model.predict(df, params={"proba": True})
        
        # Handle different possible return formats
        if hasattr(proba_result, 'shape') and len(proba_result.shape) == 2:
            prob = float(proba_result[0][1])  # Probability of churn (class 1)
        elif hasattr(proba_result, 'shape') and len(proba_result.shape) == 1:
            if len(proba_result) == 2:
                prob = float(proba_result[1])  # Second element is positive class
            else:
                prob = float(proba_result[0])  # Single probability value
        else:
            try:
                prob = float(proba_result[0][1])
            except (IndexError, TypeError):
                prob = float(prediction)

        confidence = abs(prob - 0.5) * 2

        return PredictionResponse(
            churn_probability=float(prob),
            churn_prediction=int(prediction),
            risk_level=determine_risk(prob),
            confidence=float(confidence),
            model_version=model_version,
            prediction_timestamp=datetime.now().isoformat()
        )
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(f"Prediction error details: {error_details}")
        raise HTTPException(status_code=500, detail=f"Prediction failed: {e}")

@app.post("/predict/batch")
async def batch_predict(customers: List[CustomerData]):
    if current_model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    try:
        predictions = []
        for i, customer in enumerate(customers):
            df = preprocess_input(customer)
            prediction = current_model.predict(df)[0]
            
            # Apply the same fix for batch predictions
            proba_result = current_model.predict(df, params={"proba": True})
            
            # Handle different possible return formats
            if hasattr(proba_result, 'shape') and len(proba_result.shape) == 2:
                prob = float(proba_result[0][1])
            elif hasattr(proba_result, 'shape') and len(proba_result.shape) == 1:
                if len(proba_result) == 2:
                    prob = float(proba_result[1])
                else:
                    prob = float(proba_result[0])
            else:
                try:
                    prob = float(proba_result[0][1])
                except (IndexError, TypeError):
                    prob = float(prediction)

            confidence = abs(prob - 0.5) * 2

            predictions.append(PredictionResponse(
                customer_id=f"customer_{i+1}",
                churn_probability=float(prob),
                churn_prediction=int(prediction),
                risk_level=determine_risk(prob),
                confidence=float(confidence),
                model_version=model_version,
                prediction_timestamp=datetime.now().isoformat()
            ))
        return {"predictions": predictions}
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(f"Batch prediction error details: {error_details}")
        raise HTTPException(status_code=500, detail=f"Batch prediction failed: {e}")

@app.post("/retrain", response_model=RetrainingStatus)
async def retrain(background_tasks: BackgroundTasks, data_path: str = "data/WA_Fn-UseC_-Telco-Customer-Churn.csv"):
    background_tasks.add_task(retrain_model_background, data_path)
    return RetrainingStatus(
        status="started",
        message="Retraining in progress...",
        started_at=datetime.now().isoformat()
    )

@app.post("/retrain/airflow")
async def retrain_via_airflow():
    try:
        response = requests.post(
            AIRFLOW_DAG_TRIGGER_URL,
            json={"dag_run_id": f"manual__{datetime.utcnow().isoformat()}"},
            timeout=10
        )
        response.raise_for_status()
        return {"status": "triggered", "airflow_response": response.json()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Airflow DAG trigger failed: {e}")

@app.post("/model/reload")
async def reload_model():
    load_model()
    if current_model:
        return {
            "status": "success",
            "message": "Model reloaded",
            "loaded_at": model_loaded_at
        }
    raise HTTPException(status_code=500, detail="Reload failed")

@app.get("/experiments")
async def list_experiments():
    try:
        mlflow.set_tracking_uri("http://localhost:5050")
        client = mlflow.tracking.MlflowClient()
        return {
            "experiments": [
                {"id": e.experiment_id, "name": e.name, "stage": e.lifecycle_stage}
                for e in client.list_experiments()
            ]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# --- Background Retraining ---
async def retrain_model_background(data_path: str):
    try:
        print(f"Retraining with {data_path}")
        new_model, run_id = train_and_evaluate_model(data_path, "churn_prediction_retrain")
        load_model()
        print(f"Retrained. New run: {run_id}")
    except Exception as e:
        print(f"Retraining failed: {e}")

# --- Uvicorn Entrypoint ---
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)