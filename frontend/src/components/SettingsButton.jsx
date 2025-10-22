import React, { useState } from 'react'
import { FiSettings, FiX } from 'react-icons/fi'

const SettingsButton = ({ 
  settings = [], 
  hasAccess = true, 
  className = "",
  buttonSize = "sm"
}) => {
  const [isOpen, setIsOpen] = useState(false)

  if (!hasAccess) {
    return null
  }

  const buttonClasses = {
    sm: "p-2",
    md: "p-3",
    lg: "p-4"
  }

  return (
    <>
      {/* Settings Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={`${buttonClasses[buttonSize]} rounded-lg transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 ${className}`}
        title="Settings"
      >
        <FiSettings className="w-4 h-4 text-slate-600 dark:text-slate-400" />
      </button>

      {/* Settings Modal */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center"
          style={{ zIndex: 9999 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsOpen(false)
            }
          }}
        >
          <div 
            className="bg-white dark:bg-slate-800 rounded-xl shadow-xl max-w-4xl w-full mx-4 max-h-[80vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Settings
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <FiX className="w-5 h-5 text-slate-600 dark:text-slate-400" />
              </button>
            </div>

            {/* Settings Content */}
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              {settings.length === 0 ? (
                <p className="text-slate-600 dark:text-slate-400 text-center py-8">
                  No settings available for this tab.
                </p>
              ) : (
                <div className="space-y-6">
                  {settings.map((setting, index) => (
                    <div key={index} className="space-y-2">
                      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                        {setting.label}
                      </label>
                      {setting.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {setting.description}
                        </p>
                      )}
                      {setting.type === 'toggle' && (
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={setting.value}
                            onChange={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              if (setting.onChange) {
                                setting.onChange(e.target.checked)
                              }
                            }}
                            className="sr-only"
                          />
                          <div className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                            setting.value ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-600'
                          }`}>
                            <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                              setting.value ? 'translate-x-6' : 'translate-x-1'
                            }`} />
                          </div>
                          <span className="ml-3 text-sm text-slate-700 dark:text-slate-300">
                            {setting.value ? 'Enabled' : 'Disabled'}
                          </span>
                        </label>
                      )}
                      {setting.type === 'select' && (
                        <select
                          value={setting.value}
                          onChange={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            if (setting.onChange) {
                              setting.onChange(e.target.value)
                            }
                          }}
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          {setting.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      )}
                      {setting.type === 'input' && (
                        <input
                          type={setting.inputType || 'text'}
                          value={setting.value}
                          onChange={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            if (setting.onChange) {
                              setting.onChange(e.target.value)
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              e.stopPropagation()
                            }
                          }}
                          placeholder={setting.placeholder}
                          className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      )}
                      {setting.type === 'button' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            if (setting.onClick) {
                              setting.onClick()
                            }
                          }}
                          disabled={setting.disabled}
                          className={`w-full px-4 py-2 rounded-lg transition-colors font-medium ${
                            setting.disabled 
                              ? 'bg-slate-300 dark:bg-slate-600 text-slate-500 dark:text-slate-400 cursor-not-allowed' 
                              : setting.className || 'bg-blue-600 hover:bg-blue-700 text-white'
                          }`}
                        >
                          {setting.value}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end gap-3 p-6 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setIsOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default SettingsButton

