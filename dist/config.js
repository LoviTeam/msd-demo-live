// Copia MSD. Este archivo no sustituye al config.js de la demo de MSD.
window.LOVI_CONFIG = {
  demo: 'msd',
  loviTalks: true,
  catalog: '/data/msd-products.json',
  pushToTalk: false,

  anam: {
    name: 'LOVI',
    demo: 'msd',
    // Persona propia LOVI MSD Hunde (Astrid + Vreni). El servidor puede
    // sustituir estos ids con ANAM_PERSONA_ID / ANAM_AVATAR_ID.
    personaId: 'b8fb75d9-ca6c-40f7-a1ea-21f7d7051899',
    avatarId: 'bdaaedfa-00f2-417a-8239-8bb89adec682',
    voiceId: '52d3886a-8d96-48a2-b827-8d5a74640818',
    // Nuria, español de España (Cartesia). No es la voz de la otra demo.
    voiceIdEs: '8f90e9ac-4fc0-11f1-84b0-52bacf74fa75',
    avatarModel: 'cara-4',
    languageCode: 'de',
    fillerPhrases: ['Alles klar.', 'Moment.', 'Ja.', 'Mhm.', 'Gut.'],
    voiceDetection: {
      sttProvider: 'deepgram',
      sttLanguages: ['de', 'es'],
      // Tanda 1 (30 nov, valores de Schär; el servidor los fija igual):
      // 0.85 cortaba el final de las palabras → 0.8. 0.28 tardaba en
      // responder → 0.35. 1.6 s cortaba saludos y nombres → 2.2 s.
      speechEnhancementLevel: 0.8,
      endOfSpeechSensitivity: 0.35,
      silenceBeforeAutoEndTurnSeconds: 2.2,
    },
  },

  listenBufferMs: 900,
  listenBufferMsFirstTurn: 300,

  lovi: {
    api: 'https://cloud.lovi.ai/functions/v1',
    accessKey: 'PEGAR_AQUI_ACCESS_KEY_PUBLICA_DEL_WIDGET_MSD',
    idWidget: '775d02b1-1e82-45aa-930c-68ce8eac1fda',
    lang: 'de',
  },
};
