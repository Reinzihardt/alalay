import { useState } from 'react'
import { api } from './apiClient.js'
import Landing from './components/Landing'
import { OwnerView } from './views/OwnerView.jsx'
import { StaffView } from './views/StaffView.jsx'
import './styles/app.css'

const DEMO_PIN = '1234'

function App() {
  const [view, setView] = useState('landing')
  const [error, setError] = useState('')

  async function launch(role) {
    setError('')
    try {
      await api.authDemo(role, DEMO_PIN)
      setView(role)
      window.scrollTo?.({ top: 0, behavior: 'instant' })
    } catch (caught) {
      setError(caught.message || 'Could not open the demo. Please try again.')
    }
  }

  const goHome = () => {
    setView('landing')
    window.scrollTo?.({ top: 0, behavior: 'instant' })
  }

  if (view === 'owner') return <OwnerView onHome={goHome} onSwitch={() => launch('staff')} />
  if (view === 'staff') return <StaffView onHome={goHome} onSwitch={() => launch('owner')} />

  return (
    <>
      {error && (
        <p role="alert" className="fixed inset-x-4 top-4 z-50 rounded-lg bg-red-700 p-3 text-center text-sm font-semibold text-white">
          {error}
        </p>
      )}
      <Landing onLaunch={launch} />
    </>
  )
}

export default App
