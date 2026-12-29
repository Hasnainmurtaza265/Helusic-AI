const ORT_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.3/dist/";
const PHONEMIZER_BASE = "https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/";
const MODEL_BASE = "https://huggingface.co/IhorShevchuk/piper-voice-ur-fasih/resolve/main/";
const MODEL_FILE = "ur_PK-fasih-medium-model.onnx";
let enginePromise;
let phonemizerPromise;

function loadScript(src, ready) {
  if (ready()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = [...document.scripts].find(script => script.src === src);
    if (existing?.dataset.helusicLoaded === "true") {
      if (ready()) resolve(); else reject(new Error("Voice runtime did not initialize."));
      return;
    }
    if (existing) existing.remove();
    const script = document.createElement("script");
    script.src = src; script.async = true;
    script.onload = () => {
      if (ready()) { script.dataset.helusicLoaded = "true"; resolve(); }
      else { script.remove(); reject(new Error("Voice runtime did not initialize.")); }
    };
    script.onerror = () => { script.remove(); reject(new Error("Unable to load the Urdu voice runtime.")); };
    document.head.appendChild(script);
  });
}

async function getRuntime() {
  await loadScript(ORT_BASE + "ort.wasm.min.js", () => Boolean(window.ort?.InferenceSession));
  await loadScript(PHONEMIZER_BASE + "piper_phonemize.js", () => typeof window.createPiperPhonemize === "function");
  window.ort.env.wasm.wasmPaths = ORT_BASE;
  window.ort.env.wasm.numThreads = window.crossOriginIsolated ? Math.min(2, navigator.hardwareConcurrency || 1) : 1;
  return window.ort;
}

async function getPhonemizer() {
  if (!phonemizerPromise) {
    phonemizerPromise = (async () => {
      let output = [];
      const module = await window.createPiperPhonemize({
        print: line => output.push(JSON.parse(line)),
        printErr: line => console.warn("[HELUSIC Urdu phonemizer]", line),
        locateFile: file => PHONEMIZER_BASE + file
      });
      return {
        phonemize(text) {
          output = [];
          const code = module.callMain(["--espeak_data", "/espeak-ng-data", "--language", "ur", "--input", JSON.stringify([{ text }])]);
          if (code !== 0 || !output[0]?.phoneme_ids?.length) throw new Error("Urdu phonemization failed.");
          return output[0].phoneme_ids;
        }
      };
    })();
  }
  return phonemizerPromise;
}

async function getEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const ort = await getRuntime();
      const [modelResponse, configResponse] = await Promise.all([fetch(MODEL_BASE + MODEL_FILE), fetch(MODEL_BASE + MODEL_FILE + ".json")]);
      if (!modelResponse.ok || !configResponse.ok) throw new Error("Could not download the Pakistani Urdu voice model.");
      const [modelBuffer, config] = await Promise.all([modelResponse.arrayBuffer(), configResponse.json()]);
      const session = await ort.InferenceSession.create(modelBuffer, { executionProviders: ["wasm"] });
      const sampleRate = config.audio?.sample_rate || 22050;
      const inference = config.inference || {};
      const eos = config.phoneme_id_map?.["$"]?.[0] ?? 2;
      return {
        sampleRate, config,
        async speak(text) {
          const phonemizer = await getPhonemizer();
          const allIds = phonemizer.phonemize(text);
          const sentences = []; let current = [];
          for (const id of allIds) { current.push(id); if (id === eos) { sentences.push(current); current = []; } }
          if (current.length) sentences.push(current);
          const chunks = [];
          for (const ids of sentences) {
            const input = BigInt64Array.from(ids.map(BigInt));
            const feeds = {
              input: new ort.Tensor("int64", input, [1, ids.length]),
              input_lengths: new ort.Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
              scales: new ort.Tensor("float32", Float32Array.from([inference.noise_scale ?? 0.667, inference.length_scale ?? 1, inference.noise_w ?? 0.8]), [3])
            };
            if (config.num_speakers > 1) feeds.sid = new ort.Tensor("int64", BigInt64Array.from([0n]), [1]);
            const result = await session.run(feeds);
            chunks.push(result.output.data, new Float32Array(Math.round(sampleRate * 0.12)));
          }
          const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
          const pcm = new Float32Array(length); let offset = 0;
          for (const chunk of chunks) { pcm.set(chunk, offset); offset += chunk.length; }
          return pcm;
        }
      };
    })().catch(error => { enginePromise = null; phonemizerPromise = null; throw error; });
  }
  return enginePromise;
}

function toWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset, value) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  write(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); write(8, "WAVE"); write(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  write(36, "data"); view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return new Blob([buffer], { type: "audio/wav" });
}

export async function synthesizePakistaniUrdu(text) {
  if (!/[\u0600-\u06FF]/.test(text)) throw new Error("The Fasih voice needs Urdu-script text.");
  const engine = await getEngine();
  const normalizedText = text
    .replace(/\bHELUSIC\s+AI\b/gi, "ہیلوسک اے آئی")
    .replace(/\bHELUSIC\b/gi, "ہیلوسک")
    .replace(/\bHelusic\s+A\s+I\b/gi, "ہیلوسک اے آئی")
    .replace(/\bHelusic\b/gi, "ہیلوسک");
  const samples = await engine.speak(normalizedText);
  return URL.createObjectURL(toWav(samples, engine.sampleRate));
}