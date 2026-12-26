// Detach before abort: Web Speech can emit results/end events after cancellation.
export function cancelWorkoutRecognition(recognitionRef, timerRef, clearTimer) {
  if (timerRef.current != null) clearTimer(timerRef.current);
  timerRef.current = null;
  const recognition = recognitionRef.current;
  recognitionRef.current = null;
  if (!recognition) return;
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
  try { if (typeof recognition.abort === "function") recognition.abort(); else recognition.stop?.(); } catch {}
}
export function isCurrentWorkoutRecognition(recognitionRef, recognition) {
  return Boolean(recognition && recognitionRef.current === recognition);
}
