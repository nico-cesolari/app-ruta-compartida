// Archivo: web/src/pages/landing.config.ts
// Configuración central de la landing "Próximamente".
// Cambiá los valores de este archivo para ajustar textos, fecha, premio y conexiones.

const env = (import.meta as ImportMeta & {
  env?: { VITE_WAITLIST_ENDPOINT?: string };
}).env;

export const LANDING_CONFIG = {
  brand: "Ruta Compartida",
  launchAt: "2027-01-01T00:00:00-03:00",
  timezone: "America/Argentina/Buenos_Aires",

  // Textos preexistentes: se conservan.
  title: "Próximamente...",
  existingIntro: "Falta cada vez menos para descubrir lo que viene.",
  launchLabel: "Lanzamiento",
  valueProposition: "Compartí tu viaje, ahorrá en cada kilómetro y viajá acompañado.",

  waitlist: {
    cta: "Quiero acceso anticipado",
    unavailableCta: "Inscripciones próximamente",
    unavailablePlaceholder: "El registro estará disponible próximamente",
    unavailableNotice: "La lista de espera todavía no está conectada. Volvé pronto para dejar tu correo.",
    unavailablePrizeNotice: "El reclamo del premio estará disponible cuando se habilite el registro.",
    loading: "Enviando…",
    trust: "Sin spam. Podés darte de baja cuando quieras.",
    success: "¡Listo! Te avisamos apenas salgamos",
    endpointError: "La lista todavía no está conectada. Configurá VITE_WAITLIST_ENDPOINT para activar los registros.",
    submitError: "No pudimos guardar tu correo. Revisá tu conexión e intentá nuevamente.",
    // TODO: VITE_WAITLIST_ENDPOINT debe ser una ruta de backend, Supabase Edge
    // Function, Formspree u otro servicio que acepte POST JSON { email, source }.
    endpoint: env?.VITE_WAITLIST_ENDPOINT ?? "",
  },

  countdownLabels: ["días", "horas", "minutos", "segundos"],

  riddle: {
    title: "Resolvé el acertijo y ganá acceso prioritario",
    subtitle: "Descubrí la palabra de 10 letras y desbloqueá: ",
    prompt: "Un auto inglés, color bola ocho y de mesa verde, solo vale la mitad del original importado.",
    prize: "Acceso prioritario al lanzamiento",
    // SHA-256 de la respuesta normalizada. No guardar la respuesta en texto plano.
    ANSWER_SHA256: "db33edb0296bf8f4737c321c82d2103e933f333d50fb3ae9f1758002c3e0dc79",
    incorrect: "Incorrecta. Averigua bien.",
    hint: "10 letras · solo letras sin tildes",
    maxAttempts: 5,
    lockDurationMs: 8000,
    successTitle: "¡Lo resolviste!",
    successAnswer: "La respuesta era CARPOOLING.",
    successDetail: "Bien visto. Ya falta menos para descubrir lo que viene.",
  },

  howItWorks: {
    title: "Cómo funciona",
    intro: "Organizar un viaje compartido puede ser así de simple.",
    steps: [
      { title: "1. Publicá tu ruta", description: "Contá desde dónde salís, hacia dónde vas y cuándo viajás.", icon: "route" },
      { title: "2. Sumá pasajeros", description: "Conectá con personas que comparten tu recorrido.", icon: "people" },
      { title: "3. Compartí los gastos", description: "Organizá el viaje y repartí los costos entre quienes viajan.", icon: "wallet" },
    ],
  },

  benefits: {
    title: "Viajar mejor, en compañía",
    items: [
      { title: "Ahorro", description: "Compartí los gastos del viaje y aprovechá cada kilómetro.", icon: "coins" },
      { title: "Seguridad", description: "Conocé a las personas con las que coordinás tu recorrido.", icon: "shield" },
      { title: "Comunidad", description: "Conectá con personas que van hacia el mismo destino.", icon: "heart" },
      { title: "Cuidado del ambiente", description: "Más personas compartiendo el camino en un mismo auto.", icon: "leaf" },
    ],
  },

  // Se oculta el bloque social mientras el valor sea 0. Nunca inventar cifras.
  waitlistCount: 0,
  sharing: {
    text: "Estoy esperando Ruta Compartida, sumate a la lista",
    whatsappLabel: "WhatsApp",
    xLabel: "X",
    copyLabel: "Copiar enlace",
    copiedLabel: "Enlace copiado",
    copyError: "No se pudo copiar el enlace.",
  },

  ui: {
    launchPill: "Lista de espera abierta",
    launchPillPending: "Lista de espera en preparación",
    heroEyebrow: "Una nueva forma de viajar",
    countdownTitle: "Cuenta regresiva",
    sceneAlt: "Un automóvil compartido recorre una ruta entre paisajes verdes y una ciudad, con paradas señalizadas en naranja",
    sceneLabel: "Ilustración 3D de un auto compartido recorriendo una ruta",
    floatingTripTitle: "Tu próximo viaje",
    floatingTripText: "Se disfruta más acompañado",
    floatingCommunityTitle: "Un mismo destino",
    floatingCommunityText: "Más caminos compartidos",
    riddleEyebrow: "Un desafío para los que llegan primero",
    riddleGroupLabel: "Respuesta del acertijo, diez letras",
    riddleChecking: "Comprobando…",
    riddleWaitPrefix: "Esperá",
    riddleSubmit: "Probar",
    riddleRemaining: "Intentos restantes: ",
    howEyebrow: "Simple, de principio a fin",
    benefitsEyebrow: "El camino también importa",
    communityEyebrow: "Nos encontramos en el camino",
    communityTitle: "El próximo viaje empieza con vos.",
    waitlistCountSuffix: "personas ya esperan Ruta Compartida",
    emailLabel: "Tu correo electrónico",
    emailPlaceholder: "Ingresá tu email",
    prizeEmailLabel: "Dejanos tu email para reclamar el premio",
    prizeEmailPlaceholder: "Tu correo electrónico",
    prizeSubmit: "Reclamar premio",
    footerTerms: "Términos",
    footerPrivacy: "Privacidad",
    adminTitle: "Acceso privado",
    adminUsername: "Usuario",
    adminPassword: "Clave",
    adminSubmit: "Ingresar",
    adminLoading: "Verificando…",
    adminClose: "Cerrar",
    adminError: "No se pudo validar el acceso.",
    hashError: "No se pudo comprobar la respuesta en este navegador.",
    socialDescription: "Redes sociales",
    legalDescription: "Información legal",
  },

  footer: {
    copyright: "© 2026 Ruta Compartida",
    socials: [
      { label: "Instagram", href: "#redes" },
      { label: "TikTok", href: "#redes" },
      { label: "X", href: "#redes" },
    ],
    termsHref: "#terminos",
    privacyHref: "#privacidad",
  },

  // TODO: conectar estos eventos con GA4, PostHog u otra analítica.
  analyticsEvent: "ruta-compartida:analytics",
} as const;

export type LandingAnalyticsEvent =
  | "registro"
  | "intento_acertijo"
  | "acierto_acertijo"
  | "compartir";
