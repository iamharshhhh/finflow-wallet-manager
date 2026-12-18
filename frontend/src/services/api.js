import axios from 'axios'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: { 'Content-Type': 'application/json' },
})

export const getErrorMessage = (err) =>
  err.response?.data?.message || 'Unable to reach the server. Please check if the backend is running.'

const payload = (request) => request.then(({ data }) => data.data)

export const api = {
  wallets: {
    list: () => payload(http.get('/wallets')),
    create: (wallet) => payload(http.post('/wallets', wallet)),
    remove: (id) => payload(http.delete(`/wallets/${id}`)),
  },
  transactions: {
    list: (params = {}) => payload(http.get('/transactions', { params })),
    create: (transaction) => payload(http.post('/transactions', transaction)),
    remove: (id) => payload(http.delete(`/transactions/${id}`)),
  },
  budgets: {
    list: (month) => payload(http.get('/budgets', { params: { month } })),
    upsert: (budget) => payload(http.post('/budgets', budget)),
    remove: (id) => payload(http.delete(`/budgets/${id}`)),
  },
  dashboard: {
    summary: (month) => payload(http.get('/dashboard/summary', { params: { month } })),
  },
}
