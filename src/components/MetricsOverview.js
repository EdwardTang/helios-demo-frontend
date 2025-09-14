import React from 'react';

const MetricsOverview = ({ metrics, isConnected }) => {
  return (
    <div className="component-placeholder">
      <h2>📊 Metrics Overview</h2>
      <p>Real-time system metrics and performance indicators</p>
      <div className="status">
        Status: {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
      </div>
      {metrics && (
        <div className="metrics-summary">
          <p>Active Universes: {metrics.activeUniverses || 0}</p>
          <p>Total Operations: {metrics.totalOperations || 0}</p>
        </div>
      )}
    </div>
  );
};

export default MetricsOverview;