import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import '../../pages/auth/auth.css'

type Tab = 'about' | 'architecture' | 'roles'

interface RoleInfo {
  key: string
  label: string
  points: string[]
}

const ROLES: RoleInfo[] = [
  {
    key: 'ADMINISTRATOR',
    label: 'Administrator',
    points: [
      'Gestionează utilizatorii — creare, editare, dezactivare, ștergere',
      'Poate modifica rolurile altor utilizatori',
      'Are acces complet la toate alertele',
      'Vede dashboard-ul general al platformei',
    ],
  },
  {
    key: 'SECURITY_ANALYST',
    label: 'Security Analyst',
    points: [
      'Vizualizează și filtrează alertele',
      'Schimbă statusul unei alerte (New → In Progress → Resolved)',
      'Adaugă observații pe alertă',
      'Clasifică alertele cu ajutorul modelului ML',
    ],
  },
  {
    key: 'SECURITY_ENGINEER',
    label: 'Security Engineer',
    points: [
      'Configurează pragurile de risc',
      'Activează sau dezactivează regulile de clasificare',
      'Testează clasificarea în simulator, fără să afecteze date reale',
    ],
  },
  {
    key: 'MANAGER',
    label: 'Manager',
    points: [
      'Are un dashboard cu statistici și grafice',
      'Vede lista alertelor critice',
      'Generează rapoarte sumare, cu text descriptiv automat',
    ],
  },
  {
    key: 'AUDITOR',
    label: 'Auditor',
    points: [
      'Vizualizează, read-only, toate alertele',
      'Are acces la raportul sumar',
      'Consultă jurnalul de audit — istoricul acțiunilor din platformă',
    ],
  },
]

interface Props {
  onClose: () => void
}

export default function AboutModal({ onClose }: Props) {
  const [tab, setTab] = useState<Tab>('about')
  const [selectedRole, setSelectedRole] = useState<RoleInfo | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (selectedRole) setSelectedRole(null)
      else onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedRole, onClose])

  return (
    <div className="info-modal-overlay" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="info-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="info-modal-close" onClick={onClose} aria-label="Închide" title="Închide">
          <X size={18} />
        </button>

        <div className="info-tabs">
          <button
            className={`info-tab${tab === 'about' ? ' is-active' : ''}`}
            onClick={() => setTab('about')}
          >
            Despre aplicație
          </button>
          <button
            className={`info-tab${tab === 'architecture' ? ' is-active' : ''}`}
            onClick={() => setTab('architecture')}
          >
            Arhitectură
          </button>
          <button
            className={`info-tab${tab === 'roles' ? ' is-active' : ''}`}
            onClick={() => setTab('roles')}
          >
            Roluri
          </button>
        </div>

        {tab === 'about' && (
          <div>
            <h3>Despre aplicație</h3>
            <p className="about-lead">
              CoreShield este lucrarea mea de licență — o platformă SOAR (Security
              Orchestration, Automation and Response) care arată cum poate fi automatizat,
              cel puțin în parte, răspunsul la incidente de securitate.
            </p>
            <p className="about-lead">
              Ideea de bază e simplă: când apare o alertă suspectă, ea nu mai ajunge direct
              pe masa unui om care trebuie să o analizeze de la zero. Datele alertei sunt
              trimise unui model de Machine Learning, care estimează cât de riscantă este
              situația și recomandă o acțiune. În funcție de gravitate, platforma poate
              izola simulat o adresă IP suspectă, poate deschide automat un task de
              investigație pentru echipa de securitate, sau poate marca alerta drept una de
              risc scăzut, fără să mai fie nevoie de intervenție imediată.
            </p>
            <p className="about-lead">
              Tot procesul rămâne vizibil și auditabil — fiecare decizie automată e
              înregistrată în istoricul alertei, ca să poată fi verificată ulterior de un
              auditor sau de un manager.
            </p>
          </div>
        )}

        {tab === 'architecture' && (
          <div>
            <h3>Arhitectură</h3>
            <p className="about-lead">
              Sub capotă, aplicația e împărțită în trei componente care colaborează între ele:
            </p>
            <ul className="about-list">
              <li><b>Frontend</b> — React + TypeScript + Vite + Tailwind CSS</li>
              <li><b>Backend</b> — FastAPI + SQLAlchemy + PostgreSQL, expune API-ul REST</li>
              <li>
                <b>ML</b> — serviciu separat, cu un Random Forest Classifier (scikit-learn),
                care primește datele alertei și returnează nivelul de risc
              </li>
            </ul>
          </div>
        )}

        {tab === 'roles' && (
          <div>
            <h3>Roluri</h3>
            <p className="about-lead">
              Platforma are cinci tipuri de utilizatori, fiecare cu propriul set de unelte.
              Apasă pe un rol pentru a vedea ce poate face.
            </p>
            <div className="about-roles">
              {ROLES.map((r) => (
                <button
                  key={r.key}
                  className="about-role-pill-btn"
                  onClick={() => setSelectedRole(r)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {selectedRole && (
          <div
            className="role-modal-overlay"
            onClick={(e) => {
              e.stopPropagation()
              setSelectedRole(null)
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.2 }}
              className="role-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="role-modal-close"
                onClick={() => setSelectedRole(null)}
                aria-label="Închide"
                title="Închide"
              >
                <X size={15} />
              </button>
              <h4>{selectedRole.label}</h4>
              <ul className="about-list">
                {selectedRole.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}
