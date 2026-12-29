// Browser-side Tiny Urdu TTS. Model weights are fetched from the upstream Apache-2.0 project.
const ORT_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/";
const MODEL_URL = "https://cdn.jsdelivr.net/gh/Zafar205/tiny-urdu@main/web/public/model.onnx";
let modelPromise;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (window.ort) return resolve();
    const existing = document.querySelector('script[data-helusic-ort="true"]');
    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load ONNX Runtime.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.helusicOrt = "true";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load ONNX Runtime from the CDN."));
    document.head.appendChild(script);
  });
}

async function getModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      await loadScript(ORT_BASE + "ort.wasm.min.js");
      const ort = window.ort;
      ort.env.wasm.wasmPaths = ORT_BASE;
      ort.env.wasm.numThreads = 1;
      const response = await fetch("/model.json");
      if (!response.ok) throw new Error("Tiny Urdu voice configuration could not be downloaded.");
      const config = await response.json();
      const { Frontend } = await import("./urdu.ts");
      const session = await ort.InferenceSession.create(MODEL_URL, {
        executionProviders: ["wasm"],
        enableCpuMemArena: false,
        enableMemPattern: false,
        graphOptimizationLevel: "basic"
      });
      return { ort, config, session, frontend: new Frontend(config.symbols), voice: Math.max(0, config.voices.indexOf("M2")) };
    })().catch(error => {
      modelPromise = null;
      throw error;
    });
  }
  return modelPromise;
}

function toWav(samples, sampleRate) {
  const buffer = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const write = (offset, value) => [...value].forEach((char, index) => buffer.setUint8(offset + index, char.charCodeAt(0)));
  write(0, "RIFF"); buffer.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVEfmt "); buffer.setUint32(16, 16, true);
  buffer.setUint16(20, 1, true); buffer.setUint16(22, 1, true);
  buffer.setUint32(24, sampleRate, true); buffer.setUint32(28, sampleRate * 2, true);
  buffer.setUint16(32, 2, true); buffer.setUint16(34, 16, true);
  write(36, "data"); buffer.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, index) => buffer.setInt16(44 + index * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true));
  return new Blob([buffer], { type: "audio/wav" });
}

function splitForModel(text, frontend, maxTokens) {
  const phonemes = frontend.phonemize(text);
  if (!phonemes.symbols.some(symbol => frontend.phones.has(symbol))) return [];
  if (phonemes.ids.length <= maxTokens - 12) return [phonemes];
  const punctuationParts = text.split(/(?<=[,;:—])\\s+/);
  if (punctuationParts.length > 1) return punctuationParts.flatMap(part => splitForModel(part, frontend, maxTokens));
  const words = text.split(/\\s+/);
  if (words.length < 2) return [];
  const midpoint = Math.ceil(words.length / 2);
  return [
    ...splitForModel(words.slice(0, midpoint).join(" "), frontend, maxTokens),
    ...splitForModel(words.slice(midpoint).join(" "), frontend, maxTokens)
  ];
}

export async function synthesizeRomanUrdu(text, speed = 1) {
  const { ort, config, session, frontend, voice } = await getModel();
  const sentences = text.split(/(?<=[.?!…])\\s+/).filter(sentence => sentence.trim());
  const utterances = sentences.flatMap(sentence => splitForModel(sentence, frontend, config.max_tokens));
  if (!utterances.length) throw new Error("This reply did not contain recognizable Roman Urdu text.");
  const chunks = [];
  const gap = new Float32Array(Math.round(config.sample_rate * 0.12));
  for (const utterance of utterances) {
    const length = utterance.ids.length;
    const ints = values => new ort.Tensor("int64", BigInt64Array.from(values.map(BigInt)), [1, length]);
    const floats = value => new ort.Tensor("float32", Float32Array.from([value]), [1]);
    const result = await session.run({
      tokens: ints(utterance.ids),
      stress: ints(utterance.stress),
      voice: new ort.Tensor("int64", BigInt64Array.from([BigInt(voice)]), [1]),
      speed: floats(speed),
      pitch_shift: floats(0),
      pitch_range: floats(1)
    });
    if (chunks.length) chunks.push(gap);
    chunks.push(result.audio.data);
  }
  const audio = new Float32Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { audio.set(chunk, offset); offset += chunk.length; }
  const peak = audio.reduce((maximum, sample) => Math.max(maximum, Math.abs(sample)), 0);
  if (peak > 0.99) for (let index = 0; index < audio.length; index++) audio[index] = audio[index] * 0.99 / peak;
  return URL.createObjectURL(toWav(audio, config.sample_rate));
}

export function isLikelyRomanUrdu(text) {
  if (!text || /[\\u0600-\\u06FF\\u0900-\\u097F]/.test(text)) return false;
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  const markers = new Set(["hai","hain","hoon","hun","tha","thi","the","kya","kyun","kaise","kaisa","aap","ap","tum","mujhe","muje","hum","ham","mera","meri","mere","aapka","apka","nahi","nahin","bohat","bahut","acha","achha","aur","mein","main","kyunki","karna","karo","karen","chahiye","sakta","sakti","raha","rahi","rahe","yeh","woh","iska","uska","ka","ki","ke","ko","se","bhi","yaar","shukriya"]);
  const hits = words.filter(word => markers.has(word)).length;
  return hits >= 2 || (hits >= 1 && words.length <= 5);
}
