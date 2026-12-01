// Founder-pilot specialist identity. Display metadata only: configuring a voice ID
// does not connect ElevenLabs, synthesize audio, or authorize provider actions.
export const PIPER_PROFILE = Object.freeze({
  id: "piper",
  name: "Piper",
  title: "Freelance Operations Specialist",
  reportsTo: "sydney",
  imageUrl: "/piper.png",
  voiceProvider: "elevenlabs",
  voiceId: "U9VgC8Xinl7nnNsyDd3J",
  voiceStatus: "NOT_VERIFIED",
  integrationStatus: "UPWORK_NOT_CONNECTED",
  paidFeature: "freelance_operations",
  customerVisibleByDefault: false,
});
