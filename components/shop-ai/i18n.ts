import type { ShopAiIntent } from "@/lib/shop-ai/intents";
import type { ShopAiAccountState } from "@/lib/shop-ai/types";

/**
 * Kept out of lib/translations on purpose: these strings ship only inside the
 * lazily loaded assistant chunk, so customers never download them.
 */
type IntentCopy = { title: string; description: string; prompt: string };

const en = {
  name: "Bio Sculpture Assistant",
  open: "Open shop assistant",
  close: "Close",
  newChat: "New chat",
  launcherLabel: "Assistant",
  greeting: (name?: string | null) => (name ? `Hi ${name}` : "Hi there"),
  intro:
    "I can help you find products, understand professional access, choose training and get to the right place fast.",
  helpLabel: "How can I help?",
  placeholder: "Ask about products, training, orders…",
  send: "Send",
  stop: "Stop",
  stopped: "Stopped",
  copy: "Copy",
  copied: "Copied",
  retry: "Try again",
  thinking: "Thinking",
  disclaimer: "AI can make mistakes. Check product pages for final details.",
  context: "Context",
  steps: {
    searching: "Searching the catalogue",
    reading: "Reading product details",
    preparing: "Preparing suggestions",
    checking: "Checking your account",
  },
  account: {
    titles: {
      guest: "You're not signed in",
      customer: "Customer account",
      pending: "Certificate under review",
      approved: "Certified professional",
      rejected: "Certificate not approved",
      admin: "Administrator",
    } as Record<ShopAiAccountState, string>,
    bodies: {
      guest: "Sign in or create an account to buy and to request professional access.",
      customer: "You can buy retail ranges. Professional ranges need an approved certificate.",
      pending: "The Bio Sculpture team is reviewing your certificate. Retail ranges stay available meanwhile.",
      approved: "Your certificate is approved.",
      rejected: "Your last certificate wasn't approved. You can send a new one.",
      admin: "Full access to every range.",
    } as Record<ShopAiAccountState, string>,
    reason: "Reason",
    refusedOn: "Refused on",
    stillLocked: "Still locked",
    actions: {
      signIn: "Sign in",
      register: "Create account",
      upload: "Upload certificate",
      reupload: "Send new certificate",
      viewStatus: "View status",
      training: "See training",
    },
  },
  viewAs: {
    button: "View as",
    title: "View as",
    hint: "Only changes the assistant's answers for you. Real accounts aren't touched.",
    previewing: "Viewing as",
    certification: "Certification",
    states: {
      admin: "Me (admin)",
      guest: "Visitor without account",
      customer: "Customer, no certificate",
      pending: "Certificate under review",
      approved: "Certified professional",
      rejected: "Certificate refused",
    },
  },
  card: {
    professional: "Professional",
    needsCertification: "Requires certification",
    outOfStock: "Out of stock",
    hemaFree: "HEMA free",
    viewAll: "View more",
  },
  aboutProduct: {
    label: "About this product",
    prompt: "Tell me about this product and what pairs well with it.",
  },
  errors: {
    busy: "The assistant is busy right now. Please try again in a moment.",
    rate_limited: "You're sending messages quickly. Please wait a few seconds.",
    daily_limit: "You've reached today's message limit. Please come back tomorrow.",
    not_configured: "The assistant isn't configured on the server (missing AI key).",
    failed: "Something went wrong. Please try again.",
    network: "Connection lost. Check your internet and try again.",
  },
  intents: {
    discover: {
      title: "Find products",
      description: "Systems, colours and the right fit",
      prompt: "Help me find the right Bio Sculpture products for me.",
    },
    eligibility: {
      title: "Professional access",
      description: "What I can buy and why",
      prompt: "Which products can I buy, and what do I need for professional ranges?",
    },
    certifications: {
      title: "Certifications",
      description: "How to get certified",
      prompt: "How do Bio Sculpture certifications work and how do I get one?",
    },
    training: {
      title: "Training advisor",
      description: "The right course for my level",
      prompt: "Which Bio Sculpture training is right for me?",
    },
    starterKits: {
      title: "Starter kits",
      description: "Build a first basket",
      prompt: "Help me put together a starter kit.",
    },
    orders: {
      title: "Orders & support",
      description: "Tracking, returns, help",
      prompt: "I need help with an order.",
    },
    technical: {
      title: "Technical help",
      description: "Application, removal, care",
      prompt: "I have a technical question about application.",
    },
  } satisfies Record<ShopAiIntent, IntentCopy>,
};

export type ShopAiCopy = typeof en;

