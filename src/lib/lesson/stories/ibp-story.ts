import type { Localized, Story } from "@/lib/lesson/story";

/**
 * "The Great Integral Swap": the integration-by-parts story video.
 * Blu (u, blue) gets simpler when differentiated; Ora (dv, orange) is easy to
 * integrate. The worked example is the lesson's own, ∫ x e^{2x} dx, which the
 * checker verifies before the video is shown. Chapter ids are the lesson's
 * beat ids, so "Replay that step" still lands on the right chapter.
 * Spanish and French are drafts: have a native speaker review them.
 */
export const U = "#2563eb";
export const DV = "#ea580c";

export type IbpVisual =
  | { kind: "title"; end?: boolean }
  | { kind: "locked" }
  | { kind: "math"; latex: string; label?: Localized; glow?: boolean; check?: boolean }
  | { kind: "meet"; focus: "both" | "blu" | "ora" }
  | { kind: "machine"; who: "blu" | "ora" }
  | { kind: "family" }
  | { kind: "recap" };

const L = (en: string, es: string, fr: string): Localized => ({ en, es, fr });

const EXAMPLE = "\\int x\\,e^{2x}\\,dx";
const COLORED = `\\int \\color{${U}}{x}\\;\\color{${DV}}{e^{2x}\\,dx}`;
const SPELL = "\\int u\\,dv = uv \\htmlClass{minus}{-} \\int v\\,du";
const FILLED = `\\int x e^{2x}\\,dx = \\color{${U}}{x}\\cdot\\color{${DV}}{\\tfrac12 e^{2x}} \\htmlClass{minus}{-} \\int \\color{${DV}}{\\tfrac12 e^{2x}}\\,\\color{${U}}{dx}`;
const ANSWER = "\\int x e^{2x}\\,dx = \\tfrac12 x e^{2x} - \\tfrac14 e^{2x} + C";

