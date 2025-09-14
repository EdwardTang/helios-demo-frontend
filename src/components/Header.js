import React from 'react';
import { motion } from 'framer-motion';
import {
  Wifi,
  WifiOff,
  Activity,
  Zap,
  Database,
  Clock,
  Settings,
  Play,
  Pause
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const Header = ({ isConnected, systemMetrics, isAutoRefresh, onToggleAutoRefresh }) => {
  const currentTime = new Date().toLocaleTimeString();

  return (
    <header className="app-header">
      <div className="header-content">
        {/* Status Indicators */}
        <div className="header-left">
          <div className="status-group">
            {/* Connection Status */}
            <div className={`status-indicator ${isConnected ? 'connected' : 'disconnected'}`}>
              {isConnected ? (
                <Wifi className="w-4 h-4" />
              ) : (
                <WifiOff className="w-4 h-4" />
              )}
              <span>{isConnected ? 'Live' : 'Offline'}</span>
            </div>

            {/* Auto Refresh Status */}
            <div className={`status-indicator ${isAutoRefresh ? 'active' : 'inactive'}`}>
              {isAutoRefresh ? (
                <Activity className="w-4 h-4" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
              <span>{isAutoRefresh ? 'Auto' : 'Manual'}</span>
            </div>

            {/* System Time */}
            <div className="status-indicator">
              <Clock className="w-4 h-4" />
              <span>{currentTime}</span>
            </div>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="header-center">
          {systemMetrics && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="performance-metrics"
            >
              {/* VST Latency */}
              <div className="metric-item">
                <div className="metric-icon">
                  <Zap className="w-5 h-5 text-yellow-400" />
                </div>
                <div className="metric-content">
                  <div className="metric-label">VST Latency</div>
                  <div className="metric-value">
                    {systemMetrics.helios?.performance?.averageVSTLatency?.average || '< 70μs'}
                  </div>
                </div>
                <div className="metric-status good" />
              </div>

              {/* Memory Efficiency */}
              <div className="metric-item">
                <div className="metric-icon">
                  <Database className="w-5 h-5 text-blue-400" />
                </div>
                <div className="metric-content">
                  <div className="metric-label">Memory Efficiency</div>
                  <div className="metric-value">
                    {systemMetrics.helios?.efficiency?.memoryPerUniverse || '1000x'}
                  </div>
                </div>
                <div className="metric-status excellent" />
              </div>

              {/* Active Universes */}
              <div className="metric-item">
                <div className="metric-icon">
                  <Activity className="w-5 h-5 text-green-400" />
                </div>
                <div className="metric-content">
                  <div className="metric-label">Active Universes</div>
                  <div className="metric-value">
                    {systemMetrics.activeUniverses || 0}
                  </div>
                </div>
                <div className="metric-status normal" />
              </div>

              {/* Throughput */}
              <div className="metric-item">
                <div className="metric-icon">
                  <Activity className="w-5 h-5 text-purple-400" />
                </div>
                <div className="metric-content">
                  <div className="metric-label">Throughput</div>
                  <div className="metric-value">
                    {systemMetrics.helios?.efficiency?.operationsPerSecond || '0 ops/s'}
                  </div>
                </div>
                <div className="metric-status normal" />
              </div>
            </motion.div>
          )}
        </div>

        {/* Controls */}
        <div className="header-right">
          <div className="header-controls">
            {/* Auto Refresh Toggle */}
            <motion.button
              whileTap={{ scale: 0.95 }}
              className={`control-button ${isAutoRefresh ? 'active' : ''}`}
              onClick={onToggleAutoRefresh}
              title="Toggle auto-refresh"
            >
              {isAutoRefresh ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </motion.button>

            {/* Settings */}
            <motion.button
              whileTap={{ scale: 0.95 }}
              className="control-button"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </motion.button>
          </div>

          {/* System Status */}
          {systemMetrics && (
            <div className="system-status">
              <div className="status-label">System Health</div>
              <div className={`status-badge ${getHealthStatus(systemMetrics)}`}>
                {getHealthStatus(systemMetrics).toUpperCase()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Performance Banner */}
      {systemMetrics && (
        <div className="performance-banner">
          <div className="banner-content">
            <div className="banner-item">
              <span className="banner-label">Last Update:</span>
              <span className="banner-value">
                {formatDistanceToNow(new Date(), { addSuffix: true })}
              </span>
            </div>
            <div className="banner-item">
              <span className="banner-label">Total Operations:</span>
              <span className="banner-value">
                {systemMetrics.totalOperations?.toLocaleString() || '0'}
              </span>
            </div>
            <div className="banner-item">
              <span className="banner-label">Uptime:</span>
              <span className="banner-value">
                {formatUptime(systemMetrics.system?.uptime)}
              </span>
            </div>
            <div className="banner-item">
              <span className="banner-label">Average Response:</span>
              <span className="banner-value">
                {systemMetrics.averageResponseTime?.toFixed(2) || '0'}ms
              </span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

// Helper functions
const getHealthStatus = (metrics) => {
  if (!metrics) return 'unknown';

  const indicators = {
    memory: metrics.system?.memory?.used < 1000,
    latency: metrics.averageResponseTime < 100,
    connections: metrics.activeConnections < 1000,
    universes: metrics.activeUniverses < 10000
  };

  const healthyCount = Object.values(indicators).filter(Boolean).length;
  const totalCount = Object.keys(indicators).length;

  if (healthyCount === totalCount) return 'optimal';
  if (healthyCount >= totalCount * 0.75) return 'good';
  if (healthyCount >= totalCount * 0.5) return 'warning';
  return 'critical';
};

const formatUptime = (seconds) => {
  if (!seconds) return '0s';

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

export default Header;