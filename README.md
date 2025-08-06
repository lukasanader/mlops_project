# Automated Customer Churn Prediction with Model Retraining

An end-to-end machine learning system that predicts customer churn using XGBoost, with automated data drift detection and model retraining capabilities.



https://github.com/user-attachments/assets/287ba019-27a0-4fb8-9761-e170083903b8



## Project Overview

This project implements a complete MLOps pipeline for customer churn prediction using the Telco Customer Churn dataset from Kaggle. The system automatically detects data drift and triggers model retraining when necessary, ensuring model performance remains optimal over time.

## Architecture

The system consists of several key components:

- **ML Model**: XGBoost classifier for churn prediction
- **API Layer**: FastAPI backend for model serving
- **Frontend**: React application for user interaction
- **Orchestration**: Apache Airflow for workflow management
- **Experiment Tracking**: MLflow for model versioning and logging
- **Containerization**: Docker for consistent deployment
- **Data Drift Detection**: Automated monitoring and drift detection

## Dataset

**Source**: [Telco Customer Churn Dataset](https://www.kaggle.com/datasets/blastchar/telco-customer-churn) from Kaggle

The dataset contains customer information including:
- Customer demographics
- Account information
- Service usage patterns
- Churn status (target variable)

## Technologies Used

- **Machine Learning**: XGBoost, scikit-learn
- **Experiment Tracking**: MLflow
- **Workflow Orchestration**: Apache Airflow
- **API Framework**: FastAPI
- **Frontend**: React.js
- **Database**: PostgreSQL for metrics and drift storage
- **Containerization**: Docker & Docker Compose
- **Data Processing**: pandas, numpy, scikit-learn preprocessing
- **Monitoring**: Custom data drift detection

## Features

### Model Training & Serving
- XGBoost model for binary classification (churn/no churn)
- Comprehensive data preprocessing pipeline (encoding, scaling, feature engineering)
- Model versioning and experiment tracking with MLflow
- RESTful API for model predictions
- Support for both single customer and batch predictions

### Data Storage & Metrics
- PostgreSQL database for storing model performance metrics
- Historical tracking of model accuracy, precision, recall, and F1-scores
- Data drift metrics storage and trend analysis
- Prediction logs and customer interaction history

### Data Drift Detection
- Automated monitoring of incoming data
- Statistical tests for drift detection
- Configurable drift thresholds
- Automated alerts when drift is detected

### Automated Retraining
- Triggered automatically when data drift exceeds thresholds
- Airflow DAGs for orchestrating the retraining pipeline
- Model validation and performance comparison
- Automated model deployment after successful retraining

### User Interface
- React frontend for interactive predictions
- Visualization of model performance metrics
- Data drift monitoring dashboard
- Historical prediction analytics

## Workflow

1. **Data Preprocessing**: Raw Telco data is cleaned, encoded, and feature engineered
2. **Initial Training**: Model is trained on preprocessed historical data
3. **Model Serving**: Deployed model serves predictions via FastAPI
4. **Metrics Storage**: Model performance and predictions logged to PostgreSQL
5. **Data Simulation**: Airflow simulates customer behavior changes
6. **Drift Detection**: System monitors for statistical drift in input features
7. **Drift Logging**: Drift metrics and alerts stored in PostgreSQL database
8. **Automatic Retraining**: When drift exceeds threshold, retraining is triggered
9. **Model Validation**: New model is validated against holdout data

## API Endpoints

### Single Prediction
```bash
POST /predict
Content-Type: application/json

{
  "customer_id": "1234",
  "tenure": 12,
  "monthly_charges": 65.5,
  "total_charges": 786.0,
  // ... other features
}
```

### Batch Prediction
```bash
POST /predict/batch
Content-Type: application/json

{
  "customers": [
    {"customer_id": "1234", "tenure": 12, ...},
    {"customer_id": "5678", "tenure": 24, ...}
  ]
}
```

## Data Preprocessing Pipeline

### Categorical Encoding
- **One-Hot Encoding**: For nominal categorical variables
- **Binary Encoding**: For binary variables (Yes/No)

### Data Cleaning
- **Missing Value Imputation**: Handle null values with appropriate strategies
- **Outlier Detection**: Identify and handle statistical outliers
- **Data Type Conversion**: Ensure proper data types for all features
- **Feature Scaling**: StandardScaler for numerical features

## Monitoring & Drift Detection

The system implements the following drift detection methods:

- **Kolmogorov-Smirnov Test**: Statistical test for distribution differences
  
## Model Performance

Initial model performance on Telco dataset:
- **Accuracy**: 77.8%
- **Precision**: 62.3%
- **Recall**: 59,7%
- **F1-Score**: 58.8%
- **AUC-ROC**: 0.82

## References

- [XGBoost Documentation](https://xgboost.readthedocs.io/)
- [MLflow Documentation](https://mlflow.org/docs/latest/index.html)
- [Apache Airflow Documentation](https://airflow.apache.org/docs/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
