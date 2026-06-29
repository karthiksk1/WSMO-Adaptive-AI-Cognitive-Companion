'use client'
import { useEffect, useRef, useState } from 'react'

// ── Animated canvas themes ────────────────────────────────────────────────────

function StarsCanvas({ opacity }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    const stars = []
    const shootingStars = []

    const resize = () => {
      canvas.width = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Static stars
    for (let i = 0; i < 180; i++) {
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.5 + 0.3,
        alpha: Math.random() * 0.7 + 0.3,
        twinkleSpeed: Math.random() * 0.02 + 0.005,
        twinkleDir: Math.random() > 0.5 ? 1 : -1,
      })
    }

    const spawnShooting = () => {
      shootingStars.push({
        x: Math.random() * canvas.width * 0.7,
        y: Math.random() * canvas.height * 0.4,
        len: Math.random() * 120 + 60,
        speed: Math.random() * 8 + 6,
        alpha: 1,
        angle: Math.PI / 4 + (Math.random() - 0.5) * 0.3,
      })
    }
    const shootInterval = setInterval(spawnShooting, 2200)

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Twinkle static stars
      stars.forEach(s => {
        s.alpha += s.twinkleSpeed * s.twinkleDir
        if (s.alpha > 1 || s.alpha < 0.2) s.twinkleDir *= -1
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,255,255,${s.alpha})`
        ctx.fill()
      })

      // Shooting stars
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const s = shootingStars[i]
        const grad = ctx.createLinearGradient(
          s.x, s.y,
          s.x - Math.cos(s.angle) * s.len,
          s.y - Math.sin(s.angle) * s.len
        )
        grad.addColorStop(0, `rgba(255,255,255,${s.alpha})`)
        grad.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.beginPath()
        ctx.moveTo(s.x, s.y)
        ctx.lineTo(s.x - Math.cos(s.angle) * s.len, s.y - Math.sin(s.angle) * s.len)
        ctx.strokeStyle = grad
        ctx.lineWidth = 1.5
        ctx.stroke()
        s.x += Math.cos(s.angle) * s.speed
        s.y += Math.sin(s.angle) * s.speed
        s.alpha -= 0.012
        if (s.alpha <= 0) shootingStars.splice(i, 1)
      }

      animId = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      cancelAnimationFrame(animId)
      clearInterval(shootInterval)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, #0a0a1a 0%, #0d1b3e 50%, #1a0a2e 100%)' }}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ opacity }} />
    </div>
  )
}

function CherryBlossomCanvas({ opacity }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    const petals = []

    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight }
    resize()
    window.addEventListener('resize', resize)

    for (let i = 0; i < 60; i++) {
      petals.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        size: Math.random() * 8 + 5,
        speedY: Math.random() * 1.5 + 0.5,
        speedX: Math.random() * 1 - 0.5,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.04,
        alpha: Math.random() * 0.6 + 0.4,
        color: `hsl(${340 + Math.random() * 20}, 80%, ${75 + Math.random() * 15}%)`,
      })
    }

    const drawPetal = (x, y, size, rotation, color, alpha) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rotation)
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.ellipse(0, 0, size, size * 0.6, 0, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.restore()
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      petals.forEach(p => {
        p.y += p.speedY
        p.x += p.speedX + Math.sin(p.y * 0.02) * 0.5
        p.rotation += p.rotSpeed
        if (p.y > canvas.height + 20) {
          p.y = -20
          p.x = Math.random() * canvas.width
        }
        drawPetal(p.x, p.y, p.size, p.rotation, p.color, p.alpha)
      })
      animId = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize) }
  }, [])

  return (
    <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #fce4ec 0%, #f8bbd0 40%, #ffeeff 100%)' }}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ opacity }} />
    </div>
  )
}

function RainCanvas({ opacity }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    const drops = []

    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight }
    resize()
    window.addEventListener('resize', resize)

    for (let i = 0; i < 150; i++) {
      drops.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        len: Math.random() * 20 + 10,
        speed: Math.random() * 8 + 6,
        alpha: Math.random() * 0.4 + 0.1,
      })
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      drops.forEach(d => {
        ctx.beginPath()
        ctx.moveTo(d.x, d.y)
        ctx.lineTo(d.x - 1, d.y + d.len)
        ctx.strokeStyle = `rgba(174,214,241,${d.alpha})`
        ctx.lineWidth = 1
        ctx.stroke()
        d.y += d.speed
        if (d.y > canvas.height) { d.y = -d.len; d.x = Math.random() * canvas.width }
      })
      animId = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize) }
  }, [])

  return (
    <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, #1a2a3a 0%, #2c3e50 100%)' }}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ opacity }} />
    </div>
  )
}

function AuroraBackground({ opacity }) {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#0a0f1e' }}>
      <div className="absolute inset-0" style={{ opacity }}>
        <div className="aurora-blob aurora-1" />
        <div className="aurora-blob aurora-2" />
        <div className="aurora-blob aurora-3" />
      </div>
      <style>{`
        .aurora-blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          mix-blend-mode: screen;
          animation: auroraFloat 8s ease-in-out infinite alternate;
        }
        .aurora-1 {
          width: 70%; height: 50%;
          top: -10%; left: -10%;
          background: radial-gradient(ellipse, rgba(0,255,150,0.35) 0%, transparent 70%);
          animation-duration: 9s;
        }
        .aurora-2 {
          width: 60%; height: 60%;
          top: 20%; right: -10%;
          background: radial-gradient(ellipse, rgba(100,50,255,0.3) 0%, transparent 70%);
          animation-duration: 11s;
          animation-delay: -3s;
        }
        .aurora-3 {
          width: 50%; height: 40%;
          bottom: -5%; left: 20%;
          background: radial-gradient(ellipse, rgba(0,180,255,0.25) 0%, transparent 70%);
          animation-duration: 13s;
          animation-delay: -6s;
        }
        @keyframes auroraFloat {
          0%   { transform: translate(0,0) scale(1); }
          33%  { transform: translate(3%,5%) scale(1.05); }
          66%  { transform: translate(-3%,3%) scale(0.97); }
          100% { transform: translate(2%,-4%) scale(1.03); }
        }
      `}</style>
    </div>
  )
}

function BubblesCanvas({ opacity }) {
  const canvasRef = useRef(null)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    const bubbles = []

    const resize = () => { canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight }
    resize()
    window.addEventListener('resize', resize)

    const colors = ['rgba(99,102,241,', 'rgba(168,85,247,', 'rgba(236,72,153,', 'rgba(59,130,246,']
    for (let i = 0; i < 25; i++) {
      bubbles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height + canvas.height,
        r: Math.random() * 30 + 10,
        speed: Math.random() * 0.8 + 0.3,
        alpha: Math.random() * 0.3 + 0.1,
        color: colors[Math.floor(Math.random() * colors.length)],
        wobble: Math.random() * Math.PI * 2,
        wobbleSpeed: Math.random() * 0.02 + 0.01,
      })
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      bubbles.forEach(b => {
        b.y -= b.speed
        b.wobble += b.wobbleSpeed
        const wx = b.x + Math.sin(b.wobble) * 20
        ctx.beginPath()
        ctx.arc(wx, b.y, b.r, 0, Math.PI * 2)
        ctx.strokeStyle = `${b.color}${b.alpha})`
        ctx.lineWidth = 1.5
        ctx.stroke()
        // Shine
        ctx.beginPath()
        ctx.arc(wx - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.2, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255,255,255,${b.alpha * 0.6})`
        ctx.fill()
        if (b.y < -b.r) { b.y = canvas.height + b.r; b.x = Math.random() * canvas.width }
      })
      animId = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize) }
  }, [])

  return (
    <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #1e1b4b 100%)' }}>
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" style={{ opacity }} />
    </div>
  )
}

