'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

// Dynamically import Leaflet components to avoid SSR issues
const MapContainer = dynamic(() => import('react-leaflet').then((mod) => mod.MapContainer), {
  ssr: false,
});
const TileLayer = dynamic(() => import('react-leaflet').then((mod) => mod.TileLayer), {
  ssr: false,
});
// const Marker = dynamic(() => import('react-leaflet').then((mod) => mod.Marker), {
//   ssr: false,
// });
const Popup = dynamic(() => import('react-leaflet').then((mod) => mod.Popup), {
  ssr: false,
});
const CircleMarker = dynamic(() => import('react-leaflet').then((mod) => mod.CircleMarker), {
  ssr: false,
});

interface Supplier {
  id: string;
  name: string;
  location: {
    coordinates: {
      lat: number;
      lng: number;
    };
    country: string;
  };
  importanceLevel: string;
  formattedVolume: string;
  category: string;
}

interface Risk {
  country: string;
  riskLevel: string;
  riskColor: string;
  confidence: number;
  riskType: string;
  summary: string;
}

interface SupplierMapProps {
  suppliers: Supplier[];
  risks: Risk[];
}

export default function SupplierMap({ suppliers, risks }: SupplierMapProps) {
  const [isClient, setIsClient] = useState(false);
  const [leafletLoaded, setLeafletLoaded] = useState(false);

  useEffect(() => {
    setIsClient(true);

    // Load Leaflet CSS and initialize
    if (typeof window !== 'undefined') {
      // Import CSS asynchronously
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.7.1/dist/leaflet.css';
      document.head.appendChild(link);
      import('leaflet').then((L) => {
        // Fix default markers in Leaflet with webpack
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        delete (L.Icon.Default.prototype as any)._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
          iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
          shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
        });
        setLeafletLoaded(true);
      });
    }
  }, []);

  // Filter suppliers with valid coordinates
  const validSuppliers = suppliers.filter(
    supplier =>
      supplier.location.coordinates.lat &&
      supplier.location.coordinates.lng &&
      supplier.location.coordinates.lat >= -90 &&
      supplier.location.coordinates.lat <= 90 &&
      supplier.location.coordinates.lng >= -180 &&
      supplier.location.coordinates.lng <= 180
  );

  // Get marker color based on risk level (prioritizing risk over importance)
  const getMarkerColor = (supplier: Supplier, risk?: Risk) => {
    // If there's a country risk, use risk-based coloring
    if (risk) {
      switch (risk.riskLevel?.toUpperCase()) {
        case 'CRITICAL': return '#7c2d12'; // Dark red
        case 'HIGH': return '#dc2626';     // Red
        case 'MEDIUM': return '#ea580c';   // Orange
        case 'LOW': return '#d97706';      // Yellow
        default: return '#f59e0b';         // Amber
      }
    }

    // If no risk, use green with different shades based on importance
    switch (supplier.importanceLevel) {
      case 'CRITICAL': return '#059669'; // Darker green for critical but safe
      case 'HIGH': return '#10b981';     // Standard green
      case 'MEDIUM': return '#34d399';   // Lighter green
      default: return '#6ee7b7';         // Very light green
    }
  };

  // Get marker size based on importance and risk
  const getMarkerSize = (supplier: Supplier, risk?: Risk) => {
    let baseSize = 8;

    // Increase size for importance
    switch (supplier.importanceLevel) {
      case 'CRITICAL': baseSize = 14; break;
      case 'HIGH': baseSize = 12; break;
      case 'MEDIUM': baseSize = 10; break;
      default: baseSize = 8; break;
    }

    // Add risk multiplier
    if (risk) {
      switch (risk.riskLevel?.toUpperCase()) {
        case 'CRITICAL': return baseSize + 4;
        case 'HIGH': return baseSize + 2;
        case 'MEDIUM': return baseSize + 1;
        default: return baseSize;
      }
    }

    return baseSize;
  };

  // Get risk level for each country
  const getRiskForCountry = (country: string) => {
    return risks.find(risk => risk.country === country);
  };

  if (!isClient || !leafletLoaded) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-gray-900">Global Supply Chain Map</h2>
          <div className="flex items-center space-x-4 text-sm">
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span>Low Risk</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
              <span>Medium Risk</span>
            </div>
            <div className="flex items-center space-x-1">
              <div className="w-3 h-3 bg-red-500 rounded-full"></div>
              <span>High Risk</span>
            </div>
          </div>
        </div>

        <div className="bg-gray-100 rounded-lg h-[500px] flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading interactive world map...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">Global Supply Chain Map</h2>
        <div className="flex items-center space-x-6 text-sm">
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
            <span className="font-medium">No Risk</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
            <span className="font-medium">Low Risk</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
            <span className="font-medium">Medium Risk</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <span className="font-medium">High Risk</span>
          </div>
          <div className="flex items-center space-x-1">
            <div className="w-3 h-3 bg-red-800 rounded-full"></div>
            <span className="font-medium">Critical Risk</span>
          </div>
        </div>
      </div>

      {/* Interactive World Map */}
      <div className="h-[500px] rounded-lg overflow-hidden">
        <MapContainer
          center={[20, 0]}
          zoom={2}
          style={{ height: '100%', width: '100%' }}
          className="rounded-lg"
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          {/* Supplier Markers */}
          {validSuppliers.map((supplier) => {
            const risk = getRiskForCountry(supplier.location.country);
            const markerColor = getMarkerColor(supplier, risk);
            const markerSize = getMarkerSize(supplier, risk);

            return (
              <CircleMarker
                key={supplier.id}
                center={[supplier.location.coordinates.lat, supplier.location.coordinates.lng]}
                radius={markerSize}
                fillColor={markerColor}
                color="#ffffff"
                weight={risk ? 3 : 2}
                opacity={risk ? 1 : 0.8}
                fillOpacity={risk ? 0.9 : 0.7}
              >
                <Popup>
                  <div className="p-3 min-w-[280px]">
                    {/* Header with status indicator */}
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-bold text-gray-900 text-lg">{supplier.name}</h3>
                      <div className="flex items-center space-x-2">
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: markerColor }}
                        ></div>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          supplier.importanceLevel === 'CRITICAL'
                            ? 'bg-gray-800 text-white'
                            : supplier.importanceLevel === 'HIGH'
                            ? 'bg-gray-600 text-white'
                            : supplier.importanceLevel === 'MEDIUM'
                            ? 'bg-gray-400 text-white'
                            : 'bg-gray-200 text-gray-800'
                        }`}>
                          {supplier.importanceLevel}
                        </span>
                      </div>
                    </div>

                    {/* Supplier Details */}
                    <div className="space-y-2 text-sm mb-3">
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-600">Location:</span>
                        <span className="text-gray-900">{supplier.location.country}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-600">Category:</span>
                        <span className="text-gray-900">{supplier.category}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium text-gray-600">Annual Volume:</span>
                        <span className="text-gray-900 font-semibold">{supplier.formattedVolume}</span>
                      </div>
                    </div>

                    {/* Risk Status */}
                    {risk ? (
                      <div className="mt-3 p-3 rounded-lg border-l-4" style={{
                        borderLeftColor: risk.riskColor,
                        backgroundColor: `${risk.riskColor}10`
                      }}>
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-bold text-gray-900 flex items-center">
                            🚨 Risk Alert
                          </p>
                          <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                            risk.riskLevel === 'HIGH' ? 'bg-red-100 text-red-800' :
                            risk.riskLevel === 'MEDIUM' ? 'bg-orange-100 text-orange-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {risk.riskLevel}
                          </span>
                        </div>
                        <p className="text-sm text-gray-800 font-medium">{risk.riskType}</p>
                        <p className="text-xs text-gray-600 mt-1">Confidence: {risk.confidence}%</p>
                        {risk.summary && (
                          <p className="text-xs text-gray-600 mt-1 italic line-clamp-2">
                            &ldquo;{risk.summary.substring(0, 100)}...&rdquo;
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
                        <p className="font-bold text-green-800 flex items-center">
                          ✅ No Active Risks
                        </p>
                        <p className="text-sm text-green-700">This supplier&apos;s location is currently stable</p>
                      </div>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      {/* Map Statistics and Controls */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center mb-4">
          <div className="bg-blue-50 p-3 rounded-lg">
            <div className="text-2xl font-bold text-blue-600">{validSuppliers.length}</div>
            <div className="text-xs text-blue-600 font-medium">Mapped Suppliers</div>
          </div>
          <div className="bg-purple-50 p-3 rounded-lg">
            <div className="text-2xl font-bold text-purple-600">
              {new Set(validSuppliers.map(s => s.location.country)).size}
            </div>
            <div className="text-xs text-purple-600 font-medium">Countries</div>
          </div>
          <div className="bg-green-50 p-3 rounded-lg">
            <div className="text-2xl font-bold text-green-600">
              {validSuppliers.filter(s => !getRiskForCountry(s.location.country)).length}
            </div>
            <div className="text-xs text-green-600 font-medium">Safe Suppliers</div>
          </div>
          <div className="bg-red-50 p-3 rounded-lg">
            <div className="text-2xl font-bold text-red-600">
              {validSuppliers.filter(s => getRiskForCountry(s.location.country)?.riskLevel === 'HIGH').length}
            </div>
            <div className="text-xs text-red-600 font-medium">High Risk</div>
          </div>
          <div className="bg-orange-50 p-3 rounded-lg">
            <div className="text-2xl font-bold text-orange-600">
              {validSuppliers.filter(s => s.importanceLevel === 'CRITICAL').length}
            </div>
            <div className="text-xs text-orange-600 font-medium">Critical Suppliers</div>
          </div>
        </div>

        {/* Map Tips */}
        <div className="bg-gray-50 p-3 rounded-lg">
          <p className="text-sm text-gray-600">
            <span className="font-medium">💡 Map Tips:</span>
            Click on any marker to view supplier details •
            Green markers = No risks detected •
            Larger markers = Higher importance •
            Red/Orange markers = Risk detected in that country
          </p>
        </div>
      </div>
    </div>
  );
}