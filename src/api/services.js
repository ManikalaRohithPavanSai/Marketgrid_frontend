import { apiRequest } from './client';

// User Service (/api/users)
export const userApi = {
  register: (payload) =>
    apiRequest('/api/users/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) =>
    apiRequest('/api/users/login', { method: 'POST', body: payload, auth: false }),
  getById: (id) =>
    apiRequest(`/api/users/${encodeURIComponent(id)}`),
  getAll: () =>
    apiRequest('/api/users'),
  updateRole: (id, payload) =>
    apiRequest(`/api/users/${encodeURIComponent(id)}/role`, { method: 'PUT', body: payload }),
};

// Vendor Service (/api/vendors)
export const vendorApi = {
  getAll: () =>
    apiRequest('/api/vendors'),
  getById: (id) =>
    apiRequest(`/api/vendors/${encodeURIComponent(id)}`),
  create: (payload) =>
    apiRequest('/api/vendors', { method: 'POST', body: payload }),
  update: (id, payload) =>
    apiRequest(`/api/vendors/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
};

// Product Service (/api/products)
export const productApi = {
  getAll: () =>
    apiRequest('/api/products'),
  getByVendor: (vendorId) =>
    apiRequest(`/api/products/vendor/${encodeURIComponent(vendorId)}`),
  getById: (id) =>
    apiRequest(`/api/products/${encodeURIComponent(id)}`),
  create: (payload) =>
    apiRequest('/api/products', { method: 'POST', body: payload }),
  update: (id, payload) =>
    apiRequest(`/api/products/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
};

// Bargain offers are persisted by the product service.
export const offerApi = {
  create: (payload) =>
    apiRequest('/api/offers', { method: 'POST', body: payload }),
  getMine: () =>
    apiRequest('/api/offers/my'),
  getForVendor: () =>
    apiRequest('/api/offers/vendor'),
  decide: (id, decision) =>
    apiRequest(`/api/offers/${encodeURIComponent(id)}/decision`, {
      method: 'PUT',
      body: { decision },
    }),
};

// Order Service (/api/orders)
export const orderApi = {
  place: (items) =>
    apiRequest('/api/orders', { method: 'POST', body: { items } }),
  getMyOrders: () =>
    apiRequest('/api/orders/my'),
  getAll: () =>
    apiRequest('/api/orders'),
  getById: (id) =>
    apiRequest(`/api/orders/${encodeURIComponent(id)}`),
  updateStatus: (id, value) =>
    apiRequest(`/api/orders/${encodeURIComponent(id)}/status?value=${encodeURIComponent(value)}`, {
      method: 'PUT',
    }),
};

// Payment Service (/api/payments)
export const paymentApi = {
  create: (payload) =>
    apiRequest('/api/payments', { method: 'POST', body: payload }),
  getMyPayments: () =>
    apiRequest('/api/payments/my'),
  getAll: () =>
    apiRequest('/api/payments'),
  getById: (id) =>
    apiRequest(`/api/payments/${encodeURIComponent(id)}`),
  updateStatus: (id, status) =>
    apiRequest(`/api/payments/${encodeURIComponent(id)}/status?status=${encodeURIComponent(status)}`, {
      method: 'PUT',
    }),
};