function MeshGradient({ opacity }) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div style={{ opacity }} className="absolute inset-0">
        <div className="mesh-orb mesh-orb-1" />
        <div className="mesh-orb mesh-orb-2" />
        <div className="mesh-orb mesh-orb-3" />
        <div className="mesh-orb mesh-orb-4" />
      </div>
      <style>{`
        .mesh-orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(60px);
          animation: meshFloat 10s ease-in-out infinite alternate;
        }
        .mesh-orb-1 { width:55%; height:55%; top:-10%; left:-10%; background:radial-gradient(circle, rgba(99,102,241,0.5), transparent 70%); animation-duration:10s; }
        .mesh-orb-2 { width:50%; height:50%; top:30%; right:-10%; background:radial-gradient(circle, rgba(168,85,247,0.4), transparent 70%); animation-duration:13s; animation-delay:-4s; }
        .mesh-orb-3 { width:45%; height:45%; bottom:-10%; left:20%; background:radial-gradient(circle, rgba(236,72,153,0.35), transparent 70%); animation-duration:11s; animation-delay:-7s; }
        .mesh-orb-4 { width:40%; height:40%; top:10%; right:20%; background:radial-gradient(circle, rgba(59,130,246,0.3), transparent 70%); animation-duration:14s; animation-delay:-2s; }
        @keyframes meshFloat {
          0%   { transform: translate(0,0) scale(1); }
          50%  { transform: translate(4%,6%) scale(1.08); }
          100% { transform: translate(-3%,-4%) scale(0.95); }
        }
      `}</style>
    </div>
  )
}

