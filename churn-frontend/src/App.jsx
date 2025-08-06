import React, { useState } from 'react'
import { BrowserRouter as Router, Routes, Route, NavLink } from 'react-router-dom'
import { Home, BarChart3, Upload, Monitor, Menu, X, TrendingUp } from 'lucide-react'
import HomePage from './pages/Home'
import Predict from './pages/Predict.jsx'
import BatchUpload from './pages/BatchUpload'
import MonitorPage from './pages/MonitorPage'

const navigation = [
  { name: 'Home', href: '/', icon: Home },
  { name: 'Predict', href: '/predict', icon: BarChart3 },
  { name: 'Batch Predict', href: '/batch', icon: Upload },
  { name: 'Monitor', href: '/monitor', icon: Monitor },
]

export default function App() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <Router>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-md shadow-lg border-b border-white/20 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              {/* Logo */}
              <div className="flex items-center">
                <div className="flex-shrink-0 flex items-center">
                  <TrendingUp className="h-8 w-8 text-blue-600 mr-3" />
                  <h1 className="text-xl font-bold text-gray-900">
                    Churn Analytics
                  </h1>
                </div>
              </div>

              {/* Desktop Navigation */}
              <nav className="hidden md:block">
                <div className="flex items-center space-x-1">
                  {navigation.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.name}
                        to={item.href}
                        className={({ isActive }) =>
                          `flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                            isActive
                              ? 'bg-blue-100 text-blue-700 shadow-sm'
                              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 mr-2" />
                        {item.name}
                      </NavLink>
                    )
                  })}
                </div>
              </nav>

              {/* Mobile menu button */}
              <div className="md:hidden">
                <button
                  type="button"
                  className="inline-flex items-center justify-center p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500"
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                >
                  {mobileMenuOpen ? (
                    <X className="h-6 w-6" />
                  ) : (
                    <Menu className="h-6 w-6" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <div className="md:hidden border-t border-gray-200 bg-white/95 backdrop-blur-md">
              <div className="px-2 pt-2 pb-3 space-y-1">
                {navigation.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.name}
                      to={item.href}
                      className={({ isActive }) =>
                        `flex items-center px-3 py-2 rounded-md text-base font-medium transition-all duration-200 ${
                          isActive
                            ? 'bg-blue-100 text-blue-700'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                        }`
                      }
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Icon className="h-5 w-5 mr-3" />
                      {item.name}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          )}
        </header>

        {/* Main Content */}
        <main className="flex-1">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/predict" element={<Predict />} />
              <Route path="/batch" element={<BatchUpload />} />
              <Route path="/monitor" element={<MonitorPage />} />
            </Routes>
          </div>
        </main>

        {/* Footer */}
        <footer className="bg-white/80 backdrop-blur-md border-t border-gray-200 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <TrendingUp className="h-5 w-5 text-blue-600 mr-2" />
                <p className="text-sm text-gray-600">
                  © 2025 Churn Analytics. Built with React & Machine Learning.
                </p>
              </div>
              <div className="text-sm text-gray-500">
                v2.1.0
              </div>
            </div>
          </div>
        </footer>
      </div>
    </Router>
  )
}