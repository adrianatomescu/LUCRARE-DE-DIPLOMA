import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { GraduationCap } from 'lucide-react'
import DarkVeil from '../../components/background/DarkVeil'
import AboutModal from '../../components/modals/AboutModal'
import '../auth/auth.css'

interface Props {
  ctaTo?: string
}

export default function Landing({ ctaTo = '/login' }: Props) {
  const navigate = useNavigate()
  const [aboutOpen, setAboutOpen] = useState(false)

  return (
    <div className="auth-page">
      {/* Fundal animat */}
      <div className="auth-bg">
        <DarkVeil speed={0.3} />
      </div>
      <div className="auth-vignette" />

      <div className="landing-content">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
          className="flex flex-col items-center"
        >
          <h1 className="landing-title">CoreShield</h1>
          <p className="landing-tagline">Security Automation Engine</p>

          <button className="landing-cta" onClick={() => navigate(ctaTo)}>
            Începeți
          </button>
        </motion.div>
      </div>

      {/* Footer: teza / autor */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.4 }}
        className="landing-footer"
      >
        <button className="landing-footer-pill" onClick={() => setAboutOpen(true)}>
          <GraduationCap size={16} />
          <span>
            Lucrare de licență <span className="sep">·</span> <b>Adriana Tomescu</b>
          </span>
        </button>
      </motion.div>

      <AnimatePresence>
        {aboutOpen && <AboutModal onClose={() => setAboutOpen(false)} />}
      </AnimatePresence>
    </div>
  )
}
