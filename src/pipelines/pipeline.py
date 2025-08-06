from airflow import DAG
from airflow.operators.python import PythonOperator, BranchPythonOperator
from airflow.operators.empty import EmptyOperator
import sys
import os
import numpy as np
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../Desktop/mlops_project/src")))

from datetime import datetime, timedelta
import pandas as pd
import mlflow
from models.model import train_and_evaluate_model
import requests
from scipy.stats import ks_2samp
from airflow.utils.email import send_email
import json
import sqlite3

# DAG default args
default_args = {
    "owner": "mlops",
    "retries": 1,
    "retry_delay": timedelta(minutes=2)
}

# Define DAG
dag = DAG(
    dag_id="churn_monitoring_pipeline",
    default_args=default_args,
    start_date=datetime(2025, 7, 1),
    schedule="@daily",
    catchup=False,
    description="Simulate data drift, detect it, and retrain churn model"
)

# Initialize monitoring database
def init_monitoring_db():
    """Initialize SQLite database for storing monitoring metrics"""
    db_path = "/opt/airflow/datamonitoring.db"
    conn = sqlite3.connect(db_path)
    
    # Create tables if they don't exist
    conn.execute('''
        CREATE TABLE IF NOT EXISTS drift_metrics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            feature_name TEXT,
            p_value REAL,
            is_drifted BOOLEAN,
            ks_statistic REAL
        )
    ''')
    
    conn.execute('''
        CREATE TABLE IF NOT EXISTS model_performance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            run_id TEXT,
            accuracy REAL,
            precision REAL,
            recall REAL,
            f1_score REAL,
            auc_score REAL,
            experiment_name TEXT
        )
    ''')
    
    conn.execute('''
        CREATE TABLE IF NOT EXISTS system_metrics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            metric_name TEXT,
            metric_value REAL,
            metric_type TEXT
        )
    ''')
    
    conn.commit()
    conn.close()

def simulate_drift(source_path: str, target_path: str):

    df = pd.read_csv(source_path)
    drifted_df = df.copy()

    # Introduce *moderate* drift to MonthlyCharges
    drifted_df["MonthlyCharges"] = drifted_df["MonthlyCharges"] * np.random.normal(1.05, 0.05, len(df))

    # Introduce *slight* drift to TotalCharges
    drifted_df["TotalCharges"] = pd.to_numeric(drifted_df["TotalCharges"], errors="coerce")
    drifted_df["TotalCharges"] = drifted_df["TotalCharges"] * np.random.normal(1.0, 0.1, len(df))

    drifted_df["tenure"] = df["tenure"] + np.random.randint(-1, 2, len(df))  # only -1, 0, or +1

    # SeniorCitizen – keep original to avoid false drift detection
    drifted_df["SeniorCitizen"] = df["SeniorCitizen"]

    # Preserve original labels to allow meaningful retraining
    drifted_df["Churn"] = df["Churn"]

    drifted_df.to_csv(target_path, index=False)
    print(f"Simulated drift saved to {target_path}")


def store_drift_metrics(drifted_features: dict, ks_statistics: dict):
    """Store drift metrics in database"""
    db_path = "/opt/airflow/datamonitoring.db"
    conn = sqlite3.connect(db_path)


    for feature, is_drifted in drifted_features.items():
        print(f"Storing drift metric for feature: {feature}, Drifted: {is_drifted}")
        stat_info = ks_statistics.get(feature, {})
        p_value = stat_info.get('p_value')
        ks_stat = stat_info.get('statistic')

        if p_value is None or ks_stat is None:
            print(f"[Warning] Skipping feature '{feature}' due to missing KS results.")
            continue

        conn.execute('''
            INSERT INTO drift_metrics (feature_name, p_value, is_drifted, ks_statistic)
            VALUES (?, ?, ?, ?)
        ''', (feature, p_value, is_drifted, ks_stat))

    conn.commit()
    conn.close()

