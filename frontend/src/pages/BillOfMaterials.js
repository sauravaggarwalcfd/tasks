import React, { useEffect, useState } from 'react';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const BillOfMaterials = () => {
  const [boms, setBoms] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [orders, setOrders] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingBom, setEditingBom] = useState(null);
  const [selectedBom, setSelectedBom] = useState(null);
  const [requirementsData, setRequirementsData] = useState(null);
  const [orderQuantity, setOrderQuantity] = useState(100);
  const [filterStatus, setFilterStatus] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const emptyForm = {
    product_name: '',
    style_number: '',
    garment_type: 'shirt',
    description: '',
    items: []
  };

  const [formData, setFormData] = useState(emptyForm);

  const emptyItem = {
    material_id: '',
    material_name: '',
    category: '',
    quantity_per_unit: 0,
    unit: '',
    unit_cost: 0,
    wastage_percent: 0,
    notes: ''
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      const [bomsRes, materialsRes, ordersRes] = await Promise.all([
        axios.get(`${API}/boms`),
        axios.get(`${API}/materials`),
        axios.get(`${API}/orders`)
      ]);
      setBoms(bomsRes.data);
      setMaterials(materialsRes.data);
      setOrders(ordersRes.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  };

  const handleMaterialSelect = (index, materialId) => {
    const material = materials.find(m => m.id === materialId);
    if (!material) return;

    const newItems = [...formData.items];
    newItems[index] = {
      ...newItems[index],
      material_id: material.id,
      material_name: material.name,
      category: material.category,
      unit: material.unit,
      unit_cost: material.unit_price,
    };
    setFormData({ ...formData, items: newItems });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormData({ ...formData, items: newItems });
  };

  const addItem = () => {
    setFormData({ ...formData, items: [...formData.items, { ...emptyItem }] });
  };

  const removeItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const calculateItemCost = (item) => {
    const effectiveQty = item.quantity_per_unit * (1 + (item.wastage_percent || 0) / 100);
    return (effectiveQty * item.unit_cost).toFixed(4);
  };

  const calculateTotalCost = () => {
    return formData.items.reduce((sum, item) => sum + parseFloat(calculateItemCost(item)), 0).toFixed(4);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.items.length === 0) {
      alert('Please add at least one material item to the BoM.');
      return;
    }
    try {
      if (editingBom) {
        await axios.put(`${API}/boms/${editingBom.id}`, formData);
      } else {
        await axios.post(`${API}/boms`, formData);
      }
      resetForm();
      fetchAll();
    } catch (error) {
      console.error('Error saving BoM:', error);
      alert('Error saving BoM. Please check all fields.');
    }
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setShowForm(false);
    setEditingBom(null);
  };

  const handleEdit = (bom) => {
    setEditingBom(bom);
    setFormData({
      product_name: bom.product_name,
      style_number: bom.style_number,
      garment_type: bom.garment_type,
      description: bom.description || '',
      items: bom.items.map(item => ({
        material_id: item.material_id,
        material_name: item.material_name,
        category: item.category,
        quantity_per_unit: item.quantity_per_unit,
        unit: item.unit,
        unit_cost: item.unit_cost,
        wastage_percent: item.wastage_percent || 0,
        notes: item.notes || ''
      }))
    });
    setShowForm(true);
    setSelectedBom(null);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this BoM?')) {
      try {
        await axios.delete(`${API}/boms/${id}`);
        if (selectedBom && selectedBom.id === id) setSelectedBom(null);
        fetchAll();
      } catch (error) {
        console.error('Error deleting BoM:', error);
      }
    }
  };

  const handleDuplicate = async (id) => {
    try {
      await axios.post(`${API}/boms/${id}/duplicate`);
      fetchAll();
    } catch (error) {
      console.error('Error duplicating BoM:', error);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      await axios.put(`${API}/boms/${id}`, { status: newStatus });
      fetchAll();
      if (selectedBom && selectedBom.id === id) {
        setSelectedBom({ ...selectedBom, status: newStatus });
      }
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const fetchRequirements = async (bomId, qty) => {
    try {
      const res = await axios.get(`${API}/boms/${bomId}/requirements?order_quantity=${qty}`);
      setRequirementsData(res.data);
    } catch (error) {
      console.error('Error fetching requirements:', error);
    }
  };

  const handleViewDetails = (bom) => {
    setSelectedBom(bom);
    setRequirementsData(null);
    setShowForm(false);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'archived': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredBoms = boms.filter(bom => {
    const matchesStatus = !filterStatus || bom.status === filterStatus;
    const matchesSearch = !searchTerm ||
      bom.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bom.style_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bom.garment_type.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-xl text-gray-500">Loading Bill of Materials...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Bill of Materials</h1>
          <p className="text-gray-500 mt-1">Define material recipes for each product style</p>
        </div>
        <button
          onClick={() => { showForm ? resetForm() : setShowForm(true); setSelectedBom(null); }}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition"
          data-testid="add-bom-button"
        >
          {showForm ? 'Cancel' : '+ Create BoM'}
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-2xl font-bold text-gray-800">{boms.length}</div>
          <div className="text-sm text-gray-500">Total BoMs</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-2xl font-bold text-green-600">{boms.filter(b => b.status === 'active').length}</div>
          <div className="text-sm text-gray-500">Active</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-2xl font-bold text-yellow-600">{boms.filter(b => b.status === 'draft').length}</div>
          <div className="text-sm text-gray-500">Drafts</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-2xl font-bold text-blue-600">
            {boms.length > 0 ? `$${(boms.reduce((s, b) => s + (b.total_cost_per_unit || 0), 0) / boms.length).toFixed(2)}` : '$0'}
          </div>
          <div className="text-sm text-gray-500">Avg Cost/Unit</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-6">
        <input
          type="text"
          placeholder="Search by product, style, or garment type..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 px-4 py-2 border rounded-lg"
          data-testid="bom-search"
        />
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2 border rounded-lg"
          data-testid="bom-status-filter"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Create/Edit BoM Form */}
      {showForm && (
        <div className="bg-white rounded-lg shadow p-6 mb-6" data-testid="bom-form">
          <h2 className="text-xl font-semibold mb-4">
            {editingBom ? 'Edit Bill of Materials' : 'Create New Bill of Materials'}
          </h2>
          <form onSubmit={handleSubmit}>
            {/* Product Info */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formData.product_name}
                  onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="e.g. Men's Oxford Shirt"
                  data-testid="bom-product-name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Style Number *</label>
                <input
                  type="text"
                  required
                  value={formData.style_number}
                  onChange={(e) => setFormData({ ...formData, style_number: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="e.g. STY-2025-001"
                  data-testid="bom-style-number"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Garment Type *</label>
                <select
                  required
                  value={formData.garment_type}
                  onChange={(e) => setFormData({ ...formData, garment_type: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  data-testid="bom-garment-type"
                >
                  <option value="shirt">Shirt</option>
                  <option value="pant">Pant</option>
                  <option value="jacket">Jacket</option>
                  <option value="dress">Dress</option>
                  <option value="skirt">Skirt</option>
                  <option value="blouse">Blouse</option>
                  <option value="suit">Suit</option>
                  <option value="t-shirt">T-Shirt</option>
                  <option value="jeans">Jeans</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                  placeholder="Optional description"
                  data-testid="bom-description"
                />
              </div>
            </div>

            {/* Material Items */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-gray-800">Material Items</h3>
                <button
                  type="button"
                  onClick={addItem}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-1.5 rounded-lg text-sm transition"
                  data-testid="add-bom-item"
                >
                  + Add Material
                </button>
              </div>

              {formData.items.length === 0 && (
                <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                  <p className="text-gray-500">No materials added yet. Click "Add Material" to start building your BoM.</p>
                </div>
              )}

              {formData.items.map((item, index) => (
                <div key={index} className="border rounded-lg p-4 mb-3 bg-gray-50" data-testid={`bom-item-${index}`}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-medium text-gray-700">Item #{index + 1}</span>
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="text-red-600 hover:text-red-800 text-sm"
                      data-testid={`remove-bom-item-${index}`}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-gray-600 mb-1">Material *</label>
                      <select
                        required
                        value={item.material_id}
                        onChange={(e) => handleMaterialSelect(index, e.target.value)}
                        className="w-full px-2 py-1.5 border rounded text-sm"
                        data-testid={`bom-item-material-${index}`}
                      >
                        <option value="">Select material...</option>
                        {materials.map(mat => (
                          <option key={mat.id} value={mat.id}>
                            {mat.name} ({mat.category}) - ${mat.unit_price}/{mat.unit}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Qty/Unit *</label>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        required
                        value={item.quantity_per_unit}
                        onChange={(e) => handleItemChange(index, 'quantity_per_unit', parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 border rounded text-sm"
                        placeholder="e.g. 1.5"
                        data-testid={`bom-item-qty-${index}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Unit</label>
                      <input
                        type="text"
                        value={item.unit}
                        readOnly
                        className="w-full px-2 py-1.5 border rounded text-sm bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Unit Cost ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.unit_cost}
                        onChange={(e) => handleItemChange(index, 'unit_cost', parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 border rounded text-sm"
                        data-testid={`bom-item-cost-${index}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Wastage %</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        value={item.wastage_percent}
                        onChange={(e) => handleItemChange(index, 'wastage_percent', parseFloat(e.target.value) || 0)}
                        className="w-full px-2 py-1.5 border rounded text-sm"
                        data-testid={`bom-item-wastage-${index}`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Item Cost</label>
                      <div className="px-2 py-1.5 bg-blue-50 border border-blue-200 rounded text-sm font-medium text-blue-800">
                        ${calculateItemCost(item)}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Notes</label>
                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => handleItemChange(index, 'notes', e.target.value)}
                        className="w-full px-2 py-1.5 border rounded text-sm"
                        placeholder="Optional"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {formData.items.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4 flex justify-between items-center">
                  <span className="font-semibold text-blue-800">Total Cost Per Unit:</span>
                  <span className="text-2xl font-bold text-blue-900" data-testid="bom-total-cost">
                    ${calculateTotalCost()}
                  </span>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition"
                data-testid="submit-bom-button"
              >
                {editingBom ? 'Update BoM' : 'Create BoM'}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-6 py-2 rounded-lg transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BoM Detail View */}
      {selectedBom && !showForm && (
        <div className="bg-white rounded-lg shadow p-6 mb-6" data-testid="bom-detail">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-gray-800">{selectedBom.product_name}</h2>
              <div className="flex items-center gap-3 mt-1">
                <span className="text-sm text-gray-500">Style: {selectedBom.style_number}</span>
                <span className="text-sm text-gray-500">Type: {selectedBom.garment_type}</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getStatusColor(selectedBom.status)}`}>
                  {selectedBom.status}
                </span>
              </div>
              {selectedBom.description && (
                <p className="text-sm text-gray-500 mt-1">{selectedBom.description}</p>
              )}
            </div>
            <div className="flex gap-2">
              <button onClick={() => handleEdit(selectedBom)} className="bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-1.5 rounded text-sm">
                Edit
              </button>
              <button onClick={() => handleDuplicate(selectedBom.id)} className="bg-purple-500 hover:bg-purple-600 text-white px-3 py-1.5 rounded text-sm">
                Duplicate
              </button>
              <button onClick={() => setSelectedBom(null)} className="bg-gray-300 hover:bg-gray-400 text-gray-800 px-3 py-1.5 rounded text-sm">
                Close
              </button>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto mb-6">
            <table className="min-w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-left">Material</th>
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-left">Category</th>
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-right">Qty/Unit</th>
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-left">Unit</th>
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-right">Unit Cost</th>
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-right">Wastage %</th>
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-right">Cost/Unit</th>
                  <th className="px-4 py-2 text-xs uppercase tracking-wider text-left">Notes</th>
                </tr>
              </thead>
              <tbody>
                {selectedBom.items.map((item, idx) => (
                  <tr key={idx} className="border-t">
                    <td className="px-4 py-3 text-sm font-medium">{item.material_name}</td>
                    <td className="px-4 py-3 text-sm capitalize">{item.category}</td>
                    <td className="px-4 py-3 text-sm text-right">{item.quantity_per_unit}</td>
                    <td className="px-4 py-3 text-sm">{item.unit}</td>
                    <td className="px-4 py-3 text-sm text-right">${item.unit_cost}</td>
                    <td className="px-4 py-3 text-sm text-right">{item.wastage_percent || 0}%</td>
                    <td className="px-4 py-3 text-sm text-right font-medium">${item.total_cost_per_unit?.toFixed(4)}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{item.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 bg-blue-50">
                  <td colSpan={6} className="px-4 py-3 text-sm font-bold text-right">Total Cost Per Unit:</td>
                  <td className="px-4 py-3 text-sm font-bold text-right text-blue-800">
                    ${selectedBom.total_cost_per_unit?.toFixed(4)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Material Requirements Calculator */}
          <div className="border-t pt-4">
            <h3 className="text-lg font-semibold mb-3">Material Requirements Calculator</h3>
            <div className="flex items-end gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Order Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={orderQuantity}
                  onChange={(e) => setOrderQuantity(parseInt(e.target.value) || 1)}
                  className="px-3 py-2 border rounded-lg w-32"
                  data-testid="order-quantity-input"
                />
              </div>
              <button
                onClick={() => fetchRequirements(selectedBom.id, orderQuantity)}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition"
                data-testid="calculate-requirements-button"
              >
                Calculate Requirements
              </button>
            </div>

            {requirementsData && (
              <div data-testid="requirements-result">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <div className="text-sm text-gray-600">Order Qty</div>
                      <div className="text-xl font-bold">{requirementsData.order_quantity} units</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Cost/Unit</div>
                      <div className="text-xl font-bold">${requirementsData.cost_per_unit?.toFixed(4)}</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Total Order Cost</div>
                      <div className="text-xl font-bold text-green-700">${requirementsData.total_order_cost?.toFixed(2)}</div>
                    </div>
                  </div>
                </div>

                <table className="min-w-full">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-2 text-xs uppercase text-left">Material</th>
                      <th className="px-4 py-2 text-xs uppercase text-right">Total Needed</th>
                      <th className="px-4 py-2 text-xs uppercase text-left">Unit</th>
                      <th className="px-4 py-2 text-xs uppercase text-right">Current Stock</th>
                      <th className="px-4 py-2 text-xs uppercase text-right">Shortage</th>
                      <th className="px-4 py-2 text-xs uppercase text-right">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requirementsData.requirements.map((req, idx) => (
                      <tr key={idx} className={`border-t ${req.shortage > 0 ? 'bg-red-50' : ''}`}>
                        <td className="px-4 py-3 text-sm font-medium">{req.material_name}</td>
                        <td className="px-4 py-3 text-sm text-right">{req.total_quantity_needed.toFixed(2)}</td>
                        <td className="px-4 py-3 text-sm">{req.unit}</td>
                        <td className="px-4 py-3 text-sm text-right">{req.current_stock}</td>
                        <td className="px-4 py-3 text-sm text-right">
                          {req.shortage > 0 ? (
                            <span className="text-red-600 font-medium">{req.shortage.toFixed(2)}</span>
                          ) : (
                            <span className="text-green-600">OK</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-right">${req.total_cost.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {requirementsData.requirements.some(r => r.shortage > 0) && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 mt-3">
                    <p className="text-sm text-red-800 font-medium">
                      Material shortages detected! {requirementsData.requirements.filter(r => r.shortage > 0).length} material(s) need restocking.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* BoM List */}
      {!showForm && !selectedBom && (
        <div className="bg-white rounded-lg shadow overflow-hidden" data-testid="bom-list">
          <table className="min-w-full">
            <thead>
              <tr>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-left">Product</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-left">Style #</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-left">Type</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-center">Items</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-right">Cost/Unit</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-center">Status</th>
                <th className="px-6 py-3 text-xs uppercase tracking-wider text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBoms.map((bom) => (
                <tr
                  key={bom.id}
                  className="border-t hover:bg-gray-50 cursor-pointer"
                  data-testid={`bom-row-${bom.id}`}
                >
                  <td className="px-6 py-4 text-sm font-medium" onClick={() => handleViewDetails(bom)}>
                    {bom.product_name}
                    {bom.description && (
                      <p className="text-xs text-gray-400 truncate max-w-xs">{bom.description}</p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm" onClick={() => handleViewDetails(bom)}>{bom.style_number}</td>
                  <td className="px-6 py-4 text-sm capitalize" onClick={() => handleViewDetails(bom)}>{bom.garment_type}</td>
                  <td className="px-6 py-4 text-sm text-center" onClick={() => handleViewDetails(bom)}>
                    {bom.items?.length || 0}
                  </td>
                  <td className="px-6 py-4 text-sm text-right font-medium" onClick={() => handleViewDetails(bom)}>
                    ${bom.total_cost_per_unit?.toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <select
                      value={bom.status}
                      onChange={(e) => { e.stopPropagation(); handleStatusChange(bom.id, e.target.value); }}
                      className={`px-2 py-1 rounded-full text-xs font-medium border-0 ${getStatusColor(bom.status)}`}
                      data-testid={`bom-status-${bom.id}`}
                    >
                      <option value="draft">Draft</option>
                      <option value="active">Active</option>
                      <option value="archived">Archived</option>
                    </select>
                  </td>
                  <td className="px-6 py-4 text-sm text-center">
                    <div className="flex gap-1 justify-center">
                      <button
                        onClick={(e) => { e.stopPropagation(); handleEdit(bom); }}
                        className="text-yellow-600 hover:text-yellow-800 px-1"
                        title="Edit"
                        data-testid={`edit-bom-${bom.id}`}
                      >
                        Edit
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDuplicate(bom.id); }}
                        className="text-purple-600 hover:text-purple-800 px-1"
                        title="Duplicate"
                        data-testid={`duplicate-bom-${bom.id}`}
                      >
                        Copy
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(bom.id); }}
                        className="text-red-600 hover:text-red-800 px-1"
                        title="Delete"
                        data-testid={`delete-bom-${bom.id}`}
                      >
                        Del
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredBoms.length === 0 && (
            <div className="text-center py-12 text-gray-500" data-testid="no-boms-message">
              <div className="text-4xl mb-3">📋</div>
              <p className="font-medium">No Bill of Materials found</p>
              <p className="text-sm mt-1">Create your first BoM to define material recipes for products</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BillOfMaterials;