export const IBP_STORY: Story<IbpVisual> = {
  id: "integration-by-parts",
  title: L("The Great Integral Swap", "El gran intercambio de integrales", "Le grand échange d'intégrales"),
  tagline: L(
    "How two heroes unlock an integral that no simple rule can open.",
    "Cómo dos héroes abren una integral que ninguna regla sencilla puede abrir.",
    "Comment deux héros ouvrent une intégrale qu'aucune règle simple ne peut ouvrir.",
  ),
  chapters: [
    {
      id: "intro",
      title: L("A locked integral", "Una integral cerrada", "Une intégrale verrouillée"),
      skillIds: ["choose-method"],
      shots: [
        {
          visual: { kind: "title" },
          say: L(
            "Once upon a time, there was an integral nobody could open: the integral of x times e to the 2x.",
            "Había una vez una integral que nadie podía abrir: la integral de x por e a la 2x.",
            "Il était une fois une intégrale que personne n'arrivait à ouvrir : l'intégrale de x fois e puissance 2x.",
          ),
        },
        {
          visual: { kind: "locked" },
          say: L(
            "Our usual keys don't fit. It's a product of two very different things: a plain x and an exponential.",
            "Nuestras llaves de siempre no sirven. Es un producto de dos cosas muy distintas: una x sencilla y una exponencial.",
            "Nos clés habituelles ne marchent pas. C'est le produit de deux choses très différentes : un simple x et une exponentielle.",
          ),
        },
        {
          visual: { kind: "math", latex: EXAMPLE, label: L("The mystery", "El misterio", "Le mystère") },
          say: L(
            "Today you'll learn a spell that swaps a hard integral for an easier one. It's called integration by parts.",
            "Hoy aprenderás un hechizo que cambia una integral difícil por una más fácil. Se llama integración por partes.",
            "Aujourd'hui, tu vas apprendre un sort qui échange une intégrale difficile contre une plus facile. On l'appelle l'intégration par parties.",
          ),
        },
      ],
    },
    {
      id: "origin",
      title: L("Where the spell comes from", "De dónde viene el hechizo", "D'où vient le sort"),
      skillIds: ["apply-sign"],
      shots: [
        {
          visual: { kind: "math", latex: "(uv)' = u'v + uv'", label: L("The product rule", "La regla del producto", "La règle du produit") },
          say: L(
            "Every spell has an origin. Ours is the product rule: the derivative of u times v is u prime v plus u v prime.",
            "Todo hechizo tiene un origen. El nuestro es la regla del producto: la derivada de u por v es u prima v más u v prima.",
            "Chaque sort a une origine. Le nôtre, c'est la règle du produit : la dérivée de u fois v vaut u prime v plus u v prime.",
          ),
        },
        {
          visual: { kind: "math", latex: "uv = \\int v\\,du + \\int u\\,dv", label: L("Run it backwards", "Al revés", "À l'envers") },
          say: L(
            "Now run it backwards. Integrate both sides, and each piece becomes an integral.",
            "Ahora la usamos al revés. Integramos los dos lados y cada parte se convierte en una integral.",
            "Maintenant, on la fait marcher à l'envers. On intègre les deux côtés, et chaque morceau devient une intégrale.",
          ),
        },
        {
          visual: { kind: "math", latex: SPELL, glow: true, label: L("The swap spell", "El hechizo del intercambio", "Le sort de l'échange") },
          say: L(
            "Move one integral across, and there's the spell: the integral of u dv equals u v, minus the integral of v du.",
            "Pasamos una integral al otro lado y aparece el hechizo: la integral de u dv es igual a u v, menos la integral de v du.",
            "On fait passer une intégrale de l'autre côté, et voilà le sort : l'intégrale de u dv égale u v, moins l'intégrale de v du.",
          ),
        },
      ],
    },
    {
      id: "choose",
      title: L("Pick your two heroes", "Elige a tus dos héroes", "Choisis tes deux héros"),
      skillIds: ["choose-u-dv"],
      shots: [
        {
          visual: { kind: "meet", focus: "both" },
          say: L(
            "Every swap needs two heroes. Meet Blu, who will be u, and Ora, who will be dv.",
            "Todo intercambio necesita dos héroes. Te presento a Blu, que será u, y a Ora, que será dv.",
            "Chaque échange a besoin de deux héros. Voici Blu, qui sera u, et Ora, qui sera dv.",
          ),
        },
        {
          visual: { kind: "meet", focus: "blu" },
          say: L(
            "Blu's power: when you differentiate Blu, Blu gets simpler. So Blu should be the part that shrinks, like x.",
            "El poder de Blu: cuando derivas a Blu, se vuelve más simple. Así que Blu debe ser la parte que se encoge, como x.",
            "Le pouvoir de Blu : quand on dérive Blu, il devient plus simple. Blu doit donc être la partie qui rétrécit, comme x.",
          ),
        },
        {
          visual: { kind: "meet", focus: "ora" },
          say: L(
            "Ora's power: Ora must be easy to integrate. e to the 2x dx is perfect.",
            "El poder de Ora: debe ser fácil de integrar. e a la 2x dx es perfecta.",
            "Le pouvoir d'Ora : elle doit être facile à intégrer. e puissance 2x dx est parfaite.",
          ),
        },
        {
          visual: { kind: "math", latex: COLORED, label: L("u in blue, dv in orange", "u en azul, dv en naranja", "u en bleu, dv en orange") },
          say: L(
            "So u is x, in blue, and dv is e to the 2x dx, in orange. Together they make the whole integral.",
            "Entonces u es x, en azul, y dv es e a la 2x dx, en naranja. Juntos forman toda la integral.",
            "Donc u, c'est x, en bleu, et dv, c'est e puissance 2x dx, en orange. Ensemble, ils forment toute l'intégrale.",
          ),
        },
      ],
    },
    {
      id: "transform",
      title: L("The two machines", "Las dos máquinas", "Les deux machines"),
      skillIds: ["find-du-v"],
      shots: [
        {
          visual: { kind: "machine", who: "blu" },
          say: L(
            "Blu goes into the derivative machine. x comes out as 1, so du is just dx. Blu got simpler!",
            "Blu entra en la máquina de derivar. x sale como 1, así que du es solo dx. ¡Blu se volvió más simple!",
            "Blu entre dans la machine à dériver. x ressort en 1, donc du, c'est juste dx. Blu est devenu plus simple !",
          ),
        },
        {
          visual: { kind: "machine", who: "ora" },
          say: L(
            "Ora goes into the integral machine. e to the 2x comes out as one half e to the 2x. That's v.",
            "Ora entra en la máquina de integrar. e a la 2x sale como un medio de e a la 2x. Eso es v.",
            "Ora entre dans la machine à intégrer. e puissance 2x ressort en un demi e puissance 2x. C'est v.",
          ),
        },
        {
          visual: { kind: "math", latex: "\\frac{d}{dx}\\left(\\tfrac12 e^{2x}\\right) = e^{2x}", check: true, label: L("Quick check", "Comprobación rápida", "Vérification rapide") },
          say: L(
            "Always check Ora's trip: the derivative of one half e to the 2x is e to the 2x. Perfect.",
            "Comprueba siempre el viaje de Ora: la derivada de un medio de e a la 2x es e a la 2x. Perfecto.",
            "Vérifie toujours le voyage d'Ora : la dérivée d'un demi e puissance 2x, c'est e puissance 2x. Parfait.",
          ),
        },
      ],
    },
    {
      id: "assemble",
      title: L("Cast the spell", "Lanza el hechizo", "Lance le sort"),
      skillIds: ["apply-sign"],
      shots: [
        {
          visual: { kind: "math", latex: SPELL, glow: true, label: L("The spell", "El hechizo", "Le sort") },
          say: L(
            "Time to cast the spell. Write u times v, then the minus sign, then the new integral.",
            "Es hora de lanzar el hechizo. Escribe u por v, luego el signo menos, luego la nueva integral.",
            "C'est le moment de lancer le sort. Écris u fois v, puis le signe moins, puis la nouvelle intégrale.",
          ),
        },
        {
          visual: { kind: "math", latex: FILLED, label: L("Filled in", "Completado", "Rempli") },
          say: L(
            "u times v is x times one half e to the 2x. Then minus the integral of v du: one half e to the 2x, dx.",
            "u por v es x por un medio de e a la 2x. Luego, menos la integral de v du: un medio de e a la 2x, dx.",
            "u fois v, c'est x fois un demi e puissance 2x. Puis moins l'intégrale de v du : un demi e puissance 2x, dx.",
          ),
        },
        {
          visual: { kind: "math", latex: FILLED, glow: true, label: L("Guard the minus", "Cuida el menos", "Garde le moins") },
          say: L(
            "See the minus sign glowing? It's the guard of the spell. Lose it, and the whole answer breaks.",
            "¿Ves cómo brilla el signo menos? Es el guardián del hechizo. Si lo pierdes, toda la respuesta se rompe.",
            "Tu vois le signe moins qui brille ? C'est le gardien du sort. Si tu l'oublies, toute la réponse s'écroule.",
          ),
        },
      ],
    },
    {
      id: "finish",
      title: L("The easier integral, and + C", "La integral fácil, y + C", "L'intégrale facile, et + C"),
      skillIds: ["finish-integral", "constant-or-bounds"],
      shots: [
        {
          visual: { kind: "math", latex: "\\int \\tfrac12 e^{2x}\\,dx = \\tfrac14 e^{2x}", label: L("The easy one", "La fácil", "La facile") },
          say: L(
            "The swap worked: the new integral is easy. One half e to the 2x integrates to one quarter e to the 2x.",
            "El intercambio funcionó: la nueva integral es fácil. Un medio de e a la 2x se integra en un cuarto de e a la 2x.",
            "L'échange a marché : la nouvelle intégrale est facile. Un demi e puissance 2x s'intègre en un quart de e puissance 2x.",
          ),
        },
        {
          visual: { kind: "math", latex: ANSWER, glow: true, label: L("The answer", "La respuesta", "La réponse") },
          say: L(
            "Put it together: one half x e to the 2x, minus one quarter e to the 2x, plus C.",
            "Juntamos todo: un medio de x e a la 2x, menos un cuarto de e a la 2x, más C.",
            "On rassemble tout : un demi x e puissance 2x, moins un quart de e puissance 2x, plus C.",
          ),
        },
        {
          visual: { kind: "family" },
          say: L(
            "Why plus C? There isn't one answer but a whole family of curves, shifted up and down, all with the same slope.",
            "¿Por qué más C? No hay una sola respuesta, sino toda una familia de curvas, movidas hacia arriba y hacia abajo, todas con la misma pendiente.",
            "Pourquoi plus C ? Il n'y a pas une seule réponse, mais toute une famille de courbes, décalées vers le haut et vers le bas, avec la même pente.",
          ),
        },
      ],
    },
    {
      id: "verify",
      title: L("Rewind to check", "Rebobina para comprobar", "Rembobine pour vérifier"),
      skillIds: ["finish-integral"],
      shots: [
        {
          visual: {
            kind: "math",
            latex: "\\frac{d}{dx}\\left(\\tfrac12 x e^{2x} - \\tfrac14 e^{2x}\\right) = \\tfrac12 e^{2x} + x e^{2x} - \\tfrac12 e^{2x}",
            label: L("Rewind", "Rebobinar", "Rembobiner"),
          },
          say: L(
            "A good wizard always checks. Rewind the spell: differentiate the answer, with the product rule again.",
            "Un buen mago siempre comprueba. Rebobina el hechizo: deriva la respuesta, otra vez con la regla del producto.",
            "Un bon magicien vérifie toujours. Rembobine le sort : dérive la réponse, encore avec la règle du produit.",
          ),
        },
        {
          visual: { kind: "math", latex: "= x e^{2x}", check: true, label: L("Unlocked", "Abierta", "Déverrouillée") },
          say: L(
            "The halves cancel, and out comes x e to the 2x, the integral we started with. The lock is open!",
            "Las mitades se cancelan y sale x e a la 2x, la integral del principio. ¡La cerradura está abierta!",
            "Les moitiés s'annulent, et on retrouve x e puissance 2x, l'intégrale du début. Le cadenas est ouvert !",
          ),
        },
      ],
    },
    {
      id: "recap",
      title: L("Your spell book", "Tu libro de hechizos", "Ton grimoire"),
      skillIds: [],
      shots: [
        {
          visual: { kind: "recap" },
          say: L(
            "Your spell book: pick a u that gets simpler and a dv you can integrate. Find du and v. Write u v minus the integral of v du. Finish, add C, and check.",
            "Tu libro de hechizos: elige una u que se simplifique y un dv que puedas integrar. Halla du y v. Escribe u v menos la integral de v du. Termina, suma C y comprueba.",
            "Ton grimoire : choisis un u qui se simplifie et un dv que tu sais intégrer. Trouve du et v. Écris u v moins l'intégrale de v du. Termine, ajoute C, et vérifie.",
          ),
        },
        {
          visual: { kind: "title", end: true },
          say: L(
            "Now it's your turn. Head to Practice, and your tutor will be right there with you.",
            "Ahora te toca a ti. Ve a Práctica, y tu tutor estará contigo.",
            "À toi de jouer maintenant. Va dans Pratique, ton tuteur sera là avec toi.",
          ),
        },
      ],
    },
  ],
  summary: {
    heading: L("Lesson summary: integration by parts", "Resumen de la lección: integración por partes", "Résumé de la leçon : intégration par parties"),
    intro: L(
      "Integration by parts turns the integral of a product into a simpler integral. It comes from the product rule, run backwards, and it works best when one factor gets simpler when you differentiate it and the other is easy to integrate.",
      "La integración por partes convierte la integral de un producto en una integral más sencilla. Viene de la regla del producto usada al revés, y funciona mejor cuando un factor se simplifica al derivarlo y el otro es fácil de integrar.",
      "L'intégration par parties transforme l'intégrale d'un produit en une intégrale plus simple. Elle vient de la règle du produit utilisée à l'envers, et marche le mieux quand un facteur se simplifie en le dérivant et que l'autre est facile à intégrer.",
    ),
    steps: [
      {
        title: L("Choose u and dv", "Elige u y dv", "Choisis u et dv"),
        body: L(
          "u is the part that gets simpler when differentiated (here x). dv is the rest, and must be easy to integrate (here e²ˣ dx).",
          "u es la parte que se simplifica al derivarla (aquí x). dv es el resto y debe ser fácil de integrar (aquí e²ˣ dx).",
          "u est la partie qui se simplifie quand on la dérive (ici x). dv est le reste, et doit être facile à intégrer (ici e²ˣ dx).",
        ),
      },
      {
        title: L("Find du and v", "Halla du y v", "Trouve du et v"),
        body: L(
          "Differentiate u and integrate dv: du = dx and v = ½e²ˣ. Check v by differentiating it.",
          "Deriva u e integra dv: du = dx y v = ½e²ˣ. Comprueba v derivándola.",
          "Dérive u et intègre dv : du = dx et v = ½e²ˣ. Vérifie v en la dérivant.",
        ),
      },
      {
        title: L("Assemble, and keep the minus", "Arma la fórmula y conserva el menos", "Assemble, et garde le moins"),
        body: L(
          "Write uv − ∫v du = ½xe²ˣ − ∫½e²ˣ dx. The minus sign is the step most often lost.",
          "Escribe uv − ∫v du = ½xe²ˣ − ∫½e²ˣ dx. El signo menos es el paso que más se pierde.",
          "Écris uv − ∫v du = ½xe²ˣ − ∫½e²ˣ dx. Le signe moins est l'étape qu'on oublie le plus.",
        ),
      },
      {
        title: L("Finish, add C, and check", "Termina, suma C y comprueba", "Termine, ajoute C, et vérifie"),
        body: L(
          "The new integral is easy: ½xe²ˣ − ¼e²ˣ + C. Differentiate your answer: you should get the integrand back.",
          "La nueva integral es fácil: ½xe²ˣ − ¼e²ˣ + C. Deriva tu respuesta: debes recuperar el integrando.",
          "La nouvelle intégrale est facile : ½xe²ˣ − ¼e²ˣ + C. Dérive ta réponse : tu dois retrouver l'intégrande.",
        ),
      },
    ],
    keyLatex: "\\int u\\,dv = uv - \\int v\\,du",
    keyLabel: L("The formula", "La fórmula", "La formule"),
    mistake: L(
      "Most common mistake: writing uv + ∫v du. The sign in the middle is always a minus.",
      "Error más común: escribir uv + ∫v du. El signo del medio siempre es un menos.",
      "Erreur la plus fréquente : écrire uv + ∫v du. Le signe du milieu est toujours un moins.",
    ),
    tryIt: L(
      "Try it yourself: ∫ x cos x dx. Which part is u? (Answer: x sin x + cos x + C.)",
      "Pruébalo tú: ∫ x cos x dx. ¿Qué parte es u? (Respuesta: x sen x + cos x + C.)",
      "À toi : ∫ x cos x dx. Quelle partie est u ? (Réponse : x sin x + cos x + C.)",
    ),
  },
};
