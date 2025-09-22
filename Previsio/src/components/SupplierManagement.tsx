'use client';

import { useState } from 'react';

interface Supplier {
  id: string;
  name: string;
  category: string;
  country: string;
  importanceLevel: string;
  potentialLoss: number;
  customers: string[];
  contactEmail?: string;
  contactPhone?: string;
  description?: string;
}

interface SupplierManagementProps {
  onSupplierAdded: () => void;
  onSupplierDeleted: () => void;
  existingSuppliers: Supplier[];
  allSuppliers?: Supplier[]; // All suppliers from the map/basic data
}

const CATEGORIES = [
  'Semiconductors',
  'Automotive Parts',
  'Raw Materials',
  'Energy & Power',
  'Electronics',
  'Logistics & Distribution',
  'Shipping & Ports',
  'Technology Services',
  'Manufacturing',
  'Transportation'
];

const COUNTRIES = [
  'China', 'United States', 'Germany', 'Japan', 'South Korea',
  'Taiwan', 'United Kingdom', 'Italy', 'France', 'India',
  'Vietnam', 'Singapore', 'Malaysia', 'Thailand', 'Mexico',
  'Brazil', 'Canada', 'Australia', 'Netherlands', 'Other'
];

export default function SupplierManagement({
  onSupplierAdded,
  onSupplierDeleted,
  existingSuppliers,
  allSuppliers = []
}: SupplierManagementProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add supplier form state
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    country: '',
    customers: '',
    potentialLoss: '',
    contactEmail: '',
    contactPhone: '',
    description: ''
  });

  const resetForm = () => {
    setFormData({
      name: '',
      category: '',
      country: '',
      customers: '',
      potentialLoss: '',
      contactEmail: '',
      contactPhone: '',
      description: ''
    });
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const customersArray = formData.customers
        .split(',')
        .map(c => c.trim())
        .filter(c => c.length > 0);

      const response = await fetch('/api/suppliers/manage', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: formData.name,
          category: formData.category,
          country: formData.country,
          customers: customersArray,
          potentialLoss: formData.potentialLoss ? parseInt(formData.potentialLoss) : 0,
          contactEmail: formData.contactEmail || undefined,
          contactPhone: formData.contactPhone || undefined,
          description: formData.description || undefined
        }),
      });

      const result = await response.json();

      if (result.success) {
        setShowAddModal(false);
        resetForm();
        onSupplierAdded();
        alert('Supplier added successfully!');
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error) {
      console.error('Error adding supplier:', error);
      alert('Failed to add supplier. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSupplier = async () => {
    if (!selectedSupplier) return;

    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/suppliers/manage?supplierId=${selectedSupplier.id}`, {
        method: 'DELETE',
      });

      const result = await response.json();

      if (result.success) {
        setShowDeleteModal(false);
        setSelectedSupplier(null);
        onSupplierDeleted();
        alert('Supplier deleted successfully!');
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error) {
      console.error('Error deleting supplier:', error);
      alert('Failed to delete supplier. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDeleteModal = (supplier: Supplier) => {
    setSelectedSupplier(supplier);
    setShowDeleteModal(true);
  };

  return (
    <div className="bg-white rounded-lg shadow mb-8">
      <div className="p-6 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Supplier Management</h2>
            <p className="text-sm text-gray-600 mt-1">
              Add, edit, or remove suppliers from your network • {existingSuppliers.length > 0 ? existingSuppliers.length : allSuppliers.length} suppliers total
            </p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={() => setShowAddModal(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center space-x-2"
            >
              <span>+</span>
              <span>Add Supplier</span>
            </button>
          </div>
        </div>
      </div>

      {/* Supplier Management Actions */}
      <div className="p-6">
        {/* Combined supplier display */}
        {(() => {
          // Always prioritize the larger dataset for consistent display
          const suppliersToShow = existingSuppliers.length > 0 ? existingSuppliers : allSuppliers;
          const displayCount = Math.min(suppliersToShow.length, 12); // Show up to 12 suppliers

          return (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {suppliersToShow.slice(0, displayCount).map((supplier) => (
                  <div key={supplier.id} className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 transition-colors">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h3 className="font-medium text-gray-900 text-sm">{supplier.name}</h3>
                        <p className="text-xs text-gray-500">{supplier.category}</p>
                        <p className="text-xs text-gray-500">{supplier.country}</p>
                      </div>
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        supplier.importanceLevel === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                        supplier.importanceLevel === 'HIGH' ? 'bg-orange-100 text-orange-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {supplier.importanceLevel || 'MEDIUM'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center mt-3">
                      <span className="text-xs text-gray-500">
                        {(supplier.customers && supplier.customers.length) || 0} customer{(supplier.customers && supplier.customers.length !== 1) ? 's' : ''}
                      </span>
                      <button
                        onClick={() => openDeleteModal(supplier)}
                        className="text-red-600 hover:text-red-800 text-xs font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {suppliersToShow.length > displayCount && (
                <div className="mt-4 text-center">
                  <span className="text-sm text-gray-500">
                    Showing {displayCount} of {suppliersToShow.length} suppliers
                  </span>
                </div>
              )}

              {suppliersToShow.length === 0 && (
                <div className="text-center py-8">
                  <div className="text-4xl mb-2">📦</div>
                  <p className="text-gray-500">No suppliers found. Add your first supplier to get started.</p>
                </div>
              )}
            </>
          );
        })()}
      </div>

      {/* Add Supplier Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900">Add New Supplier</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSupplier} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Supplier Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter supplier name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Category *
                  </label>
                  <select
                    required
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select category</option>
                    {CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Country *
                  </label>
                  <select
                    required
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select country</option>
                    {COUNTRIES.map(country => (
                      <option key={country} value={country}>{country}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Potential Loss (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.potentialLoss}
                    onChange={(e) => setFormData({ ...formData, potentialLoss: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="0"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={formData.contactEmail}
                    onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="contact@supplier.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="+1 (555) 123-4567"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Customers (comma-separated)
                </label>
                <input
                  type="text"
                  value={formData.customers}
                  onChange={(e) => setFormData({ ...formData, customers: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="AutoCorp, TechGlobal, GlobalAuto"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Additional information about the supplier..."
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Adding...' : 'Add Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedSupplier && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <div className="flex items-center mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center mr-3">
                <span className="text-red-600 text-xl">⚠️</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900">Delete Supplier</h3>
            </div>

            <p className="text-gray-600 mb-6">
              Are you sure you want to delete <strong>{selectedSupplier.name}</strong>?
              This action cannot be undone, but the supplier data will be backed up.
            </p>

            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteSupplier}
                disabled={isSubmitting}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-md font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Deleting...' : 'Delete Supplier'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}