// ── Custom media background ───────────────────────────────────────────────────

function CustomMediaBackground({ src, isVideo, opacity, blur }) {
  if (!src) return null
  return (
    <div className="absolute inset-0 overflow-hidden">
      {isVideo ? (
        <video
          src={src} autoPlay loop muted playsInline
          className="absolute inset-0 w-full h-full object-cover"
          style={{ opacity, filter: blur > 0 ? `blur(${blur}px)` : 'none' }}
        />
      ) : (
        <img
          src={src} alt="background"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ opacity, filter: blur > 0 ? `blur(${blur}px)` : 'none' }}
        />
      )}
    </div>
  )
}

// ── Main export ───────────────────────────────────────────────────────────────

export default function ChatBackground({ children }) {
  const [config, setConfig] = useState(null)

  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem('kiro_bg_config')
        setConfig(raw ? JSON.parse(raw) : null)
      } catch { setConfig(null) }
    }
    load()
    window.addEventListener('kiro_bg_change', load)
    return () => window.removeEventListener('kiro_bg_change', load)
  }, [])

  const theme = config?.theme || 'default'
  const opacity = config?.opacity ?? 0.85
  const blur = config?.blur ?? 0
  const customSrc = config?.customSrc || null
  const isVideo = config?.isVideo || false

  const renderBg = () => {
    if (customSrc) return <CustomMediaBackground src={customSrc} isVideo={isVideo} opacity={opacity} blur={blur} />
    switch (theme) {
      case 'stars':      return <StarsCanvas opacity={opacity} />
      case 'cherry':     return <CherryBlossomCanvas opacity={opacity} />
      case 'rain':       return <RainCanvas opacity={opacity} />
      case 'aurora':     return <AuroraBackground opacity={opacity} />
      case 'bubbles':    return <BubblesCanvas opacity={opacity} />
      case 'mesh':       return <MeshGradient opacity={opacity} />
      default:           return null
    }
  }

  return (
    <div className="relative flex-1 flex flex-col min-h-0 overflow-hidden">
      {renderBg()}
      {/* Overlay to keep text readable */}
      {theme !== 'default' || customSrc ? (
        <div className="absolute inset-0 bg-white/10 dark:bg-black/20 pointer-events-none" />
      ) : null}
      <div className="relative z-10 flex flex-col flex-1 min-h-0">
        {children}
      </div>
    </div>
  )
}
