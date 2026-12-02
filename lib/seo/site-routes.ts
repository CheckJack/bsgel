import type { SiteRouteDefinition } from "@/lib/seo/types";

/** All public storefront routes eligible for SEO management. Primary language: Portuguese. */
export const SITE_ROUTE_DEFINITIONS: SiteRouteDefinition[] = [
  {
    path: "/",
    name: "Início",
    defaultTitle: "Bio Sculpture | Produtos Profissionais para Unhas",
    defaultDescription:
      "Loja online Bio Sculpture: verniz gel, gel de construção, top coat e cores de unhas para unhas de gel profissionais. Compre bases, spa e sistemas para salões.",
    defaultMedia: [
      {
        id: "hero",
        label: "Hero carousel",
        src: "/hero-builder-hush.png",
        alt: "Gel de construção com cor Bio Sculpture para unhas de gel",
      },
    ],
  },
  {
    path: "/products",
    name: "Produtos",
    defaultTitle: "Loja de Produtos para Unhas | Bio Sculpture",
    defaultDescription:
      "Explore produtos profissionais Bio Sculpture — géis, bases, cores, ferramentas e spa para salões e técnicas certificadas.",
  },
  {
    path: "/products/[id]",
    name: "Detalhe do produto",
    isDynamic: true,
    defaultTitle: "{productName} | Bio Sculpture",
    defaultDescription:
      "Veja detalhes, preço e requisitos de certificação deste produto Bio Sculpture. Compre online com envio para Portugal continental e ilhas.",
  },
  {
    path: "/cart",
    name: "Carrinho",
    defaultTitle: "O Seu Carrinho | Bio Sculpture",
    defaultDescription:
      "Reveja os artigos no seu carrinho Bio Sculpture antes de finalizar a compra. Ajuste quantidades e avance para o checkout seguro.",
  },
  {
    path: "/checkout",
    name: "Checkout",
    defaultTitle: "Finalizar Compra | Bio Sculpture",
    defaultDescription:
      "Conclua a sua encomenda Bio Sculpture de forma segura. Escolha envio, método de pagamento e confirme os dados da sua compra.",
  },
  {
    path: "/bio-gel",
    name: "Bio Gel",
    defaultTitle: "Bio Gel | Bio Sculpture",
    defaultDescription:
      "Explore os sistemas Bio Gel Bio Sculpture para unhas saudáveis, fortes e de aspeto natural. Géis profissionais para salão e técnicas certificadas.",
  },
  {
    path: "/colours",
    name: "Cores",
    defaultTitle: "Cores de Unhas | Bio Sculpture",
    defaultDescription:
      "Compre as coleções de cores Bio Sculpture para todos os estilos e estações. Géis profissionais de alta cobertura para salões e manicures certificadas.",
  },
  {
    path: "/colours/reds-browns",
    name: "Cores — Vermelhos e Castanhos",
    defaultTitle: "Cores Vermelhas e Castanhas | Bio Sculpture",
    defaultDescription:
      "Compre cores vermelhas e castanhas Bio Sculpture para looks clássicos e ousados. Géis profissionais de longa duração para salão e nail art.",
  },
  {
    path: "/colours/pinks-purples",
    name: "Cores — Rosas e Roxos",
    defaultTitle: "Cores Rosas e Roxas | Bio Sculpture",
    defaultDescription:
      "Explore géis rosa e roxo Bio Sculpture para salões e técnicas. Do blush suave ao violeta intenso, cores profissionais de alta pigmentação.",
  },
  {
    path: "/colours/whites-nudes",
    name: "Cores — Brancos e Nudes",
    defaultTitle: "Cores Brancas e Nudes | Bio Sculpture",
    defaultDescription:
      "Cores brancas e nudes Bio Sculpture para unhas elegantes e discretas. Tons limpos e naturais ideais para french, babyboomer e looks diários.",
  },
  {
    path: "/colours/oranges-yellows",
    name: "Cores — Laranjas e Amarelos",
    defaultTitle: "Cores Laranja e Amarelo | Bio Sculpture",
    defaultDescription:
      "Cores vibrantes laranja e amarelo Bio Sculpture para estilos solares e ousados. Géis profissionais que iluminam manicures de verão e nail art.",
  },
  {
    path: "/colours/blues-greens",
    name: "Cores — Azuis e Verdes",
    defaultTitle: "Cores Azuis e Verdes | Bio Sculpture",
    defaultDescription:
      "Géis azuis e verdes Bio Sculpture para nail art fresca e moderna. Tons profissionais do azul-céu ao verde profundo, com cobertura uniforme.",
  },
  {
    path: "/colours/fluorescents",
    name: "Cores — Fluorescentes",
    defaultTitle: "Cores Fluorescentes | Bio Sculpture",
    defaultDescription:
      "Cores néon e fluorescentes Bio Sculpture que se destacam em qualquer luz. Géis de alto impacto para nail art ousada e manicures de festa.",
  },
  {
    path: "/colours/brights",
    name: "Cores — Vivas",
    defaultTitle: "Cores Vivas | Bio Sculpture",
    defaultDescription:
      "Cores Bio Sculpture de alto impacto para manicures de afirmação. Gama vibrante de géis profissionais com pigmentação intensa e acabamento limpo.",
  },
  {
    path: "/evo",
    name: "Verniz Gel",
    defaultTitle: "Verniz Gel | Bio Sculpture",
    defaultDescription:
      "Verniz Gel Bio Sculpture — sistemas de cor vibrante e tratamento. Descubra bases, cores e top coats profissionais para unhas saudáveis e brilhantes.",
  },
  {
    path: "/evo/treatment-base-gels",
    name: "Verniz Gel — Bases de Tratamento",
    defaultTitle: "Bases de Tratamento Verniz Gel | Bio Sculpture",
    defaultDescription:
      "Bases e géis de tratamento Verniz Gel para unhas fortes e saudáveis sob a cor. Preparação profissional que protege e reforça a unha natural.",
  },
  {
    path: "/evo/top-coats",
    name: "Verniz Gel — Top Coats",
    defaultTitle: "Top Coats Verniz Gel | Bio Sculpture",
    defaultDescription:
      "Top coats Verniz Gel para manicures Bio Sculpture de alto brilho e durabilidade. Selagem profissional que protege a cor e prolonga o acabamento.",
  },
  {
    path: "/gemini",
    name: "Verniz Clássico",
    defaultTitle: "Verniz Clássico | Bio Sculpture",
    defaultDescription:
      "Tons de Verniz Clássico Bio Sculpture para manicures tradicionais e looks diários. Cores profissionais com acabamento elegante e fácil aplicação.",
  },
  {
    path: "/gemini/oranges-corals-yellows",
    name: "Verniz Clássico — Laranjas, Corais e Amarelos",
    defaultTitle: "Tons Laranja e Amarelo Verniz Clássico | Bio Sculpture",
    defaultDescription:
      "Cores quentes laranja, coral e amarelo do Verniz Clássico Bio Sculpture. Tons solares e vibrantes para manicures frescas e looks de verão.",
  },
  {
    path: "/gemini/nudes-neutrals-browns",
    name: "Verniz Clássico — Nudes, Neutros e Castanhos",
    defaultTitle: "Tons Nude e Neutros Verniz Clássico | Bio Sculpture",
    defaultDescription:
      "Cores nude, neutras e castanhas do Verniz Clássico para looks atemporais. Tons versáteis para o dia a dia, escritório e manicures discretas.",
  },
  {
    path: "/gemini/pinks",
    name: "Verniz Clássico — Rosas",
    defaultTitle: "Cores Rosa Verniz Clássico | Bio Sculpture",
    defaultDescription:
      "Cores rosa Verniz Clássico — do blush suave ao fúcsia ousado. Tons femininos e versáteis para manicures clássicas ou looks mais marcantes.",
  },
  {
    path: "/gemini/reds",
    name: "Verniz Clássico — Vermelhos",
    defaultTitle: "Cores Vermelhas Verniz Clássico | Bio Sculpture",
    defaultDescription:
      "Vermelhos clássicos e de impacto do Verniz Clássico para manicures profissionais. Do vermelho cereja ao bordo, tons icónicos de longa tradição.",
  },
  {
    path: "/spa",
    name: "Spa",
    defaultTitle: "Cuidados Spa | Bio Sculpture",
    defaultDescription:
      "Cuidados spa Bio Sculpture para mãos e pés, em salão ou em casa. Produtos profissionais de hidratação, esfoliação e bem-estar para rituais completos.",
  },
  {
    path: "/spa/hand-care",
    name: "Spa — Cuidados das Mãos",
    defaultTitle: "Cuidados das Mãos Spa | Bio Sculpture",
    defaultDescription:
      "Produtos profissionais Bio Sculpture para cuidados das mãos em spa e salão. Cremes, tratamentos e rituais que hidratam, suavizam e protegem a pele.",
  },
  {
    path: "/spa/foot-care",
    name: "Spa — Cuidados dos Pés",
    defaultTitle: "Cuidados dos Pés Spa | Bio Sculpture",
    defaultDescription:
      "Gama de cuidados dos pés Bio Sculpture para pedicures e rituais spa em casa. Conforto, hidratação e preparação profissional para pés saudáveis.",
  },
  {
    path: "/ethos",
    name: "Cuidados das Unhas",
    defaultTitle: "Cuidados das Unhas | Bio Sculpture",
    defaultDescription:
      "Diagnóstico e cuidados das unhas com Cuidados das Unhas by Bio Sculpture. Compreenda a saúde das suas unhas e encontre tratamentos adequados.",
  },
  {
    path: "/natural-nail-treatments",
    name: "Tratamentos da Unha Natural",
    defaultTitle: "Tratamentos da Unha Natural | Bio Sculpture",
    defaultDescription:
      "Tratamentos Bio Sculpture para a unha natural — enzyme scrub, bases de tratamento, óleos de cutículas e reparação com vitaminas.",
  },
  {
    path: "/salons",
    name: "Encontrar um Salão",
    defaultTitle: "Encontre um Salão Bio Sculpture",
    defaultDescription:
      "Encontre salões certificados Bio Sculpture perto de si. Manicure e pedicure profissionais com gel de tratamento e técnicas certificadas em Portugal.",
  },
  {
    path: "/salons/[id]",
    name: "Detalhe do salão",
    isDynamic: true,
    defaultTitle: "{salonName} | Salão Bio Sculpture",
    defaultDescription:
      "Perfil, localização e serviços deste parceiro Bio Sculpture. Consulte contactos e marque a sua manicure ou pedicure com técnicas certificadas.",
  },
  {
    path: "/builders",
    name: "Construtores (secção)",
    isDynamic: true,
    defaultTitle: "Colour Builder Gel | Bio Sculpture",
    defaultDescription:
      "Compre Colour Builder Gel e sistemas construtores Bio Sculpture. Alongamento, reforço e construção com géis profissionais para salão e técnicas.",
  },
  {
    path: "/bases",
    name: "Bases",
    defaultTitle: "Bases | Bio Sculpture",
    defaultDescription:
      "Compre géis base Bio Sculpture para unhas fortes e saudáveis. Bases profissionais de tratamento e preparação para salões e técnicas certificadas.",
  },
  {
    path: "/softs",
    name: "Softs",
    defaultTitle: "Softs | Bio Sculpture",
    defaultDescription:
      "Explore a gama Softs Bio Sculpture — géis profissionais de textura suave para construção e reforço com acabamento natural em salão.",
  },
  {
    path: "/extensao",
    name: "Extensão",
    defaultTitle: "Extensão de Unhas | Bio Sculpture",
    defaultDescription:
      "Produtos Bio Sculpture para extensão e alongamento de unhas. Sistemas profissionais de construção para salões e técnicas certificadas.",
  },
  {
    path: "/promocoes",
    name: "Promoções",
    defaultTitle: "Promoções | Bio Sculpture",
    defaultDescription:
      "Veja as promoções Bio Sculpture em géis, bases, cores e cuidados profissionais. Ofertas para salões, técnicas e clientes em Portugal.",
  },
  {
    path: "/solventes",
    name: "Solventes",
    defaultTitle: "Solventes | Bio Sculpture",
    defaultDescription:
      "Solventes e removedores profissionais Bio Sculpture para remoção segura de gel e preparação das unhas em salão e formação.",
  },
  {
    path: "/blog",
    name: "BIO News",
    defaultTitle: "BIO News | Bio Sculpture",
    defaultDescription:
      "Notícias da indústria das unhas, novidades de produtos e insights Bio Sculpture. Artigos para técnicas, salões e amantes de nail care profissional.",
  },
  {
    path: "/blog/[slug]",
    name: "Artigo BIO News",
    isDynamic: true,
    defaultTitle: "{postTitle} | BIO News",
    defaultDescription:
      "Leia este artigo na BIO News by Bio Sculpture. Tendências, técnicas e novidades da indústria das unhas para profissionais e entusiastas.",
  },
  {
    path: "/contact",
    name: "Contacto",
    defaultTitle: "Contacto | Bio Sculpture",
    defaultDescription:
      "Contacte a Bio Sculpture para questões sobre produtos, encomendas e formação. Estamos disponíveis para apoiar salões, técnicas e clientes em Portugal.",
  },
  {
    path: "/about",
    name: "Sobre",
    defaultTitle: "Sobre a Bio Sculpture",
    defaultDescription:
      "Conheça a missão, a herança e o cuidado profissional de unhas da Bio Sculpture. Gel de tratamento, formação certificada e inovação ao serviço dos salões.",
  },
  {
    path: "/pinceis",
    name: "Pincéis",
    defaultTitle: "Pincéis | Bio Sculpture",
    defaultDescription:
      "Pincéis profissionais Bio Sculpture para aplicação de gel e nail art. Ferramentas de precisão para construção, cor e detalhes em salão.",
  },
  {
    path: "/utensilios",
    name: "Utensílios",
    defaultTitle: "Utensílios | Bio Sculpture",
    defaultDescription:
      "Utensílios profissionais Bio Sculpture para salão e manicure. Ferramentas essenciais de preparação, aplicação e acabamento com qualidade de studio.",
  },
  {
    path: "/lima-buffs",
    name: "Limas e Buffs",
    defaultTitle: "Limas e Buffs | Bio Sculpture",
    defaultDescription:
      "Limas e buffs profissionais Bio Sculpture para preparação e acabamento das unhas. Controlo de forma, superfície e brilho em cada passo do serviço.",
  },
  {
    path: "/nail-art",
    name: "Nail Art",
    defaultTitle: "Nail Art | Bio Sculpture",
    defaultDescription:
      "Produtos e ferramentas Bio Sculpture para nail art profissional. Cores, detalhes e acessórios para criações criativas em salão e formação.",
  },
  {
    path: "/eletronicos",
    name: "Eletrónicos",
    defaultTitle: "Eletrónicos | Bio Sculpture",
    defaultDescription:
      "Lâmpadas LED/UV e eletrónicos profissionais Bio Sculpture. Equipamento fiável para catalisar gel, otimizar tempos de serviço e resultados consistentes.",
  },
  {
    path: "/tips",
    name: "Tips",
    defaultTitle: "Tips | Bio Sculpture",
    defaultDescription:
      "Tips e extensões profissionais Bio Sculpture para alongamento de unhas. Formas e tamanhos para construção precisa, resistência e acabamento natural.",
  },
  {
    path: "/training",
    name: "Formação",
    defaultTitle: "Formação de Unhas de Gel | Cursos Profissionais",
    defaultDescription:
      "Descubra a formação de unhas BIO Sculpture. Cursos de unhas de gel para iniciantes e profissionais, workshops especializados, certificação e apoio técnico.",
  },
  {
    path: "/training/[id]",
    name: "Programa de formação",
    isDynamic: true,
    defaultTitle: "Programa de formação | Formação Bio Sculpture",
    defaultDescription:
      "Detalhes, datas e inscrição neste curso Bio Sculpture. Consulte o programa, requisitos e como garantir o seu lugar na formação profissional.",
  },
  {
    path: "/privacy",
    name: "Política de Privacidade",
    defaultTitle: "Política de Privacidade | Bio Sculpture",
    defaultDescription:
      "Como a Bio Sculpture recolhe, utiliza e protege os seus dados pessoais. Consulte os seus direitos e a nossa política de privacidade no website.",
  },
  {
    path: "/terms-and-returns",
    name: "Termos e Devoluções",
    defaultTitle: "Termos e Devoluções | Bio Sculpture",
    defaultDescription:
      "Condições de venda, política de devoluções e informação ao cliente Bio Sculpture. Saiba como encomendar, devolver e exercer os seus direitos.",
  },
  {
    path: "/cookies",
    name: "Política de Cookies",
    defaultTitle: "Política de Cookies | Bio Sculpture",
    defaultDescription:
      "Informação sobre os cookies utilizados no website Bio Sculpture. Saiba que tipos usamos, para que servem e como gerir as suas preferências.",
  },
  {
    path: "/complaints-book",
    name: "Livro de Reclamações",
    defaultTitle: "Livro de Reclamações | Bio Sculpture",
    defaultDescription:
      "Submeta uma reclamação ou feedback à Bio Sculpture através do livro de reclamações online. O seu contributo ajuda-nos a melhorar o serviço.",
  },
  {
    path: "/consumer-dispute-resolution",
    name: "Resolução de Litígios de Consumo",
    defaultTitle: "Resolução de Litígios de Consumo | Bio Sculpture",
    defaultDescription:
      "Informação sobre resolução de litígios de consumo para clientes Bio Sculpture. Consulte entidades e meios alternativos de resolução de conflitos.",
  },
  {
    path: "/find-your-salon",
    name: "Encontre o Seu Salão",
    defaultTitle: "Encontre o Seu Salão | Bio Sculpture",
    defaultDescription:
      "Descubra um salão Bio Sculpture para a sua próxima marcação. Parceiros certificados com manicure, pedicure e cuidados profissionais de unhas.",
  },
  {
    path: "/nail-diagnostics",
    name: "Diagnóstico de Unhas",
    defaultTitle: "Diagnóstico de Unhas | Bio Sculpture",
    defaultDescription:
      "Analise as suas unhas com as ferramentas de diagnóstico Bio Sculpture. Identifique necessidades e descubra cuidados e tratamentos adequados.",
  },
  {
    path: "/ethos/nail-diagnosis",
    name: "Cuidados das Unhas — Diagnóstico",
    defaultTitle: "Diagnóstico de Unhas | Bio Sculpture Cuidados das Unhas",
    defaultDescription:
      "Utilize o diagnóstico Cuidados das Unhas Bio Sculpture para compreender a saúde das suas unhas e receber orientações de tratamento personalizadas.",
  },
  {
    path: "/diagnosis",
    name: "Diagnóstico",
    defaultTitle: "Diagnóstico de Unhas | Bio Sculpture",
    defaultDescription:
      "Inicie o questionário de diagnóstico de saúde das unhas Bio Sculpture. Respostas rápidas para perceber o estado das suas unhas e próximos passos.",
  },
  {
    path: "/diagnosis/results",
    name: "Resultados do Diagnóstico",
    defaultTitle: "Resultados do Diagnóstico | Bio Sculpture",
    defaultDescription:
      "Veja os resultados personalizados e recomendações do seu diagnóstico Bio Sculpture. Sugestões de cuidados e produtos alinhados às suas unhas.",
  },
  {
    path: "/orders/[id]",
    name: "Detalhe da encomenda",
    isDynamic: true,
    defaultTitle: "Encomenda | Bio Sculpture",
    defaultDescription:
      "Consulte o estado e os detalhes da sua encomenda Bio Sculpture. Acompanhe pagamento, envio e informação útil sobre a sua compra online.",
  },
  {
    path: "/checkout/payment-return",
    name: "Retorno de Pagamento",
    defaultTitle: "Confirmação de Pagamento | Bio Sculpture",
    defaultDescription:
      "Página de confirmação de pagamento da sua compra Bio Sculpture. Verifique o resultado da transação e os próximos passos da sua encomenda.",
  },
];

export function findRouteDefinition(path: string) {
  return SITE_ROUTE_DEFINITIONS.find((r) => r.path === path);
}
