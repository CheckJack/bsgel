export type NailTryOnLanguage = "pt" | "en";

type ErrorKey =
  | "bad_image"
  | "too_large"
  | "no_result"
  | "busy"
  | "hourly_limit"
  | "daily_limit"
  | "shade_not_found"
  | "generic";

export type NailTryOnCopy = {
  launcherTitle: string;
  launcherBody: string;
  launcherButton: string;
  adminBadge: string;
  dialogTitle: string;
  close: string;
  uploadTitle: string;
  uploadBody: string;
  choosePhoto: string;
  tips: [string, string, string];
  loadingSteps: [string, string, string];
  cancel: string;
  dragHint: string;
  before: string;
  after: string;
  sliderLabel: string;
  regenerate: string;
  newPhoto: string;
  download: string;
  retry: string;
  disclaimer: string;
  errors: Record<ErrorKey, string>;
};
export type NailTryOnErrorKey = ErrorKey;

const copy: Record<NailTryOnLanguage, NailTryOnCopy> = {
  pt: {
    launcherTitle: "Veja esta cor nas suas unhas",
    launcherBody: "Uma foto chega para uma pré-visualização realista.",
    launcherButton: "Experimentar",
    adminBadge: "Pré-visualização IA",
    dialogTitle: "Experimentar cor",
    close: "Fechar",
    uploadTitle: "Fotografe as suas unhas",
    uploadBody: "Tire uma foto agora ou escolha uma da galeria.",
    choosePhoto: "Escolher foto",
    tips: ["Luz natural", "Unhas visíveis e em foco", "Sem filtros"],
    loadingSteps: ["A aplicar a cor", "A ajustar o brilho", "Quase pronto"],
    cancel: "Cancelar",
    dragHint: "Arraste para comparar",
    before: "Antes",
    after: "Depois",
    sliderLabel: "Comparar antes e depois",
    regenerate: "Gerar de novo",
    newPhoto: "Nova foto",
    download: "Guardar",
    retry: "Tentar novamente",
    disclaimer: "Pré-visualização gerada por IA — a cor real pode variar. A sua foto não é guardada.",
    errors: {
      bad_image: "Não foi possível ler esta foto. Experimente outra.",
      too_large: "A foto é demasiado grande. Experimente outra.",
      no_result: "Não encontrámos unhas nesta foto. Experimente uma foto mais próxima, com boa luz.",
      busy: "O serviço está ocupado. Tente novamente dentro de momentos.",
      hourly_limit: "Atingiu o limite desta hora. Tente mais tarde.",
      daily_limit: "O limite diário partilhado de pré-visualizações foi atingido. Tente amanhã.",
      shade_not_found: "Esta cor já não está disponível.",
      generic: "Algo correu mal. Tente novamente.",
    },
  },
  en: {
    launcherTitle: "See this colour on your nails",
    launcherBody: "One photo is all it takes for a realistic preview.",
    launcherButton: "Try it on",
    adminBadge: "AI nail preview",
    dialogTitle: "Try the colour",
    close: "Close",
    uploadTitle: "Photograph your nails",
    uploadBody: "Take a photo now or choose one from your gallery.",
    choosePhoto: "Choose photo",
    tips: ["Natural light", "Nails visible and in focus", "No filters"],
    loadingSteps: ["Applying the colour", "Adjusting the shine", "Almost ready"],
    cancel: "Cancel",
    dragHint: "Drag to compare",
    before: "Before",
    after: "After",
    sliderLabel: "Compare before and after",
    regenerate: "Generate again",
    newPhoto: "New photo",
    download: "Save",
    retry: "Try again",
    disclaimer: "AI-generated preview — the real colour may vary. Your photo is not stored.",
    errors: {
      bad_image: "We couldn't read this photo. Try another one.",
      too_large: "The photo is too large. Try another one.",
      no_result: "We couldn't find nails in this photo. Try a closer photo in good light.",
      busy: "The service is busy. Please try again in a moment.",
      hourly_limit: "You've reached this hour's limit. Please try later.",
      daily_limit: "Today's shared try-on limit has been reached. Please try tomorrow.",
      shade_not_found: "This shade is no longer available.",
      generic: "Something went wrong. Please try again.",
    },
  },
};

export function nailTryOnCopy(language: string): NailTryOnCopy {
  return language === "en" ? copy.en : copy.pt;
}