def store_model_performance(run_id: str, metrics: dict, experiment_name: str):
    """Store model performance metrics in database"""
    db_path = "/opt/airflow/datamonitoring.db"
    conn = sqlite3.connect(db_path)
    
    conn.execute('''
        INSERT INTO model_performance 
        (run_id, accuracy, precision, recall, f1_score, auc_score, experiment_name)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (
        run_id,
        metrics.get('accuracy', 0),
        metrics.get('precision', 0),
        metrics.get('recall', 0),
        metrics.get('f1_score', 0),
        metrics.get('auc_score', 0),
        experiment_name
    ))
    
    conn.commit()
    conn.close()

def generate_drift_report(drifted_features: dict, ks_statistics: dict, output_path: str):
    """Generate enhanced drift report with statistics"""
    with open(output_path, "w") as f:
        f.write("""
        <html>
        <head>
            <title>Drift Detection Report</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 20px; }
                .header { background-color: #f0f0f0; padding: 10px; border-radius: 5px; }
                .metric { margin: 10px 0; padding: 10px; border-left: 4px solid #ccc; }
                .drifted { border-left-color: #ff4444; background-color: #fff5f5; }
                .stable { border-left-color: #44ff44; background-color: #f5fff5; }
                table { border-collapse: collapse; width: 100%; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #f2f2f2; }
            </style>
        </head>
        <body>
        """)
        
        f.write(f"<div class='header'><h2>Drift Detection Report</h2>")
        f.write(f"<p>Generated at: {datetime.utcnow().isoformat()}</p></div>")
        
        f.write("<table>")
        f.write("<tr><th>Feature</th><th>Status</th><th>P-Value</th><th>KS Statistic</th></tr>")
        
        for feature, drifted in drifted_features.items():
            status_class = "drifted" if drifted else "stable"
            status_text = "Drifted" if drifted else "Stable"
            p_val = ks_statistics[feature]['p_value']
            ks_stat = ks_statistics[feature]['statistic']
            
            f.write(f"<tr class='{status_class}'>")
            f.write(f"<td>{feature}</td>")
            f.write(f"<td>{status_text}</td>")
            f.write(f"<td>{p_val:.4f}</td>")
            f.write(f"<td>{ks_stat:.4f}</td>")
            f.write("</tr>")
        
        f.write("</table>")
        f.write("</body></html>")

# Simulate drift
def task_simulate_drift():
    init_monitoring_db()  # Initialize DB on first run
    source_path = "/opt/airflow/datadata/churn_drifted.csv"
    drifted_path = "/opt/airflow/datadata/churn_drifted.csv"
    simulate_drift(source_path, drifted_path)

# Enhanced drift detection with statistics storage
def detect_drift_multiple_features(reference_df, current_df, features, threshold=0.1):
    drifted_features = {}
    ks_statistics = {}

    for feature in features:
        try:
            ref_col = pd.to_numeric(reference_df[feature], errors='coerce').dropna()
            cur_col = pd.to_numeric(current_df[feature], errors='coerce').dropna()

            stat, p_value = ks_2samp(ref_col, cur_col)
            drifted_features[feature] = p_value < threshold
            ks_statistics[feature] = {'statistic': stat, 'p_value': p_value}

            print(f"[Drift Detection] Feature: {feature}, p-value: {p_value:.4f}, KS-stat: {stat:.4f}")
        except Exception as e:
            print(f"[Error] Failed drift detection for feature '{feature}': {e}")
            drifted_features[feature] = False
            ks_statistics[feature] = {'statistic': None, 'p_value': None}

    any_drift = any(drifted_features.values())
    return any_drift, drifted_features, ks_statistics


# Enhanced drift detection task
def task_detect_drift() -> str:
    ref = pd.read_csv("/opt/airflow/datadata/WA_Fn-UseC_-Telco-Customer-Churn.csv")
    new = pd.read_csv("/opt/airflow/datadata/churn_drifted.csv")
    features_to_check = ["MonthlyCharges", "tenure", "TotalCharges", "SeniorCitizen"]
    drift, drifted_features, ks_statistics = detect_drift_multiple_features(ref, new, features_to_check)

    # Store metrics in database
    store_drift_metrics(drifted_features, ks_statistics)

    mlflow.set_experiment("churn_monitoring")

    with mlflow.start_run(run_name=f"drift_detection_{datetime.utcnow().isoformat()}"):
        mlflow.set_tag("pipeline_step", "drift_detection")
        mlflow.set_tag("drift_detected", str(drift))
        
        # Log individual feature drift metrics
        for feature, is_drifted in drifted_features.items():
            mlflow.log_metric(f"{feature}_drift", int(is_drifted))
            mlflow.log_metric(f"{feature}_p_value", ks_statistics[feature]['p_value'])
            mlflow.log_metric(f"{feature}_ks_statistic", ks_statistics[feature]['statistic'])

        # Generate and log the enhanced report
        report_path = "/opt/airflow/datatmp/drift_report.html"
        generate_drift_report(drifted_features, ks_statistics, report_path)
        mlflow.log_artifact(report_path)

    return "retrain_model" if drift else "end_pipeline"

# Enhanced retrain task with performance tracking
def task_retrain_model():
    data_path = "/opt/airflow/datadata/churn_drifted.csv"
    model, run_id = train_and_evaluate_model(data_path, experiment_name="churn_prediction_retrain")
    
    # Get model metrics from MLflow run
    mlflow.set_tracking_uri("http://localhost:5050")
    client = mlflow.tracking.MlflowClient()
    run = client.get_run(run_id)
    print(f"Run ID: {run_id}")
    
    # Extract metrics
    metrics = {
    'accuracy': run.data.metrics.get('test_accuracy', 0),
    'precision': run.data.metrics.get('test_precision', 0),
    'recall': run.data.metrics.get('test_recall', 0),
    'f1_score': run.data.metrics.get('test_f1_score', 0),
    'auc_score': run.data.metrics.get('test_roc_auc', 0)
    }

    # Store performance metrics
    store_model_performance(run_id, metrics, "churn_prediction_retrain")
    
    print(f"Model retrained with run_id: {run_id}")

# Reload FastAPI model
def task_reload_fastapi_model():
    try:
        res = requests.post("http://localhost:8000/model/reload")
        print("Reloaded model via FastAPI:", res.json())
    except Exception as e:
        print("Failed to reload model via FastAPI:", e)

# Task definitions
simulate_drift_task = PythonOperator(
    task_id="simulate_drift",
    python_callable=task_simulate_drift,
    dag=dag
)

detect_drift_task = BranchPythonOperator(
    task_id="detect_drift",
    python_callable=task_detect_drift,
    dag=dag
)

retrain_model_task = PythonOperator(
    task_id="retrain_model",
    python_callable=task_retrain_model,
    dag=dag
)

reload_model_task = PythonOperator(
    task_id="reload_model_fastapi",
    python_callable=task_reload_fastapi_model,
    dag=dag
)

end_pipeline_task = EmptyOperator(
    task_id="end_pipeline",
    dag=dag
)

# DAG flow
simulate_drift_task >> detect_drift_task
detect_drift_task >> retrain_model_task >> reload_model_task >> end_pipeline_task
detect_drift_task >> end_pipeline_task