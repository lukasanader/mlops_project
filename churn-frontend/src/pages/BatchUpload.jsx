import { useState } from 'react';
import axios from 'axios';
import { Upload, FileText, Download, AlertCircle, CheckCircle, TrendingUp, Users, BarChart3 } from 'lucide-react';
import { API_BASE_URL } from "../config";

export default function BatchUpload() {
  const [file, setFile] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  function handleFileChange(e) {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setError(null);
  }

  function handleDrag(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.type === 'text/csv' || droppedFile.name.endsWith('.csv')) {
        setFile(droppedFile);
        setError(null);
      } else {
        setError('Please upload a CSV file only.');
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setPredictions([]);

    if (!file) {
      setError('Please upload a CSV file.');
      return;
    }

    try {
      setLoading(true);
      const text = await file.text();
      
      // Parse CSV with better error handling
      const rows = text.trim().split('\n');
      if (rows.length < 2) {
        throw new Error('CSV must contain at least a header row and one data row.');
      }
      
      const headers = rows[0].split(',').map(h => h.trim());
      const customers = rows.slice(1).map((row, index) => {
        const values = row.split(',').map(v => v.trim());
        if (values.length !== headers.length) {
          throw new Error(`Row ${index + 2} has ${values.length} columns, expected ${headers.length}`);
        }
        
        const obj = {};
        headers.forEach((h, i) => {
          if (['SeniorCitizen', 'tenure', 'MonthlyCharges', 'TotalCharges'].includes(h)) {
            const numValue = Number(values[i]);
            if (isNaN(numValue)) {
              throw new Error(`Invalid number "${values[i]}" in column "${h}" at row ${index + 2}`);
            }
            obj[h] = numValue;
          } else {
            obj[h] = values[i];
          }
        });
        return obj;
      });

      const response = await axios.post(`${API_BASE_URL}/predict/batch`, customers);
      setPredictions(response.data.predictions);
    } catch (err) {
      setError(err.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  }

  function downloadResults() {
    if (predictions.length === 0) return;
    
    const headers = ['Customer ID', 'Churn Prediction', 'Churn Probability', 'Risk Level', 'Confidence'];
    const csvContent = [
      headers.join(','),
      ...predictions.map(p => [
        p.customer_id,
        p.churn_prediction ? 'Yes' : 'No',
        (p.churn_probability * 100).toFixed(2) + '%',
        p.risk_level,
        (p.confidence * 100).toFixed(2) + '%'
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'churn_predictions.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const getRiskColor = (level) => {
    switch(level) {
      case 'High': return 'text-red-600 bg-red-50 px-2 py-1 rounded-full text-xs font-medium';
      case 'Medium': return 'text-yellow-600 bg-yellow-50 px-2 py-1 rounded-full text-xs font-medium';
      case 'Low': return 'text-green-600 bg-green-50 px-2 py-1 rounded-full text-xs font-medium';
      default: return 'text-gray-600 bg-gray-50 px-2 py-1 rounded-full text-xs font-medium';
    }
  };

  const stats = predictions.length > 0 ? {
    total: predictions.length,
    highRisk: predictions.filter(p => p.risk_level === 'High').length,
    churnPredicted: predictions.filter(p => p.churn_prediction === 1).length,
    avgProbability: (predictions.reduce((sum, p) => sum + p.churn_probability, 0) / predictions.length * 100).toFixed(1)
  } : null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center">
        <div className="flex items-center justify-center mb-4">
          <Upload className="h-10 w-10 text-blue-600 mr-3" />
          <h1 className="text-3xl font-bold text-gray-900">Batch Prediction Upload</h1>
        </div>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Upload a CSV file with customer data to get churn predictions for multiple customers at once
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Upload Section */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <h2 className="text-xl font-semibold mb-4 text-gray-800 flex items-center">
              <FileText className="h-5 w-5 mr-2 text-blue-600" />
              Upload CSV File
            </h2>
            
            {/* Drag and Drop Area */}
            <div
              className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 ${
                dragActive 
                  ? 'border-blue-500 bg-blue-50' 
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <Upload className={`h-12 w-12 mx-auto mb-4 ${dragActive ? 'text-blue-500' : 'text-gray-400'}`} />
              <div className="space-y-2">
                <p className="text-lg font-medium text-gray-700">
                  {file ? file.name : 'Drop your CSV file here'}
                </p>
                <p className="text-sm text-gray-500">
                  or click to browse files
                </p>
              </div>
              
              {/* File input as a styled button */}
              <div className="mt-4">
                <label className="inline-flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 cursor-pointer transition-colors duration-200">
                  <FileText className="h-4 w-4 mr-2" />
                  Choose File
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {file && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center">
                  <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                  <div>
                    <p className="text-sm font-medium text-green-800">{file.name}</p>
                    <p className="text-xs text-green-600">{(file.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={loading || !file}
              className="w-full mt-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-6 py-3 rounded-lg hover:from-blue-700 hover:to-indigo-700 font-medium transition-all duration-200 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                  Processing...
                </div>
              ) : (
                'Process Batch Predictions'
              )}
            </button>

            {/* CSV Format Help */}
            <div className="mt-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Expected CSV Format:</h3>
              <div className="text-xs text-gray-600 space-y-1">
                <p>• Headers: gender, SeniorCitizen, Partner, etc.</p>
                <p>• Numeric fields: SeniorCitizen, tenure, MonthlyCharges, TotalCharges</p>
                <p>• First row should contain column headers</p>
              </div>
            </div>
          </div>
        </div>

        {/* Results Section */}
        <div className="lg:col-span-2">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
              <div className="flex items-center">
                <AlertCircle className="h-6 w-6 text-red-600 mr-3" />
                <div>
                  <h3 className="text-lg font-semibold text-red-800">Processing Error</h3>
                  <p className="text-red-600 mt-1">{error}</p>
                </div>
              </div>
            </div>
          )}

          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-xl p-4 shadow-md">
                <div className="flex items-center">
                  <Users className="h-8 w-8 text-blue-600 mr-3" />
                  <div>
                    <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
                    <div className="text-sm text-gray-600">Total Customers</div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-md">
                <div className="flex items-center">
                  <TrendingUp className="h-8 w-8 text-red-600 mr-3" />
                  <div>
                    <div className="text-2xl font-bold text-gray-900">{stats.churnPredicted}</div>
                    <div className="text-sm text-gray-600">Churn Predicted</div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-md">
                <div className="flex items-center">
                  <AlertCircle className="h-8 w-8 text-orange-600 mr-3" />
                  <div>
                    <div className="text-2xl font-bold text-gray-900">{stats.highRisk}</div>
                    <div className="text-sm text-gray-600">High Risk</div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 shadow-md">
                <div className="flex items-center">
                  <BarChart3 className="h-8 w-8 text-purple-600 mr-3" />
                  <div>
                    <div className="text-2xl font-bold text-gray-900">{stats.avgProbability}%</div>
                    <div className="text-sm text-gray-600">Avg Probability</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {predictions.length > 0 && (
            <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-800">Prediction Results</h3>
                <button
                  onClick={downloadResults}
                  className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors duration-200"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download CSV
                </button>
              </div>
              
              <div className="overflow-x-auto max-h-96">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Customer ID
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Churn Prediction
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Probability
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Risk Level
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Confidence
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {predictions.map(({ customer_id, churn_prediction, churn_probability, risk_level, confidence }, idx) => (
                      <tr key={idx} className="hover:bg-gray-50 transition-colors duration-150">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {customer_id}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            churn_prediction ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                          }`}>
                            {churn_prediction ? 'Yes' : 'No'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <div className="flex items-center">
                            <div className="w-16 bg-gray-200 rounded-full h-2 mr-2">
                              <div 
                                className="bg-blue-600 h-2 rounded-full" 
                                style={{ width: `${churn_probability * 100}%` }}
                              ></div>
                            </div>
                            {(churn_probability * 100).toFixed(1)}%
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <span className={getRiskColor(risk_level)}>
                            {risk_level}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {(confidence * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!predictions.length && !error && !loading && (
            <div className="bg-white rounded-2xl shadow-xl p-12 text-center">
              <BarChart3 className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Predictions Yet</h3>
              <p className="text-gray-600">Upload a CSV file to see batch prediction results here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}