export default function SummaryStats({ stats }) {
  if (!stats) return null;

  // Example stats: { total_predictions: 12345, avg_accuracy: 0.91, last_drift_score: 0.12 }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-6">
      <div className="bg-white p-4 rounded shadow text-center">
        <p className="text-gray-500">Total Predictions</p>
        <p className="text-2xl font-bold">{stats.total_predictions?.toLocaleString() || "N/A"}</p>
      </div>
      <div className="bg-white p-4 rounded shadow text-center">
        <p className="text-gray-500">Average Accuracy</p>
        <p className="text-2xl font-bold">{(stats.avg_accuracy * 100).toFixed(2) || "N/A"}%</p>
      </div>
      <div className="bg-white p-4 rounded shadow text-center">
        <p className="text-gray-500">Last Drift Score</p>
        <p className="text-2xl font-bold">{(stats.last_drift_score * 100).toFixed(2) || "N/A"}%</p>
      </div>
    </div>
  );
}
