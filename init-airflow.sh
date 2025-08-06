#!/bin/bash
set -e

# Wait for postgres to be ready
echo "Waiting for postgres..."
while ! nc -z airflow-postgres 5432; do
  sleep 0.1
done
echo "PostgreSQL started"

# Initialize Airflow database
echo "Initializing Airflow database..."
airflow db init

# Create admin user
echo "Creating Airflow admin user..."
airflow users create \
    --username admin \
    --firstname Admin \
    --lastname User \
    --role Admin \
    --email admin@example.com \
    --password admin

echo "Airflow initialization complete!"