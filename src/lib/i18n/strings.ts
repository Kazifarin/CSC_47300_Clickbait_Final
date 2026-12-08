import type { LanguageId } from "./languages";

/**
 * Screen text in every tutor language (P5.2). DRAFT translations: Spanish
 * and French need a native speaker's review before the event. Math notation
 * is never translated. Screens look strings up with t(language, key).
 */
const EN = {
  "pad.check": "Check this step",
  "pad.confirmReading": "Is this what you wrote?",
  "pad.fixReading": "Fix",
  "pad.cantCheck": "I can't check this form yet.",
  "pad.verified": "Checked",
  "pad.needsRevision": "Take another look",
  "tutor.startVoice": "Start voice",
  "tutor.stopVoice": "Stop voice",
  "tutor.typeInstead": "Type instead",
  "tutor.language": "Language",
  "practice.next": "Next problem",
  "practice.complete": "Practice complete",
  "practice.skipToTest": "Skip to the Test",
  "test.title": "Test",
  "test.noHelp": "The tutor and hints are off during the Test.",
  "test.review": "Check how each line was read before you submit.",
  "test.submit": "Submit",
  "test.whichMethod": "Which method fits this integral?",
  "method.parts": "Integration by parts",
  "method.substitution": "u-substitution",
  "result.score": "Score",
  "result.bySkill": "By skill",
  "result.replay": "Replay that step",
  "result.tryOne": "Try one problem",
  "result.retake": "Retake",
  "code.runTests": "Run tests",
  "code.yourHeap": "Your heap",
  "code.correctHeap": "The correct heap",
} as const;

export type StringKey = keyof typeof EN;

const ES: Record<StringKey, string> = {
  "pad.check": "Revisar este paso",
  "pad.confirmReading": "¿Es esto lo que escribiste?",
  "pad.fixReading": "Corregir",
  "pad.cantCheck": "Todavía no puedo revisar esta forma.",
  "pad.verified": "Revisado",
  "pad.needsRevision": "Vuelve a mirarlo",
  "tutor.startVoice": "Activar voz",
  "tutor.stopVoice": "Detener voz",
  "tutor.typeInstead": "Escribir en su lugar",
  "tutor.language": "Idioma",
  "practice.next": "Siguiente problema",
  "practice.complete": "Práctica completada",
  "practice.skipToTest": "Ir a la prueba",
  "test.title": "Prueba",
  "test.noHelp": "El tutor y las pistas están desactivados durante la prueba.",
  "test.review": "Revisa cómo se leyó cada línea antes de entregar.",
  "test.submit": "Entregar",
  "test.whichMethod": "¿Qué método sirve para esta integral?",
  "method.parts": "Integración por partes",
  "method.substitution": "Sustitución u",
  "result.score": "Puntuación",
  "result.bySkill": "Por habilidad",
  "result.replay": "Repetir ese paso",
  "result.tryOne": "Probar un problema",
  "result.retake": "Repetir la prueba",
  "code.runTests": "Ejecutar pruebas",
  "code.yourHeap": "Tu montículo",
  "code.correctHeap": "El montículo correcto",
};

const FR: Record<StringKey, string> = {
  "pad.check": "Vérifier cette étape",
  "pad.confirmReading": "Est-ce bien ce que tu as écrit ?",
  "pad.fixReading": "Corriger",
  "pad.cantCheck": "Je ne peux pas encore vérifier cette forme.",
  "pad.verified": "Vérifié",
  "pad.needsRevision": "Regarde encore",
  "tutor.startVoice": "Activer la voix",
  "tutor.stopVoice": "Arrêter la voix",
  "tutor.typeInstead": "Écrire à la place",
  "tutor.language": "Langue",
  "practice.next": "Problème suivant",
  "practice.complete": "Entraînement terminé",
  "practice.skipToTest": "Passer au test",
  "test.title": "Test",
  "test.noHelp": "Le tuteur et les indices sont désactivés pendant le test.",
  "test.review": "Vérifie comment chaque ligne a été lue avant d'envoyer.",
  "test.submit": "Envoyer",
  "test.whichMethod": "Quelle méthode convient à cette intégrale ?",
  "method.parts": "Intégration par parties",
  "method.substitution": "Changement de variable",
  "result.score": "Score",
  "result.bySkill": "Par compétence",
  "result.replay": "Revoir cette étape",
  "result.tryOne": "Essayer un problème",
  "result.retake": "Refaire le test",
  "code.runTests": "Lancer les tests",
  "code.yourHeap": "Ton tas",
  "code.correctHeap": "Le tas correct",
};

export const STRINGS: Record<LanguageId, Record<StringKey, string>> = { en: EN, es: ES, fr: FR };

export function t(language: LanguageId, key: StringKey): string {
  return STRINGS[language]?.[key] ?? EN[key];
}
