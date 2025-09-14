import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast, Toaster } from 'react-hot-toast';
import {
  Activity,
  Zap,
  Database,
  Cpu,
  Globe,
  BarChart3,
  Settings,
  Play,
  Pause,
  RefreshCw
} from 'lucide-react';

// Components
import Header from './components/Header';
import MetricsOverview from './components/MetricsOverview';
import PerformanceCharts from './components/PerformanceCharts';
import UniverseManager from './components/UniverseManager';
import RealTimeMonitor from './components/RealTimeMonitor';
import BenchmarkRunner from './components/BenchmarkRunner';
import SystemStatus from './components/SystemStatus';

// Hooks
import { useSocket } from './hooks/useSocket';
import { useHeliosAPI } from './hooks/useHeliosAPI';

// Styles
import './styles/App.css';

const App = () => {
  // State management
  const [currentView, setCurrentView] = useState('overview');
  const [isConnected, setIsConnected] = useState(false);
  const [systemMetrics, setSystemMetrics] = useState(null);
  const [realTimeData, setRealTimeData] = useState([]);
  const [isAutoRefresh, setIsAutoRefresh] = useState(true);

  // Custom hooks
  const socket = useSocket(process.env.REACT_APP_API_URL);
  const { metrics, createUniverses, runBenchmarks, loading, error } = useHeliosAPI();

  // Connection status
  useEffect(() => {
    if (socket) {
      socket.on('connect', () => {
        setIsConnected(true);
        toast.success('Connected to Helios Engine');
      });

      socket.on('disconnect', () => {
        setIsConnected(false);
        toast.error('Disconnected from Helios Engine');
      });

      socket.on('metrics:update', (data) => {
        setSystemMetrics(data);
        setRealTimeData(prev => [...prev.slice(-29), data]); // Keep last 30 points
      });

      socket.on('universes:created', (data) => {
        toast.success(`Created ${data.count} universes in ${data.executionTime.toFixed(2)}ms`);
      });

      socket.on('universe:operation', (data) => {
        toast.success(`Operation completed: ${data.operation}`);
      });

      return () => {
        socket.off('connect');
        socket.off('disconnect');
        socket.off('metrics:update');
        socket.off('universes:created');
        socket.off('universe:operation');
      };
    }
  }, [socket]);

  // Auto-refresh metrics
  useEffect(() => {
    let interval;
    if (isAutoRefresh && isConnected) {
      interval = setInterval(() => {
        if (socket) {
          socket.emit('metrics:subscribe');
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [isAutoRefresh, isConnected, socket]);

  // Navigation items
  const navigationItems = [
    {
      id: 'overview',
      label: 'Overview',
      icon: BarChart3,
      description: 'System overview and key metrics'
    },
    {
      id: 'performance',
      label: 'Performance',
      icon: Zap,
      description: 'Real-time performance analytics'
    },
    {
      id: 'universes',
      label: 'Universes',
      icon: Globe,
      description: 'Universe management and operations'
    },
    {
      id: 'monitoring',
      label: 'Monitoring',
      icon: Activity,
      description: 'Live system monitoring'
    },
    {
      id: 'benchmarks',
      label: 'Benchmarks',
      icon: Cpu,
      description: 'Performance benchmarking tools'
    },
    {
      id: 'system',
      label: 'System',
      icon: Database,
      description: 'System status and configuration'
    }
  ];

  // Render current view
  const renderCurrentView = () => {
    const viewProps = {
      metrics: systemMetrics,
      realTimeData,
      isConnected,
      socket,
      createUniverses,
      runBenchmarks
    };

    switch (currentView) {
      case 'overview':
        return <MetricsOverview {...viewProps} />;
      case 'performance':
        return <PerformanceCharts {...viewProps} />;
      case 'universes':
        return <UniverseManager {...viewProps} />;
      case 'monitoring':
        return <RealTimeMonitor {...viewProps} />;
      case 'benchmarks':
        return <BenchmarkRunner {...viewProps} />;
      case 'system':
        return <SystemStatus {...viewProps} />;
      default:
        return <MetricsOverview {...viewProps} />;
    }
  };

  return (
    <div className="app">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#1a1a2e',
            color: '#ffffff',
            border: '1px solid #333',
          },
          success: {
            iconTheme: {
              primary: '#00f5ff',
              secondary: '#1a1a2e',
            },
          },
          error: {
            iconTheme: {
              primary: '#ff6b6b',
              secondary: '#1a1a2e',
            },
          },
        }}
      />

      <Header
        isConnected={isConnected}
        systemMetrics={systemMetrics}
        isAutoRefresh={isAutoRefresh}
        onToggleAutoRefresh={() => setIsAutoRefresh(!isAutoRefresh)}
      />

      <div className="app-layout">
        {/* Sidebar Navigation */}
        <nav className="sidebar">
          <div className="sidebar-header">
            <div className="logo">
              <div className="logo-icon">
                <Zap className="w-8 h-8 text-cyan-400" />
              </div>
              <div className="logo-text">
                <h1>Helios</h1>
                <span>Demo Dashboard</span>
              </div>
            </div>
          </div>

          <div className="navigation">
            {navigationItems.map((item) => (
              <motion.button
                key={item.id}
                className={`nav-item ${currentView === item.id ? 'active' : ''}`}
                onClick={() => setCurrentView(item.id)}
                whileHover={{ x: 4 }}
                whileTap={{ scale: 0.98 }}
              >
                <item.icon className="nav-icon" />
                <div className="nav-content">
                  <span className="nav-label">{item.label}</span>
                  <span className="nav-description">{item.description}</span>
                </div>
              </motion.button>
            ))}
          </div>

          {/* Connection Status */}
          <div className="sidebar-footer">
            <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
              <div className="status-indicator" />
              <div className="status-text">
                <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
                <span className="status-detail">
                  {isConnected ? 'Live data streaming' : 'Attempting to reconnect...'}
                </span>
              </div>
            </div>

            {/* Auto-refresh toggle */}
            <div className="controls">
              <button
                className={`control-btn ${isAutoRefresh ? 'active' : ''}`}
                onClick={() => setIsAutoRefresh(!isAutoRefresh)}
                title="Toggle auto-refresh"
              >
                {isAutoRefresh ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Resume</span>
                  </>
                )}
              </button>

              <button
                className="control-btn"
                onClick={() => {
                  if (socket) {
                    socket.emit('metrics:subscribe');
                    toast.success('Refreshed metrics');
                  }
                }}
                title="Refresh now"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </nav>

        {/* Main Content */}
        <main className="main-content">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className="view-container"
            >
              {renderCurrentView()}
            </motion.div>
          </AnimatePresence>

          {/* Loading overlay */}
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="loading-overlay"
            >
              <div className="loading-spinner">
                <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
              </div>
              <div className="loading-text">Processing request...</div>
            </motion.div>
          )}

          {/* Error display */}
          {error && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="error-banner"
            >
              <div className="error-content">
                <span>⚠️ {error}</span>
                <button onClick={() => window.location.reload()}>
                  Reload App
                </button>
              </div>
            </motion.div>
          )}
        </main>
      </div>

      {/* Performance indicator */}
      {systemMetrics && (
        <div className="performance-indicator">
          <div className="indicator-item">
            <Zap className="w-4 h-4" />
            <span>VST: {systemMetrics.vstLatency || '< 70μs'}</span>
          </div>
          <div className="indicator-item">
            <Database className="w-4 h-4" />
            <span>Memory: {systemMetrics.memoryEfficiency || '1000x'}</span>
          </div>
          <div className="indicator-item">
            <Activity className="w-4 h-4" />
            <span>Active: {systemMetrics.activeUniverses || 0}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;