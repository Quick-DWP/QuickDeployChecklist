import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PublicClientApplication } from '@azure/msal-browser'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './auth'
import { apiUrl, getAzureAdConfig, initAppConfig } from './config'

const AUTH_STORAGE_KEY = 'appdeploy.auth.user'

const mapAzureBootstrapError = (message: string) => {
  if (message.includes('interaction_in_progress')) {
    return 'Microsoft sign-in is already in progress. Please try again once.'
  }
  return 'Microsoft login failed. Please try again.'
}

await initAppConfig()

const azureAdConfig = getAzureAdConfig()
if (azureAdConfig.isConfigured) {
  try {
    const msal = new PublicClientApplication({
      auth: {
        clientId: azureAdConfig.client_id,
        authority: `https://login.microsoftonline.com/${azureAdConfig.tenant_id}`,
        redirectUri: window.location.origin,
        postLogoutRedirectUri: window.location.origin,
      },
      cache: {
        cacheLocation: 'sessionStorage',
      },
    })

    await msal.initialize()
    const redirectResult = await msal.handleRedirectPromise()

    if (redirectResult?.idToken) {
      const response = await fetch(apiUrl('/api/auth/azure-login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: redirectResult.idToken }),
      })

      const result = await response.json()
      if (!response.ok || !result?.ok) {
        throw new Error(result?.message || 'Microsoft login failed')
      }

      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({
          user: result.data.user,
          accessToken: result.data.accessToken,
          provider: result.data.provider,
        }),
      )
      window.history.replaceState({}, document.title, '/login')
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '')
    sessionStorage.setItem('msLoginError', mapAzureBootstrapError(msg))
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
