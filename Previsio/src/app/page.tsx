'use client';

import { useState, useEffect } from 'react';
import DashboardStats from '@/components/DashboardStats';
import SupplierMap from '@/components/SupplierMap';
import RiskAlerts from '@/components/RiskAlerts';
import SupplierTable from '@/components/SupplierTable';
import SupplierManagement from '@/components/SupplierManagement';

export default function Dashboard() {
  const [summaryData, setSummaryData] = useState(null);
  const [suppliersData, setSuppliersData] = useState([]);
  const [risksData, setRisksData] = useState([]);
  const [supplierRisks, setSupplierRisks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riskFilters, setRiskFilters] = useState({ timeFilter: 'hour', riskLevel: 'all' });
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [isPolling, setIsPolling] = useState(false);

  const fetchRisksData = async (timeFilter = 'hour', riskLevel = 'all', updateTimestamp = true) => {
    try {
      setIsPolling(true);
      const risksRes = await fetch(`/api/risks?timeFilter=${timeFilter}&riskLevel=${riskLevel}`);
      const risks = await risksRes.json();
      if (risks.success) {
        setRisksData(risks.data);
        if (updateTimestamp) {
          setLastUpdate(new Date());
        }
      }
    } catch (error) {
      console.error('Error fetching risks:', error);
    } finally {
      setIsPolling(false);
    }
  };

  const dismissRisk = async (riskId: string, reason: string = 'dismissed') => {
    try {
      const response = await fetch('/api/dismiss-risk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ riskId, reason }),
      });

      const result = await response.json();
      if (result.success) {
        // Refresh risks data to remove dismissed risk
        await fetchRisksData(riskFilters.timeFilter, riskFilters.riskLevel);
        return true;
      } else {
        console.error('Failed to dismiss risk:', result.error);
        return false;
      }
    } catch (error) {
      console.error('Error dismissing risk:', error);
      return false;
    }
  };

  const handleSupplierChange = async () => {
    // Refetch all data when suppliers are added/removed
    setLoading(true);
    try {
      const [summaryRes, suppliersRes, supplierRisksRes, detailedRisksRes] = await Promise.all([
        fetch('/api/summary'),
        fetch('/api/suppliers'),
        fetch('/api/supplier-risks'),
        fetch('/api/detailed-risks')
      ]);

      const [summary, suppliers, supplierRisksData, /* _detailedRisks */] = await Promise.all([
        summaryRes.json(),
        suppliersRes.json(),
        supplierRisksRes.json(),
        detailedRisksRes.json()
      ]);

      if (summary.success) setSummaryData(summary.data);
      if (suppliers.success) setSuppliersData(suppliers.data);

      // Use basic supplier risks data (includes all suppliers with risk assessment)
      if (supplierRisksData.success) {
        setSupplierRisks(supplierRisksData.data);
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRiskFilterChange = (timeFilter: string, riskLevel: string) => {
    setRiskFilters({ timeFilter, riskLevel });
    fetchRisksData(timeFilter, riskLevel);
  };

  useEffect(() => {
    async function fetchData() {
      try {
        const [summaryRes, suppliersRes, supplierRisksRes, detailedRisksRes] = await Promise.all([
          fetch('/api/summary'),
          fetch('/api/suppliers'),
          fetch('/api/supplier-risks'),
          fetch('/api/detailed-risks')
        ]);

        const [summary, suppliers, supplierRisksData, /* _detailedRisks */] = await Promise.all([
          summaryRes.json(),
          suppliersRes.json(),
          supplierRisksRes.json(),
          detailedRisksRes.json()
        ]);

        if (summary.success) setSummaryData(summary.data);
        if (suppliers.success) setSuppliersData(suppliers.data);

        // Use basic supplier risks data (includes all suppliers with risk assessment)
        if (supplierRisksData.success) {
          setSupplierRisks(supplierRisksData.data);
        }

        // Fetch risks with initial filters
        await fetchRisksData(riskFilters.timeFilter, riskFilters.riskLevel);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [riskFilters.riskLevel, riskFilters.timeFilter]);

  // Auto-polling every 15 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      // Only poll for risks data, not all data
      fetchRisksData(riskFilters.timeFilter, riskFilters.riskLevel, true);
    }, 15 * 60 * 1000); // 15 minutes

    return () => clearInterval(interval);
  }, [riskFilters]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading Supply Chain Intelligence...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Previsio
              </h1>
              <p className="text-gray-600 mt-1">
                AI-powered supply chain risk intelligence platform
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${isPolling ? 'bg-blue-500 animate-spin' : 'bg-green-500 animate-pulse'}`}></div>
                <span className="text-sm text-gray-600">
                  {isPolling ? 'Updating...' : 'Live Monitoring'}
                </span>
              </div>
              {lastUpdate && (
                <div className="text-sm text-gray-500">
                  Last updated: {lastUpdate.toLocaleTimeString()}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dashboard Stats */}
        {summaryData && <DashboardStats data={summaryData} />}

        {/* Main Grid Layout - Map First */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
          {/* Map Visualization */}
          <div className="lg:col-span-2">
            <SupplierMap suppliers={suppliersData} risks={risksData} />
          </div>

          {/* Risk Alerts */}
          <div className="lg:col-span-1">
            <RiskAlerts
              risks={risksData.slice(0, 10)}
              onFilterChange={handleRiskFilterChange}
              onDismissRisk={dismissRisk}
              isLoading={isPolling}
            />
          </div>
        </div>

        {/* Supplier Risk Table */}
        <div className="mt-8">
          <SupplierTable suppliers={supplierRisks} />
        </div>

        {/* Supplier Management - Moved to End */}
        <div className="mt-8">
          <SupplierManagement
            onSupplierAdded={handleSupplierChange}
            onSupplierDeleted={handleSupplierChange}
            existingSuppliers={supplierRisks}
            allSuppliers={suppliersData}
          />
        </div>
      </main>
    </div>
  );
}
