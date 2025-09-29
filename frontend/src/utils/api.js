// API utility functions
const API_BASE_URL = import.meta.env.VITE_API_URL || '';

// Helper function to build API URLs
export const getApiUrl = (endpoint = '') => {
  // Handle undefined or null endpoint
  if (!endpoint) {
    endpoint = '';
  }
  
  // Remove leading slash if present
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
  
  // Debug logging
  console.log('API_BASE_URL:', API_BASE_URL);
  console.log('endpoint:', endpoint);
  console.log('cleanEndpoint:', cleanEndpoint);
  
  // If we have a base URL (production), use it
  if (API_BASE_URL) {
    const url = `${API_BASE_URL}/${cleanEndpoint}`;
    console.log('Using production URL:', url);
    return url;
  }
  
  // For development, use relative path (will use Vite proxy)
  const url = `/${cleanEndpoint}`;
  console.log('Using development URL:', url);
  return url;
};

// Helper function for API calls
export const apiCall = async (endpoint, options = {}) => {
  const url = getApiUrl(endpoint);
  return fetch(url, options);
};

// Export the base URL for direct use if needed
export const API_URL = API_BASE_URL;
