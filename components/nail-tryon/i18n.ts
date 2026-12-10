export type NailTryOnLanguage = "pt" | "en";

type ErrorKey =
  | "bad_image"
  | "too_large"
  | "no_result"
  | "busy"
  | "hourly_limit"
  | "daily_limit"
  | "personal_limit"
  | "shade_not_found"
  | "generic";

export type NailTryOnCopy = {
  launcherTitle: string;
  launcherBody: string;
  launcherButton: string;
  cardButton: string;
  aiBadge: string;
  dialogTitle: string;
  close: string;
  uploadTitle: string;
  uploadBody: string;
  takePhoto: string;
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
  share: string;
  shareText: (shade: string) => string;
  retry: string;
  disclaimer: string;
  searchPlaceholder: string;
  searchEmpty: string;
  searchNoResults: string;
  searchPickHint: string;
  shadesTitle: string;
  shadesHint: string;
  shadeTried: string;
  remaining: (n: number) => string;
  addToCart: string;
  adding: string;
  added: string;
  viewCart: string;
  outOfStock: string;
  certification: string;
  viewProduct: string;
  completeTitle: string;
  completeBody: string;
  addCompanion: (name: string) => string;
  companionAdded: string;
  bundleCta: string;
  addedToast: string;
  addFailed: string;
  errors: Record<ErrorKey, string>;
};
export type NailTryOnErrorKey = ErrorKey;

const copy: Record<NailTryOnLanguage, NailTryOnCopy> = {
  pt: {
    launcherTitle: "Veja esta cor nas suas unhas",
    launcherBody: "Uma foto chega — experimente várias cores sem sair da página.",
    launcherButton: "Experimentar",
    cardButton: "Experimentar nas unhas",
    aiBadge: "IA",
    dialogTitle: "Experimentar cor",
    close: "Fechar",
    uploadTitle: "Fotografe as suas unhas",
    uploadBody: "Tire uma foto agora ou escolha uma da galeria. Depois pode trocar de cor com a mesma foto.",
    takePhoto: "Tirar foto",
    choosePhoto: "Escolher da galeria",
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
    share: "Partilhar",
    shareText: (shade) => `Experimentei a cor ${shade} da Bio Sculpture`,
    retry: "Tentar novamente",
    disclaimer: "Pré-visualização gerada por IA — a cor real pode variar. A sua foto não é guardada.",
    searchPlaceholder: "Procurar uma cor…",
    searchEmpty: "Escreva o nome da cor para começar",
    searchNoResults: "Nenhuma cor encontrada",
    searchPickHint: "Escolha uma cor para experimentar nas unhas",
    shadesTitle: "Experimente outras cores",
    shadesHint: "Mesma foto — toque numa cor",
    shadeTried: "Já experimentada",
    remaining: (n) =>
      n === 1 ? "Resta 1 pré-visualização hoje" : `Restam ${n} pré-visualizações hoje`,
    addToCart: "Adicionar ao carrinho",
    adding: "A adicionar…",
    added: "Adicionado · Ver carrinho",
    viewCart: "Ver carrinho",
    outOfStock: "Esgotado",
    certification: "Produto profissional · Ver detalhes",
    viewProduct: "Ver produto",
    completeTitle: "Complete o look",
    completeBody: "Base e top para cor uniforme, brilho e maior duração.",
    addCompanion: (name) => `Adicionar ${name}`,
    companionAdded: "Adicionado",
    bundleCta: "Ver pack Base + Top + Cor",
    addedToast: "Adicionado ao carrinho",
    addFailed: "Não foi possível adicionar. Tente novamente.",
    errors: {
      bad_image: "Não foi possível ler esta foto. Experimente outra.",
      too_large: "A foto é demasiado grande. Experimente outra.",
      no_result: "Não encontrámos unhas nesta foto. Experimente uma foto mais próxima, com boa luz.",
      busy: "O serviço está ocupado. Tente novamente dentro de momentos.",
      hourly_limit: "Atingiu o limite desta hora. Tente mais tarde.",
      daily_limit: "O limite diário de pré-visualizações foi atingido. Volte amanhã para experimentar mais cores.",
      personal_limit:
        "Atingiu o seu limite de 5 pré-visualizações para hoje. Volte amanhã para experimentar mais cores.",
      shade_not_found: "Esta cor já não está disponível.",
      generic: "Algo correu mal. Tente novamente.",
    },
  },
  en: {
    launcherTitle: "See this colour on your nails",
    launcherBody: "One photo — try several shades without leaving the page.",
    launcherButton: "Try it on",
    cardButton: "Try on my nails",
    aiBadge: "AI",
    dialogTitle: "Try the colour",
    close: "Close",
    uploadTitle: "Photograph your nails",
    uploadBody: "Take a photo now or choose one from your gallery. You can then switch shades on the same photo.",
    takePhoto: "Take photo",
    choosePhoto: "Choose from gallery",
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
    share: "Share",
    shareText: (shade) => `I tried ${shade} by Bio Sculpture`,
    retry: "Try again",
    disclaimer: "AI-generated preview — the real colour may vary. Your photo is not stored.",
    searchPlaceholder: "Search for a colour…",
    searchEmpty: "Type a colour name to get started",
    searchNoResults: "No colours found",
    searchPickHint: "Pick a colour to try on your nails",
    shadesTitle: "Try other shades",
    shadesHint: "Same photo — tap a colour",
    shadeTried: "Already tried",
    remaining: (n) => (n === 1 ? "1 preview left today" : `${n} previews left today`),
    addToCart: "Add to cart",
    adding: "Adding…",
    added: "Added · View cart",
    viewCart: "View cart",
    outOfStock: "Out of stock",
    certification: "Professional product · View details",
    viewProduct: "View product",
    completeTitle: "Complete the look",
    completeBody: "Base and top for even colour, shine and longer wear.",
    addCompanion: (name) => `Add ${name}`,
    companionAdded: "Added",
    bundleCta: "See the Base + Top + Colour pack",
    addedToast: "Added to cart",
    addFailed: "Could not add to cart. Please try again.",
    errors: {
      bad_image: "We couldn't read this photo. Try another one.",
      too_large: "The photo is too large. Try another one.",
      no_result: "We couldn't find nails in this photo. Try a closer photo in good light.",
      busy: "The service is busy. Please try again in a moment.",
      hourly_limit: "You've reached this hour's limit. Please try later.",
      daily_limit: "Today's preview limit has been reached. Come back tomorrow to try more shades.",
      personal_limit:
        "You've used your 5 previews for today. Come back tomorrow to try more shades.",
      shade_not_found: "This shade is no longer available.",
      generic: "Something went wrong. Please try again.",
    },
  },
};

export function nailTryOnCopy(language: string): NailTryOnCopy {
  return language === "en" ? copy.en : copy.pt;
}
