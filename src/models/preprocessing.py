import pandas as pd
from sklearn.preprocessing import StandardScaler
import joblib
import os

class Preprocessor:
    def __init__(self):
        self.scaler = StandardScaler()
        self.binary_features = ['gender', 'Partner', 'Dependents', 'PhoneService', 'PaperlessBilling']
        self.categorical_features = [
            'MultipleLines', 'InternetService', 'OnlineSecurity', 'OnlineBackup',
            'DeviceProtection', 'TechSupport', 'StreamingTV', 'StreamingMovies',
            'Contract', 'PaymentMethod'
        ]
        self.numerical_features = ['tenure', 'MonthlyCharges', 'TotalCharges']
        self.feature_columns_ = None 

    def load_data(self, file_path: str) -> pd.DataFrame:
        try:
            return pd.read_csv(file_path)
        except Exception as e:
            raise ValueError(f"Error loading data: {e}")

    def preprocess_data(self, df: pd.DataFrame) -> pd.DataFrame:
        df['TotalCharges'] = pd.to_numeric(df['TotalCharges'], errors='coerce')
        df.dropna(inplace=True)

        if 'customerID' in df.columns:
            df.drop('customerID', axis=1, inplace=True)

        return df

    def encode_and_scale(self, df: pd.DataFrame, fit=False):
        # Drop Churn if present
        df = df.copy()
        if 'Churn' in df.columns:
            df = df.drop(columns=['Churn'])

        # Binary encode
        df[self.binary_features] = df[self.binary_features].replace({
            'Yes': 1, 'No': 0, 'Female': 1, 'Male': 0
        })

        # One-hot encode categorical variables
        df = pd.get_dummies(df, columns=self.categorical_features, drop_first=True)

        # Save columns on fit
        if fit:
            self.feature_columns_ = df.columns.tolist()

        # Align columns during transform
        if self.feature_columns_:
            for col in self.feature_columns_:
                if col not in df.columns:
                    df[col] = 0
            df = df[self.feature_columns_]  # reorder & drop extras

        # Scale numerical features
        if fit:
            df[self.numerical_features] = self.scaler.fit_transform(df[self.numerical_features])
        else:
            df[self.numerical_features] = self.scaler.transform(df[self.numerical_features])

        return df

    def fit_transform(self, df: pd.DataFrame) -> pd.DataFrame:
        df = self.preprocess_data(df)
        return self.encode_and_scale(df, fit=True)

    def transform(self, df: pd.DataFrame) -> pd.DataFrame:
        df = self.preprocess_data(df)
        return self.encode_and_scale(df, fit=False)

    def save(self, path: str):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        joblib.dump(self, path)

    @staticmethod
    def load(path: str):
        return joblib.load(path)
