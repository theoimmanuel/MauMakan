// Model embedding pra-latih (A0): teks → vektor ternormalisasi. Tanpa akses DB.
// Model dimuat sekali dan lazy lewat import dinamis, sehingga tes yang memakai stub
// tidak memuat onnxruntime sama sekali.

// Model keluarga e5 dilatih dengan awalan ini; model lain dipakai tanpa awalan.
export const PREFIXES = Object.freeze({ query: 'query: ', passage: 'passage: ' })
export const EMBEDDING_TYPES = Object.freeze(Object.keys(PREFIXES))

export const usesE5Prefix = (model) => /(^|[/_-])(multilingual-)?e5([_-]|$)/i.test(model)

export function withPrefix(text, type, model) {
  if (!EMBEDDING_TYPES.includes(type)) throw new TypeError(`type harus ${EMBEDDING_TYPES.join(' atau ')}.`)
  return usesE5Prefix(model) ? `${PREFIXES[type]}${text}` : text
}

// Normalisasi L2: setelah ini cosine = dot product.
export function normalize(vector) {
  let sum = 0
  for (const value of vector) sum += value * value
  const length = Math.sqrt(sum)
  return length ? Array.from(vector, (value) => value / length) : Array.from(vector)
}

// Pemuat bawaan: @huggingface/transformers (ONNX di CPU), bobot terkuantisasi q8 agar kecil dan cepat.
async function loadTransformers({ model, cacheDir }) {
  const { pipeline, env } = await import('@huggingface/transformers')
  env.cacheDir = cacheDir
  env.allowLocalModels = false
  const extractor = await pipeline('feature-extraction', model, { dtype: 'q8' })
  return async (texts) => {
    const output = await extractor(texts, { pooling: 'mean', normalize: true })
    return output.tolist()
  }
}

/**
 * embedder.embedText(text, { type: 'query' | 'passage' }) → number[] ternormalisasi (panjang = dim).
 * embedder.embedTexts(texts, { type }) → number[][] (satu panggilan model per batch).
 * status: 'idle' | 'loading' | 'ready' | 'error' | 'disabled' (untuk GET /health).
 * loader: ({ model, cacheDir }) → async (texts) → number[][]; diganti stub di tes.
 */
export function createEmbedder({ model, dim, cacheDir, enabled = true, loader = loadTransformers }) {
  let status = enabled ? 'idle' : 'disabled'
  let loading = null

  function load() {
    if (!enabled) return Promise.reject(new Error('AI dinonaktifkan (AI_ENABLED=false).'))
    loading ??= (async () => {
      status = 'loading'
      try {
        const run = await loader({ model, cacheDir })
        status = 'ready'
        return run
      } catch (error) {
        status = 'error'
        loading = null // percobaan berikutnya memuat ulang
        throw error
      }
    })()
    return loading
  }

  async function embedTexts(texts, { type }) {
    if (!texts.length) return []
    const run = await load()
    const vectors = await run(texts.map((text) => withPrefix(text, type, model)))
    return vectors.map((vector) => {
      if (vector.length !== dim) throw new Error(`Dimensi embedding ${vector.length}, padahal EMBEDDING_DIM=${dim}.`)
      return normalize(vector)
    })
  }

  return {
    model,
    dim,
    get enabled() { return enabled },
    get status() { return status },
    load,
    embedTexts,
    async embedText(text, options) {
      return (await embedTexts([text], options))[0]
    },
  }
}
