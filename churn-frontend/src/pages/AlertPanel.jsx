export default function AlertsPanel({ alerts }) {
  if (!alerts || alerts.length === 0)
    return <p className="bg-green-100 text-green-700 p-4 rounded">No alerts — all clear!</p>;

  return (
    <div className="bg-red-100 p-4 rounded border border-red-400">
      <h2 className="text-xl font-semibold mb-2 text-red-700">Alerts</h2>
      <ul className="list-disc list-inside space-y-1">
        {alerts.map((alert, i) => (
          <li key={i}>
            <strong>{alert.type}</strong>: {alert.message} <em>({new Date(alert.timestamp).toLocaleString()})</em>
          </li>
        ))}
      </ul>
    </div>
  );
}
