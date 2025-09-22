'use client';

import { useState } from 'react';

interface RiskDetail {
  risk_type: string;
  confidence_percentage: number;
  final_risk_level: string;
  risk_summary: string;
  source_url: string;
}

interface Supplier {
  id: string;
  name: string;
  category: string;
  country: string;
  importanceLevel: string;
  actionRequired: string;
  riskCount: number;
  maxConfidence: number;
  riskTypes: string;
  topRiskSummary: string;
  potentialLossFormatted: string;
  customers: string;
  actionColor: string;
  riskScore: number;
  riskDetails?: RiskDetail[];
}

interface SupplierTableProps {
  suppliers: Supplier[];
}

export default function SupplierTable({ suppliers }: SupplierTableProps) {
  const [sortBy, setSortBy] = useState<keyof Supplier>('riskScore');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [filterBy, setFilterBy] = useState<string>('all');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [loadingDetails, setLoadingDetails] = useState<Set<string>>(new Set());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [supplierDetails, setSupplierDetails] = useState<Map<string, any>>(new Map());

  const handleSort = (column: keyof Supplier) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  const filteredSuppliers = suppliers.filter(supplier => {
    if (filterBy === 'all') return true;
    if (filterBy === 'at-risk') return supplier.riskCount > 0;
    if (filterBy === 'critical') return supplier.importanceLevel === 'CRITICAL';
    if (filterBy === 'immediate-action') return supplier.actionRequired === 'IMMEDIATE_ACTION';
    return true;
  });

  const sortedSuppliers = [...filteredSuppliers].sort((a, b) => {
    let aValue = a[sortBy];
    let bValue = b[sortBy];

    // Handle undefined values
    if (aValue === undefined) aValue = '';
    if (bValue === undefined) bValue = '';

    if (typeof aValue === 'string') {
      aValue = aValue.toLowerCase();
      bValue = (bValue as string).toLowerCase();
    }

    if (sortOrder === 'asc') {
      return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
    } else {
      return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
    }
  });

  const getImportanceColor = (level: string) => {
    switch (level) {
      case 'CRITICAL': return 'bg-red-100 text-red-800';
      case 'HIGH': return 'bg-orange-100 text-orange-800';
      case 'MEDIUM': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'IMMEDIATE_ACTION': return 'bg-red-100 text-red-800';
      case 'MONITOR_CLOSELY': return 'bg-orange-100 text-orange-800';
      case 'WATCH': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-green-100 text-green-800';
    }
  };

  const toggleRowExpansion = async (supplierId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(supplierId)) {
      newExpanded.delete(supplierId);
    } else {
      newExpanded.add(supplierId);

      // Fetch detailed risk data if not already loaded
      if (!supplierDetails.has(supplierId)) {
        setLoadingDetails(prev => new Set(prev).add(supplierId));

        try {
          const response = await fetch(`/api/supplier-risk-details?supplierId=${supplierId}&timeFilter=week`);
          const result = await response.json();

          if (result.success) {
            setSupplierDetails(prev => new Map(prev).set(supplierId, result.data));
          }
        } catch (error) {
          console.error('Error fetching supplier details:', error);
        } finally {
          setLoadingDetails(prev => {
            const newSet = new Set(prev);
            newSet.delete(supplierId);
            return newSet;
          });
        }
      }
    }
    setExpandedRows(newExpanded);
  };

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-900">Supplier Risk Assessment</h2>

          <div className="flex items-center space-x-4">
            {/* Filter dropdown */}
            <select
              value={filterBy}
              onChange={(e) => setFilterBy(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Suppliers</option>
              <option value="at-risk">At Risk</option>
              <option value="critical">Critical</option>
              <option value="immediate-action">Immediate Action</option>
            </select>

            <span className="text-sm text-gray-600">
              {sortedSuppliers.length} of {suppliers.length} suppliers
            </span>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th
                onClick={() => handleSort('name')}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
              >
                Supplier
                {sortBy === 'name' && (
                  <span className="ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                )}
              </th>
              <th
                onClick={() => handleSort('country')}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
              >
                Location
                {sortBy === 'country' && (
                  <span className="ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                )}
              </th>
              <th
                onClick={() => handleSort('importanceLevel')}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
              >
                Importance
                {sortBy === 'importanceLevel' && (
                  <span className="ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                )}
              </th>
              <th
                onClick={() => handleSort('riskScore')}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
              >
                Risk Score
                {sortBy === 'riskScore' && (
                  <span className="ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                )}
              </th>
              <th
                onClick={() => handleSort('actionRequired')}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
              >
                Action Required
                {sortBy === 'actionRequired' && (
                  <span className="ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                )}
              </th>
              <th
                onClick={() => handleSort('potentialLossFormatted')}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
              >
                Potential Loss
                {sortBy === 'potentialLossFormatted' && (
                  <span className="ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
                )}
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Risk Details & Sources
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {sortedSuppliers.map((supplier) => (
              <>
                <tr key={supplier.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {supplier.name}
                      </div>
                      <div className="text-sm text-gray-500">{supplier.category}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {supplier.country}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getImportanceColor(supplier.importanceLevel)}`}>
                      {supplier.importanceLevel}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="text-sm font-medium text-gray-900">
                        {supplier.riskScore}
                      </div>
                      <div className="ml-2 w-16 bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${
                            supplier.riskScore >= 70
                              ? 'bg-red-500'
                              : supplier.riskScore >= 40
                              ? 'bg-yellow-500'
                              : 'bg-green-500'
                          }`}
                          style={{ width: `${supplier.riskScore}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getActionColor(supplier.actionRequired)}`}>
                      {supplier.actionRequired.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {supplier.potentialLossFormatted}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium">{supplier.riskCount}</span>
                          <span className="text-gray-500">risks</span>
                          {supplier.maxConfidence > 0 && (
                            <>
                              <span className="text-gray-500">•</span>
                              <span className="text-gray-500">{supplier.maxConfidence}% confidence</span>
                            </>
                          )}
                        </div>
                        <button
                          onClick={() => toggleRowExpansion(supplier.id)}
                          disabled={loadingDetails.has(supplier.id)}
                          className="text-blue-600 hover:text-blue-800 text-xs font-medium flex items-center space-x-1 disabled:opacity-50"
                        >
                          <span>
                            {loadingDetails.has(supplier.id) ? 'Loading...' : 'View Details'}
                          </span>
                          <span className={`transform transition-transform ${expandedRows.has(supplier.id) ? 'rotate-180' : ''}`}>
                            ↓
                          </span>
                        </button>
                      </div>
                      {supplier.riskTypes && (
                        <div className="text-xs text-gray-500 truncate max-w-xs">
                          {supplier.riskTypes}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>

                {/* Expanded Row for Enhanced Risk Assessment */}
                {expandedRows.has(supplier.id) && (
                  <tr key={`${supplier.id}-details`} className="bg-gray-50">
                    <td colSpan={7} className="px-6 py-4">
                      {loadingDetails.has(supplier.id) ? (
                        <div className="flex items-center justify-center py-8">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                          <span className="ml-2 text-gray-600">Loading detailed risk analysis...</span>
                        </div>
                      ) : supplierDetails.has(supplier.id) ? (
                        (() => {
                          const details = supplierDetails.get(supplier.id);
                          return (
                            <div className="space-y-6">
                              {/* Risk Summary Dashboard */}
                              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <div className="text-sm font-medium text-gray-500">Risk Score</div>
                                  <div className="text-2xl font-bold text-gray-900 flex items-center">
                                    {details.riskSummary.riskScore}
                                    <div className="ml-2 w-12 bg-gray-200 rounded-full h-2">
                                      <div
                                        className={`h-2 rounded-full ${
                                          details.riskSummary.riskScore >= 70 ? 'bg-red-500' :
                                          details.riskSummary.riskScore >= 40 ? 'bg-yellow-500' : 'bg-green-500'
                                        }`}
                                        style={{ width: `${details.riskSummary.riskScore}%` }}
                                      ></div>
                                    </div>
                                  </div>
                                </div>
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <div className="text-sm font-medium text-gray-500">Active Risks</div>
                                  <div className="text-2xl font-bold text-gray-900">{details.riskSummary.totalRisks}</div>
                                  <div className="text-xs text-gray-500">{details.riskSummary.avgConfidence}% avg confidence</div>
                                </div>
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <div className="text-sm font-medium text-gray-500">Risk Distribution</div>
                                  <div className="flex space-x-1 mt-1">
                                    {details.riskSummary.criticalCount > 0 && (
                                      <span className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded">
                                        {details.riskSummary.criticalCount} Critical
                                      </span>
                                    )}
                                    {details.riskSummary.highCount > 0 && (
                                      <span className="px-2 py-1 bg-orange-100 text-orange-800 text-xs rounded">
                                        {details.riskSummary.highCount} High
                                      </span>
                                    )}
                                    {details.riskSummary.mediumCount > 0 && (
                                      <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded">
                                        {details.riskSummary.mediumCount} Medium
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <div className="text-sm font-medium text-gray-500">Potential Loss</div>
                                  <div className="text-2xl font-bold text-gray-900">{details.supplier.potentialLossFormatted}</div>
                                  <div className="text-xs text-gray-500">Financial exposure</div>
                                </div>
                              </div>

                              {/* Action Items & Insights */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                                    🎯 Recommended Actions
                                  </h5>
                                  <ul className="space-y-2">
                                    {details.actionItems.map((action: string, index: number) => (
                                      <li key={index} className="text-sm text-gray-700 flex items-start">
                                        <span className="flex-shrink-0 w-1.5 h-1.5 bg-blue-500 rounded-full mt-2 mr-2"></span>
                                        {action}
                                      </li>
                                    ))}
                                  </ul>
                                </div>

                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                                    💡 Risk Insights
                                  </h5>
                                  <ul className="space-y-2">
                                    {details.riskInsights.map((insight: string, index: number) => (
                                      <li key={index} className="text-sm text-gray-700 flex items-start">
                                        <span className="flex-shrink-0 w-1.5 h-1.5 bg-green-500 rounded-full mt-2 mr-2"></span>
                                        {insight}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>

                              {/* Recent Risk Events */}
                              {details.recentRisks && details.recentRisks.length > 0 && (
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                                    🚨 Recent Risk Events (Last Week)
                                  </h5>
                                  <div className="space-y-3 max-h-64 overflow-y-auto">
                                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                                    {details.recentRisks.slice(0, 5).map((risk: any, index: number) => (
                                      <div key={index} className="border border-gray-100 p-3 rounded-lg">
                                        <div className="flex justify-between items-start mb-2">
                                          <div className="flex items-center space-x-2">
                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                              risk.riskLevel === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                                              risk.riskLevel === 'HIGH' ? 'bg-orange-100 text-orange-800' :
                                              risk.riskLevel === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                                              'bg-gray-100 text-gray-800'
                                            }`}>
                                              {risk.riskLevel}
                                            </span>
                                            <span className="font-medium text-gray-900">{risk.riskType}</span>
                                            <span className="text-sm text-gray-500">({risk.confidence}% confidence)</span>
                                          </div>
                                          <div className="flex items-center space-x-2">
                                            {risk.timeAgo && (
                                              <span className="text-xs text-gray-500">{risk.timeAgo}</span>
                                            )}
                                            {risk.sourceUrl && (
                                              <a
                                                href={risk.sourceUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs text-blue-600 hover:text-blue-800 hover:underline"
                                              >
                                                Source →
                                              </a>
                                            )}
                                          </div>
                                        </div>
                                        <p className="text-sm text-gray-700 leading-relaxed line-clamp-2">
                                          {risk.summary}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Risk Trends Chart Placeholder */}
                              {details.riskTrends && details.riskTrends.length > 0 && (
                                <div className="bg-white p-4 rounded-lg border border-gray-200">
                                  <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                                    📈 Risk Trend (Last 14 Days)
                                  </h5>
                                  <div className="grid grid-cols-7 gap-1">
                                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                                    {details.riskTrends.slice(0, 14).map((trend: any, index: number) => (
                                      <div key={index} className="text-center">
                                        <div
                                          className={`w-full h-8 rounded-sm mb-1 ${
                                            trend.riskCount === 0 ? 'bg-gray-100' :
                                            trend.riskCount <= 2 ? 'bg-green-200' :
                                            trend.riskCount <= 5 ? 'bg-yellow-200' :
                                            'bg-red-200'
                                          }`}
                                          title={`${trend.riskCount} risks on ${new Date(trend.date).toLocaleDateString()}`}
                                        >
                                          <div className="pt-1 text-xs font-medium">
                                            {trend.riskCount}
                                          </div>
                                        </div>
                                        <div className="text-xs text-gray-500">
                                          {new Date(trend.date).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        <div className="text-center py-4 text-gray-500">
                          Failed to load detailed risk analysis
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      {sortedSuppliers.length === 0 && (
        <div className="p-6 text-center text-gray-500">
          <div className="text-4xl mb-2">🔍</div>
          <p>No suppliers found matching the current filter</p>
        </div>
      )}
    </div>
  );
}