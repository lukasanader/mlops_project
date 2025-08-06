import { useState } from 'react'
import { User, Phone, Globe, Shield, CreditCard, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react'
import axios from 'axios';


const defaultFormData = {
  gender: 'Female',
  SeniorCitizen: 0,
  Partner: 'No',
  Dependents: 'No',
  tenure: 1,
  PhoneService: 'No',
  MultipleLines: 'No phone service',
  InternetService: 'DSL',
  OnlineSecurity: 'No',
  OnlineBackup: 'No',
  DeviceProtection: 'No',
  TechSupport: 'No',
  StreamingTV: 'No',
  StreamingMovies: 'No',
  Contract: 'Month-to-month',
  PaperlessBilling: 'Yes',
  PaymentMethod: 'Electronic check',
  MonthlyCharges: 29.85,
  TotalCharges: 29.85,
}

const fieldCategories = {
  'Customer Info': {
    icon: User,
    fields: ['gender', 'SeniorCitizen', 'Partner', 'Dependents', 'tenure']
  },
  'Phone Services': {
    icon: Phone,
    fields: ['PhoneService', 'MultipleLines']
  },
  'Internet Services': {
    icon: Globe,
    fields: ['InternetService', 'OnlineSecurity', 'OnlineBackup', 'DeviceProtection', 'TechSupport', 'StreamingTV', 'StreamingMovies']
  },
  'Billing': {
    icon: CreditCard,
    fields: ['Contract', 'PaperlessBilling', 'PaymentMethod', 'MonthlyCharges', 'TotalCharges']
  }
}

const fieldLabels = {
  gender: 'Gender',
  SeniorCitizen: 'Senior Citizen',
  Partner: 'Has Partner',
  Dependents: 'Has Dependents',
  tenure: 'Tenure (months)',
  PhoneService: 'Phone Service',
  MultipleLines: 'Multiple Lines',
  InternetService: 'Internet Service',
  OnlineSecurity: 'Online Security',
  OnlineBackup: 'Online Backup',
  DeviceProtection: 'Device Protection',
  TechSupport: 'Tech Support',
  StreamingTV: 'Streaming TV',
  StreamingMovies: 'Streaming Movies',
  Contract: 'Contract',
  PaperlessBilling: 'Paperless Billing',
  PaymentMethod: 'Payment Method',
  MonthlyCharges: 'Monthly Charges ($)',
  TotalCharges: 'Total Charges ($)'
}

export default function Predict() {
  const [formData, setFormData] = useState(defaultFormData)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  function handleChange(e) {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: name === 'SeniorCitizen' || name === 'tenure' || name === 'MonthlyCharges' || name === 'TotalCharges'
        ? Number(value)
        : value,
    }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)

   try {
      const response = await axios.post('http://localhost:8000/predict', formData)
      setResult(response.data)
    } catch (err) {
      setError(err.response?.data?.detail || err.message)
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setFormData(defaultFormData)
    setResult(null)
    setError(null)
  }

  const getRiskColor = (level) => {
    switch(level) {
      case 'High': return 'text-red-600 bg-red-50 border-red-200'
      case 'Medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200'
      case 'Low': return 'text-green-600 bg-green-50 border-green-200'
      default: return 'text-gray-600 bg-gray-50 border-gray-200'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <TrendingUp className="h-10 w-10 text-blue-600 mr-3" />
            <h1 className="text-4xl font-bold text-gray-900">Customer Churn Predictor</h1>
          </div>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Use machine learning to predict customer churn probability and take proactive retention actions
          </p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Form Section */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-xl p-8">
              <h2 className="text-2xl font-semibold mb-6 text-gray-800 flex items-center">
                <User className="h-6 w-6 mr-2 text-blue-600" />
                Customer Information
              </h2>
              
              <div className="space-y-8">
                {Object.entries(fieldCategories).map(([categoryName, { icon: Icon, fields }]) => (
                  <div key={categoryName} className="border border-gray-200 rounded-xl p-6">
                    <h3 className="text-lg font-medium mb-4 text-gray-700 flex items-center">
                      <Icon className="h-5 w-5 mr-2 text-indigo-600" />
                      {categoryName}
                    </h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      {fields.map(key => {
                        const value = formData[key]
                        const label = fieldLabels[key]
                        
                        if (['gender', 'Partner', 'Dependents', 'PhoneService', 'MultipleLines', 'InternetService', 'OnlineSecurity', 'OnlineBackup', 'DeviceProtection', 'TechSupport', 'StreamingTV', 'StreamingMovies', 'Contract', 'PaperlessBilling', 'PaymentMethod'].includes(key)) {
                          const options = {
                            gender: ['Female', 'Male'],
                            Partner: ['Yes', 'No'],
                            Dependents: ['Yes', 'No'],
                            PhoneService: ['Yes', 'No'],
                            MultipleLines: ['No phone service', 'No', 'Yes'],
                            InternetService: ['DSL', 'Fiber optic', 'No'],
                            OnlineSecurity: ['Yes', 'No'],
                            OnlineBackup: ['Yes', 'No'],
                            DeviceProtection: ['Yes', 'No'],
                            TechSupport: ['Yes', 'No'],
                            StreamingTV: ['Yes', 'No'],
                            StreamingMovies: ['Yes', 'No'],
                            Contract: ['Month-to-month', 'One year', 'Two year'],
                            PaperlessBilling: ['Yes', 'No'],
                            PaymentMethod: ['Electronic check', 'Mailed check', 'Bank transfer (automatic)', 'Credit card (automatic)'],
                          }
                          return (
                            <div key={key} className="flex flex-col">
                              <label htmlFor={key} className="font-medium text-gray-700 mb-2">{label}</label>
                              <select
                                id={key}
                                name={key}
                                value={value}
                                onChange={handleChange}
                                className="border border-gray-300 rounded-lg px-3 py-2 text-gray-800 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                              >
                                {options[key].map(opt => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            </div>
                          )
                        }

                        if (key === 'SeniorCitizen') {
                          return (
                            <div key={key} className="flex flex-col">
                              <label htmlFor={key} className="font-medium text-gray-700 mb-2">{label}</label>
                              <select
                                id={key}
                                name={key}
                                value={value}
                                onChange={handleChange}
                                className="border border-gray-300 rounded-lg px-3 py-2 text-gray-800 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                              >
                                <option value={0}>No</option>
                                <option value={1}>Yes</option>
                              </select>
                            </div>
                          )
                        }

                        return (
                          <div key={key} className="flex flex-col">
                            <label htmlFor={key} className="font-medium text-gray-700 mb-2">{label}</label>
                            <input
                              id={key}
                              name={key}
                              type="number"
                              value={value}
                              onChange={handleChange}
                              className="border border-gray-300 rounded-lg px-3 py-2 text-gray-800 bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                              step={key === 'tenure' ? 1 : 'any'}
                              min={0}
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
                
                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-indigo-700 font-medium transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={loading}
                  >
                    {loading ? (
                      <div className="flex items-center justify-center">
                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                        Analyzing...
                      </div>
                    ) : (
                      'Predict Churn Risk'
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={reset}
                    className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium transition-all duration-200"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Results Section */}
          <div className="lg:col-span-1">
            <div className="sticky top-6">
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
                  <div className="flex items-center">
                    <AlertCircle className="h-6 w-6 text-red-600 mr-3" />
                    <div>
                      <h3 className="text-lg font-semibold text-red-800">Prediction Error</h3>
                      <p className="text-red-600 mt-1">{error}</p>
                    </div>
                  </div>
                </div>
              )}

              {result && (
                <div className="bg-white rounded-2xl shadow-xl p-6">
                  <div className="flex items-center mb-6">
                    <CheckCircle className="h-6 w-6 text-green-600 mr-3" />
                    <h3 className="text-xl font-semibold text-gray-800">Prediction Results</h3>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="text-center p-6 bg-gray-50 rounded-xl">
                      <div className="text-3xl font-bold mb-2">
                        {result.churn_prediction === 1 ? (
                          <span className="text-red-600">HIGH RISK</span>
                        ) : (
                          <span className="text-green-600">LOW RISK</span>
                        )}
                      </div>
                      <div className="text-sm text-gray-600">Churn Prediction</div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="text-center p-4 bg-blue-50 rounded-lg">
                        <div className="text-2xl font-bold text-blue-600">
                          {(result.churn_probability * 100).toFixed(1)}%
                        </div>
                        <div className="text-xs text-gray-600 mt-1">Churn Probability</div>
                      </div>
                      <div className="text-center p-4 bg-purple-50 rounded-lg">
                        <div className="text-2xl font-bold text-purple-600">
                          {(result.confidence * 100).toFixed(1)}%
                        </div>
                        <div className="text-xs text-gray-600 mt-1">Confidence</div>
                      </div>
                    </div>

                    <div className={`p-4 rounded-lg border-2 ${getRiskColor(result.risk_level)}`}>
                      <div className="font-semibold">Risk Level: {result.risk_level}</div>
                      <div className="text-sm mt-1">
                        {result.risk_level === 'High' && 'Immediate attention required'}
                        {result.risk_level === 'Medium' && 'Monitor closely'}
                        {result.risk_level === 'Low' && 'Customer likely to stay'}
                      </div>
                    </div>

                    <div className="text-xs text-gray-500 space-y-1 pt-4 border-t">
                      <div>Model: {result.model_version}</div>
                      <div>Predicted: {new Date(result.prediction_timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              )}

              {!result && !error && (
                <div className="bg-white rounded-2xl shadow-xl p-6">
                  <div className="text-center text-gray-500">
                    <TrendingUp className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                    <h3 className="text-lg font-medium mb-2">Ready to Predict</h3>
                    <p className="text-sm">Fill out the customer information and click "Predict Churn Risk" to see the analysis.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}