const pt: ShopAiCopy = {
  name: "Assistente Bio Sculpture",
  open: "Abrir assistente da loja",
  close: "Fechar",
  newChat: "Nova conversa",
  launcherLabel: "Assistente",
  greeting: (name) => (name ? `Olá ${name}` : "Olá"),
  intro:
    "Posso ajudar a encontrar produtos, perceber o acesso profissional, escolher formação e chegar rapidamente ao sítio certo.",
  helpLabel: "Como posso ajudar?",
  placeholder: "Pergunte sobre produtos, formação, encomendas…",
  send: "Enviar",
  stop: "Parar",
  stopped: "Interrompido",
  copy: "Copiar",
  copied: "Copiado",
  retry: "Tentar novamente",
  thinking: "A pensar",
  disclaimer: "A IA pode errar. Confirme os detalhes na página do produto.",
  context: "Contexto",
  steps: {
    searching: "A pesquisar no catálogo",
    reading: "A ler detalhes do produto",
    preparing: "A preparar sugestões",
    checking: "A verificar a sua conta",
  },
  account: {
    titles: {
      guest: "Sessão não iniciada",
      customer: "Conta de cliente",
      pending: "Certificado em análise",
      approved: "Profissional certificado",
      rejected: "Certificado não aprovado",
      admin: "Administrador",
    },
    bodies: {
      guest: "Inicie sessão ou crie conta para comprar e pedir acesso profissional.",
      customer: "Pode comprar as gamas de retalho. As gamas profissionais requerem um certificado aprovado.",
      pending: "A equipa Bio Sculpture está a analisar o seu certificado. Entretanto, as gamas de retalho continuam disponíveis.",
      approved: "O seu certificado está aprovado.",
      rejected: "O último certificado não foi aprovado. Pode enviar um novo.",
      admin: "Acesso total a todas as gamas.",
    },
    reason: "Motivo",
    refusedOn: "Recusado em",
    stillLocked: "Ainda bloqueado",
    actions: {
      signIn: "Iniciar sessão",
      register: "Criar conta",
      upload: "Enviar certificado",
      reupload: "Enviar novo certificado",
      viewStatus: "Ver estado",
      training: "Ver formações",
    },
  },
  viewAs: {
    button: "Ver como",
    title: "Ver como",
    hint: "Só altera as respostas do assistente para si. Nenhuma conta real é alterada.",
    previewing: "A ver como",
    certification: "Certificação",
    states: {
      admin: "Eu (administrador)",
      guest: "Visitante sem conta",
      customer: "Cliente sem certificado",
      pending: "Certificado em análise",
      approved: "Profissional certificado",
      rejected: "Certificado recusado",
    },
  },
  card: {
    professional: "Profissional",
    needsCertification: "Requer certificação",
    outOfStock: "Esgotado",
    hemaFree: "Sem HEMA",
    viewAll: "Ver mais",
  },
  aboutProduct: {
    label: "Sobre este produto",
    prompt: "Fale-me sobre este produto e o que combina bem com ele.",
  },
  errors: {
    busy: "O assistente está ocupado. Tente novamente dentro de momentos.",
    rate_limited: "Está a enviar mensagens muito depressa. Aguarde alguns segundos.",
    daily_limit: "Atingiu o limite de mensagens de hoje. Volte amanhã.",
    not_configured: "O assistente não está configurado no servidor (falta a chave de IA).",
    failed: "Algo correu mal. Tente novamente.",
    network: "Ligação perdida. Verifique a internet e tente novamente.",
  },
  intents: {
    discover: {
      title: "Encontrar produtos",
      description: "Sistemas, cores e o ideal para si",
      prompt: "Ajude-me a encontrar os produtos Bio Sculpture certos para mim.",
    },
    eligibility: {
      title: "Acesso profissional",
      description: "O que posso comprar e porquê",
      prompt: "Que produtos posso comprar e o que preciso para as gamas profissionais?",
    },
    certifications: {
      title: "Certificações",
      description: "Como obter certificação",
      prompt: "Como funcionam as certificações Bio Sculpture e como obtenho uma?",
    },
    training: {
      title: "Formação",
      description: "O curso certo para o meu nível",
      prompt: "Que formação Bio Sculpture é a mais indicada para mim?",
    },
    starterKits: {
      title: "Kits de iniciação",
      description: "Montar um primeiro cesto",
      prompt: "Ajude-me a montar um kit de iniciação.",
    },
    orders: {
      title: "Encomendas e apoio",
      description: "Envio, devoluções, ajuda",
      prompt: "Preciso de ajuda com uma encomenda.",
    },
    technical: {
      title: "Ajuda técnica",
      description: "Aplicação, remoção, cuidados",
      prompt: "Tenho uma dúvida técnica sobre aplicação.",
    },
  },
};

export function getShopAiCopy(language: string): ShopAiCopy {
  return language === "pt" ? pt : en;
}

export type ShopAiErrorCode = keyof ShopAiCopy["errors"];
