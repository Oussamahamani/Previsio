import { useState } from 'react';

interface Risk {
  id: string;
  riskType: string;
  confidence: number;
  riskLevel: string;
  summary: string;
  sourceUrl: string;
  country: string;
  formattedConfidence: string;
  riskColor: string;
  eventDate?: string | null;
}

interface RiskAlertsProps {
  risks: Risk[];
  onFilterChange?: (timeFilter: string, riskLevel: string) => void;
  onDismissRisk?: (riskId: string, reason?: string) => Promise<boolean>;
  isLoading?: boolean;
}

export default function RiskAlerts({ risks, onFilterChange, onDismissRisk, isLoading = false }: RiskAlertsProps) {
  const [timeFilter, setTimeFilter] = useState('hour');
  const [riskLevel, setRiskLevel] = useState('all');
  const [dismissingRisks, setDismissingRisks] = useState<Set<string>>(new Set());

  const handleFilterChange = (newTimeFilter: string, newRiskLevel: string) => {
    setTimeFilter(newTimeFilter);
    setRiskLevel(newRiskLevel);
    if (onFilterChange) {
      onFilterChange(newTimeFilter, newRiskLevel);
    }
  };

  const handleDismissRisk = async (riskId: string, reason: string = 'dismissed') => {
    if (!onDismissRisk) return;

    setDismissingRisks(prev => new Set(prev).add(riskId));

    try {
      const success = await onDismissRisk(riskId, reason);
      if (!success) {
        // Handle error - could show a toast notification
        console.error('Failed to dismiss risk');
      }
    } catch (error) {
      console.error('Error dismissing risk:', error);
    } finally {
      setDismissingRisks(prev => {
        const newSet = new Set(prev);
        newSet.delete(riskId);
        return newSet;
      });
    }
  };

  const getTimeAgo = (risk: Risk) => {
    if (risk.eventDate) {
      // Use real event timestamp from GDELT data
      const eventTime = new Date(risk.eventDate);
      const now = new Date();
      const diffMs = now.getTime() - eventTime.getTime();
      const diffMinutes = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMinutes < 60) {
        return `${diffMinutes} min ago`;
      } else if (diffHours < 24) {
        return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
      } else {
        return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
      }
    } else {
      // Fallback: Use risk ID to create consistent timing if no event date
      const baseMinutes = parseInt(risk.id.slice(-3), 16) % 180; // 0-180 minutes
      if (baseMinutes < 60) {
        return `${baseMinutes} min ago`;
      } else {
        const hours = Math.floor(baseMinutes / 60);
        return `${hours} hour${hours > 1 ? 's' : ''} ago`;
      }
    }
  };

  const getRiskIcon = (riskType: string) => {
    const icons: Record<string, string> = {
      'Political': '🏛️',
      'Economic': '📈',
      'Natural Disaster': '🌪️',
      'Infrastructure': '🏗️',
      'Supply Chain': '🚛',
      'Security': '🔒',
      'Environmental': '🌱',
      'Transportation': '🚢',
      'Labor': '👥',
      'default': '⚠️'
    };
    return icons[riskType] || icons.default;
  };

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900">Live Risk Alerts</h2>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isLoading ? 'bg-blue-500 animate-spin' : 'bg-red-500 animate-pulse'}`}></div>
            <span className="text-sm text-gray-600">{isLoading ? 'Updating...' : 'Real-time'}</span>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Time Filter */}
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-700 mb-1">Time Range</label>
            <select
              value={timeFilter}
              onChange={(e) => handleFilterChange(e.target.value, riskLevel)}
              disabled={isLoading}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="hour">Last Hour</option>
              <option value="day">Last 24 Hours</option>
              <option value="week">Last Week</option>
              <option value="all">All Time</option>
            </select>
          </div>

          {/* Risk Level Filter */}
          <div className="flex-1">
            <label className="block text-xs font-medium text-gray-700 mb-1">Risk Level</label>
            <select
              value={riskLevel}
              onChange={(e) => handleFilterChange(timeFilter, e.target.value)}
              disabled={isLoading}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="all">All Levels</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          {/* Results Counter */}
          <div className="flex items-end">
            <div className="px-3 py-2 bg-gray-100 rounded-md text-sm text-gray-700 font-medium">
              {risks.length} alerts
            </div>
          </div>
        </div>
      </div>

      <div className="max-h-96 overflow-y-auto relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10">
            <div className="flex items-center space-x-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
              <span className="text-sm text-gray-600">Loading alerts...</span>
            </div>
          </div>
        )}
        {risks.length === 0 && !isLoading ? (
          <div className="p-6 text-center text-gray-500">
            <div className="text-4xl mb-2">✅</div>
            <p>No active risk alerts</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {risks.map((risk) => (
              <div key={risk.id} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0">
                    <div className="text-xl">{getRiskIcon(risk.riskType)}</div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center space-x-2">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            risk.riskLevel === 'HIGH'
                              ? 'bg-red-100 text-red-800'
                              : risk.riskLevel === 'MEDIUM'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-green-100 text-green-800'
                          }`}
                        >
                          {risk.riskLevel}
                        </span>
                        <span className="text-sm font-medium text-gray-900">
                          {risk.country}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">{getTimeAgo(risk)}</span>
                    </div>

                    <h3 className="text-sm font-medium text-gray-900 mb-1">
                      {risk.riskType}
                    </h3>

                    <p className="text-sm text-gray-600 line-clamp-3 mb-2">
                      {risk.summary}
                    </p>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-gray-500">
                          Confidence: {risk.formattedConfidence}
                        </span>
                      </div>

                      <div className="flex items-center space-x-2">
                        {risk.sourceUrl && (
                          <a
                            href={risk.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            View Source →
                          </a>
                        )}

                        {onDismissRisk && (
                          <button
                            onClick={() => handleDismissRisk(risk.id)}
                            disabled={dismissingRisks.has(risk.id)}
                            className="text-xs text-gray-500 hover:text-red-600 hover:bg-red-50 px-2 py-1 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Dismiss this alert"
                          >
                            {dismissingRisks.has(risk.id) ? (
                              <>
                                <span className="inline-block animate-spin">⟳</span>
                                Dismissing...
                              </>
                            ) : (
                              <>
                                ✕ Dismiss
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {risks.length > 10 && (
        <div className="p-4 border-t border-gray-200 text-center">
          <button className="text-sm text-blue-600 hover:text-blue-800 font-medium">
            View All {risks.length} Alerts →
          </button>
        </div>
      )}
    </div>
  );
}