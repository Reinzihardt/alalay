import { useState } from 'react'
import Landing from './components/Landing'

function App() {
  const [role, setRole] = useState(null)
  if (!role) return <Landing onLaunch={setRole} />
  return (
    <main className="grid min-h-screen place-items-center bg-navy p-6 text-white">
      <div className="text-center">
        <p className="mb-4 text-lg">{role === 'owner' ? "Maria's Store" : 'CL Staff View'} (app shell coming next)</p>
        <button type="button" onClick={() => setRole(null)} className="rounded-full bg-gold px-6 py-3 font-bold text-ink">← Back to landing</button>
      </div>
    </main>
  )
}
export default App
