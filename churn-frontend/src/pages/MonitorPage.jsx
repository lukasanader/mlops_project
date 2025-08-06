import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { Activity, TrendingUp, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import { API_BASE_URL } from '../config'; // Ensure you have a config file with your API base URL
 // Replace with your actual API base URL

export default function MonitorPage() {
  const [status, setStatus] = useState(null);
  const [driftMetrics, setDriftMetrics] = useState([]);
  const [performanceMetrics, setPerformanceMetrics] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      
      // Fetch all monitoring data
      const [statusRes, driftRes, performanceRes, summaryRes] = await Promise.all([
        fetch(`${API_BASE_URL}/model/status`),
        fetch(`${API_BASE_URL}/monitoring/drift?days=30`),
        fetch(`${API_BASE_URL}/monitoring/performance?days=30`),
        fetch(`${API_BASE_URL}/monitoring/summary`)
      ]);

      if (!statusRes.ok || !driftRes.ok || !performanceRes.ok || !summaryRes.ok) {
        throw new Error('Failed to fetch monitoring data');
      }

      const [statusData, driftData, performanceData, summaryData] = await Promise.all([
        statusRes.json(),
        driftRes.json(),
        performanceRes.json(),
        summaryRes.json()
      ]);

      setStatus(statusData);
      setDriftMetrics(driftData.drift_metrics || []);
      setPerformanceMetrics(performanceData.performance_metrics || []);
      setSummary(summaryData);
      setLastUpdated(new Date().toLocaleString());
      setError(null);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(fetchAllData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Process drift data for charts
  const processDriftData = () => {
    const featureGroups = {};
    
    driftMetrics.forEach(metric => {
      if (!featureGroups[metric.feature_name]) {
        featureGroups[metric.feature_name] = [];
      }
      featureGroups[metric.feature_name].push({
        timestamp: new Date(metric.timestamp).toLocaleDateString(),
        p_value: metric.p_value,
        is_drifted: Number(metric.p_value) < 0.1,
        ks_statistic: metric.ks_statistic
      });
    });

    return featureGroups;
  };

  // Process performance data for charts
  const processPerformanceData = () => {
    return performanceMetrics.map(metric => ({
      timestamp: new Date(metric.timestamp).toLocaleDateString(),
      accuracy: metric.accuracy,
      precision: metric.precision,
      recall: metric.recall,
      f1_score: metric.f1_score,
      auc_score: metric.auc_score
    })).reverse(); // Show oldest to newest
  };

  // Drift summary for pie chart
  const getDriftSummaryData = () => {
    if (!driftMetrics.length) return [];
    
    const driftedCount = driftMetrics.filter(m => m.is_drifted).length;
    const stableCount = driftMetrics.length - driftedCount;
    
    return [
      { name: 'Stable', value: stableCount, color: '#10B981' },
      { name: 'Drifted', value: driftedCount, color: '#EF4444' }
    ];
  };

  const COLORS = ['#10B981', '#EF4444'];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex items-center space-x-2">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
          <span className="text-lg">Loading monitoring data...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <AlertTriangle className="w-5 h-5 text-red-600 mr-2" />
            <span className="text-red-800 font-medium">Error: {error}</span>
          </div>
          <button 
            onClick={fetchAllData}
            className="mt-3 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const driftData = processDriftData();
  const performanceData = processPerformanceData();
  const driftSummaryData = getDriftSummaryData();

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Model Monitoring Dashboard</h1>
          <p className="text-gray-600">Real-time monitoring of model performance and data drift</p>
        </div>
        <div className="text-right">
          <button 
            onClick={fetchAllData}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </button>
          {lastUpdated && (
            <p className="text-sm text-gray-500 mt-1">Last updated: {lastUpdated}</p>
          )}
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
              status?.model_loaded ? 'bg-green-100' : 'bg-red-100'
            }`}>
              {status?.model_loaded ? 
                <CheckCircle className="w-6 h-6 text-green-600" /> : 
                <AlertTriangle className="w-6 h-6 text-red-600" />
              }
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Model Status</p>
              <p className={`text-lg font-semibold ${
                status?.model_loaded ? 'text-green-600' : 'text-red-600'
              }`}>
                {status?.model_loaded ? 'Active' : 'Inactive'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Latest Accuracy</p>
              <p className="text-lg font-semibold text-blue-600">
                {summary?.latest_performance?.accuracy ? 
                  `${(summary.latest_performance.accuracy * 100).toFixed(1)}%` : 
                  'N/A'
                }
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
              summary?.drift_summary?.drift_rate > 20 ? 'bg-red-100' : 'bg-green-100'
            }`}>
              <Activity className="w-6 h-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Drift Rate (7d)</p>
              <p className={`text-lg font-semibold ${
                summary?.drift_summary?.drift_rate > 20 ? 'text-red-600' : 'text-green-600'
              }`}>
                {summary?.drift_summary?.drift_rate?.toFixed(1) || 0}%
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="w-12 h-12 rounded-lg bg-purple-100 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600">Model Version</p>
              <p className="text-lg font-semibold text-purple-600">
                {status?.model_version || 'Unknown'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Model Performance Chart */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Model Performance Over Time</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={performanceData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="timestamp" />
              <YAxis domain={[0, 1]} />
              <Tooltip formatter={(value) => [`${(value * 100).toFixed(1)}%`, '']} />
              <Legend />
              <Line type="monotone" dataKey="accuracy" stroke="#3B82F6" strokeWidth={2} name="Accuracy" />
              <Line type="monotone" dataKey="precision" stroke="#10B981" strokeWidth={2} name="Precision" />
              <Line type="monotone" dataKey="recall" stroke="#F59E0B" strokeWidth={2} name="Recall" />
              <Line type="monotone" dataKey="f1_score" stroke="#8B5CF6" strokeWidth={2} name="F1 Score" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Drift Status Overview */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Drift Status Overview</h3>
          <div className="flex items-center justify-center h-64">
            {driftSummaryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={driftSummaryData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {driftSummaryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-gray-500">No drift data available</p>
            )}
          </div>
        </div>
      </div>

      {/* Feature Drift Charts */}
      {Object.keys(driftData).length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Feature Drift Analysis</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {Object.entries(driftData).map(([feature, data]) => (
              <div key={feature} className="border rounded-lg p-4">
                <h4 className="font-medium text-gray-800 mb-3">{feature}</h4>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" />
                    <YAxis />
                    <Tooltip />
                    <Bar 
                      dataKey="p_value" 
                      fill={(entry) => entry?.is_drifted ? "#EF4444" : "#10B981"}
                      name="P-Value"
                    />
                  </BarChart>
                </ResponsiveContainer>
                <div className="mt-2 flex items-center justify-between text-sm">
                  <span className="text-gray-600">Threshold: 0.1</span>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    data.some(d => d.is_drifted) ? 
                    'bg-red-100 text-red-800' : 
                    'bg-green-100 text-green-800'
                  }`}>
                    {data.some(d => d.is_drifted) ? 'Drift Detected' : 'Stable'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h3>
        <div className="space-y-3">
          {driftMetrics.slice(0, 5).map((metric, index) => (
            <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center">
                <div className={`w-3 h-3 rounded-full mr-3 ${
                  metric.is_drifted ? 'bg-red-500' : 'bg-green-500'
                }`}></div>
                <div>
                  <p className="font-medium text-gray-900">{metric.feature_name}</p>
                  <p className="text-sm text-gray-600">
                    P-value: {metric.p_value.toFixed(4)} | KS: {metric.ks_statistic.toFixed(4)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600">
                  {new Date(metric.timestamp).toLocaleDateString()}
                </p>
                <span className={`text-xs px-2 py-1 rounded ${
                  metric.is_drifted ? 
                  'bg-red-100 text-red-800' : 
                  'bg-green-100 text-green-800'
                }`}>
                  {metric.is_drifted ? 'Drifted' : 'Stable'}
                </span>
              </div>
            </div>
          ))}
          {driftMetrics.length === 0 && (
            <p className="text-gray-500 text-center py-4">No recent activity</p>
          )}
        </div>
      </div>
    </div>
  );
}