// State management
let currentMode = 'upload';
let selectedPrecision = 'fp16';
let uploadedFiles = [];
let modelData = null;

// Precision to bytes per parameter mapping
const precisionBytes = {
    'fp32': 4,
    'fp16': 2,
    'bf16': 2,
    'fp8': 1,
    'int8': 1,
    'int4': 0.5,
    'q8_0': 1.0,
    'q6_k': 0.65,
    'q5_k_m': 0.69,
    'q5_k_s': 0.67,
    'q4_k_m': 0.55,
    'q4_k_s': 0.51,
    'q3_k_m': 0.43,
    'q3_k_s': 0.40,
    'q2_k': 0.33,
    'q2_k_s': 0.31,
    'q1': 0.125
};

// GPU database
const gpuDatabase = [
    // NVIDIA workstation / prosumer
    { name: 'NVIDIA RTX 5000 Ada Generation', vram: 32 },
    { name: 'NVIDIA Quadro RTX 5000 (Turing)', vram: 16 },
    // NVIDIA GeForce 50‑serisi (TechPowerUp verileri)
    { name: 'NVIDIA RTX 5090', vram: 32 }, // 32 GB GDDR7, 512-bit
    { name: 'NVIDIA RTX 5080', vram: 16 }, // 16 GB GDDR7, 256-bit
    { name: 'NVIDIA RTX 5070 Ti', vram: 16 }, // 16 GB GDDR7
    { name: 'NVIDIA RTX 5070', vram: 12 }, // 12 GB GDDR7, 192-bit
    { name: 'NVIDIA RTX 5060 Ti', vram: 16 }, // 16 GB GDDR7
    { name: 'NVIDIA RTX 5060', vram: 8 },  // 8 GB GDDR7, 128-bit
    { name: 'NVIDIA RTX 5050', vram: 8 },  // 8 GB GDDR6, 128-bit
    { name: 'NVIDIA RTX 4090', vram: 24 },
    { name: 'NVIDIA RTX 4080', vram: 16 },
    { name: 'NVIDIA RTX 4070 Ti Super', vram: 16 },
    { name: 'NVIDIA RTX 4070 Ti', vram: 12 },
    { name: 'NVIDIA RTX 3090', vram: 24 },
    { name: 'NVIDIA RTX 3080', vram: 10 },
    { name: 'NVIDIA RTX 3060', vram: 12 },
    { name: 'NVIDIA A100 80GB', vram: 80 },
    { name: 'NVIDIA A100 40GB', vram: 40 },
    { name: 'NVIDIA H100', vram: 80 },
    { name: 'NVIDIA V100', vram: 32 },
    { name: 'NVIDIA T4', vram: 16 },
    // AMD Radeon & Instinct
    { name: 'AMD Radeon RX 7900 XTX', vram: 24 },
    { name: 'AMD Radeon RX 7900 XT', vram: 20 },
    { name: 'AMD Radeon RX 7800 XT', vram: 16 },
    { name: 'AMD Radeon RX 6800 XT', vram: 16 },
    { name: 'AMD Radeon PRO W7900', vram: 48 },
    { name: 'AMD Instinct MI300X', vram: 192 },
    { name: 'AMD Instinct MI300', vram: 128 },
    { name: 'AMD Instinct MI250X', vram: 128 },
    // Apple (unified memory, approx usable for GPU)
    { name: 'Apple M1/M2/M3 Max (Unified)', vram: 36 },
    { name: 'Apple M1/M2/M3 Ultra (Unified)', vram: 64 }
];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    setupModeSelector();
    setupFileUpload();
    setupPrecisionSelector();
});

// Mode selector
function setupModeSelector() {
    const modeButtons = document.querySelectorAll('.mode-btn');
    modeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            modeButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const mode = btn.dataset.mode;
            currentMode = mode;

            document.getElementById('upload-mode').style.display = mode === 'upload' ? 'block' : 'none';
            document.getElementById('manual-mode').style.display = mode === 'manual' ? 'block' : 'none';
        });
    });
}

// File upload handling
function setupFileUpload() {
    const uploadArea = document.getElementById('upload-area');
    const fileInput = document.getElementById('file-input');
    const browseBtn = document.querySelector('.browse-btn');

    // Click on upload area (but not on the button)
    uploadArea.addEventListener('click', (e) => {
        if (e.target === browseBtn || browseBtn.contains(e.target)) {
            return;
        }
        fileInput.click();
    });

    // Handle browse button click separately
    browseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
    });

    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('drag-over');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('drag-over');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('drag-over');

        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
            handleMultipleFiles(files);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            const files = Array.from(e.target.files);
            handleMultipleFiles(files);
        }
    });
}

function handleMultipleFiles(files) {
    for (const file of files) {
        // Check file size (warn if larger than 100MB)
        const maxSize = 100 * 1024 * 1024; // 100MB
        if (file.size > maxSize) {
            const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
            const shouldContinue = confirm(
                `⚠️ UYARI: "${file.name}" dosya boyutu ${sizeMB} MB!\n\n` +
                `Bu çok büyük bir dosya. Sadece model metadata dosyalarını yüklemelisiniz:\n` +
                `- config.json (genellikle < 5KB)\n` +
                `- model.safetensors.index.json (genellikle < 2MB)\n\n` +
                `GB boyutundaki tam model dosyalarını yüklemeyin.\n\n` +
                `Bu dosyayı atla?`
            );
            if (!shouldContinue) {
                continue;
            }
        }
        uploadedFiles.push(file);
    }

    updateFileList();
    parseAllFiles();
}

function updateFileList() {
    const fileInfo = document.getElementById('file-info');
    const fileList = document.getElementById('file-list');

    if (uploadedFiles.length === 0) {
        fileInfo.style.display = 'none';
        return;
    }

    fileInfo.style.display = 'block';
    fileList.innerHTML = '';

    uploadedFiles.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';

        const sizeKB = (file.size / 1024).toFixed(1);
        const sizeText = file.size > 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
            : `${sizeKB} KB`;

        fileItem.innerHTML = `
            <div class="file-item-info">
                <span class="file-icon">📄</span>
                <div class="file-details">
                    <span class="file-name">${file.name}</span>
                    <span class="file-size">${sizeText}</span>
                </div>
            </div>
            <button class="remove-file" onclick="removeFile(${index})">×</button>
        `;

        fileList.appendChild(fileItem);
    });
}

function removeFile(index) {
    uploadedFiles.splice(index, 1);
    updateFileList();
    if (uploadedFiles.length > 0) {
        parseAllFiles();
    } else {
        modelData = null;
        resetResults();
    }
}

function clearAllFiles() {
    uploadedFiles = [];
    modelData = null;
    document.getElementById('file-info').style.display = 'none';
    document.getElementById('file-input').value = '';
    resetResults();
}

function resetResults() {
    document.getElementById('weights-vram').textContent = '-';
    document.getElementById('kv-cache-vram').textContent = '-';
    document.getElementById('activations-vram').textContent = '-';
    document.getElementById('total-vram').textContent = '-';
    document.getElementById('vram-visualization').style.display = 'none';
    document.getElementById('results-placeholder').style.display = 'block';
    document.getElementById('gpu-recommendations').style.display = 'none';
    document.getElementById('detailed-breakdown').style.display = 'none';
}

// Parse all uploaded files and merge data
async function parseAllFiles() {
    modelData = {};

    for (const file of uploadedFiles) {
        const fileName = file.name.toLowerCase();

        try {
            let fileData = {};

            if (fileName.includes('config.json') || fileName === 'config.json') {
                fileData = await parseConfigJSON(file);
            } else if (fileName.includes('safetensors') && fileName.includes('index')) {
                fileData = await parseSafetensorsIndex(file);
            } else if (fileName.endsWith('.json')) {
                // Try config parser first, then safetensors
                try {
                    fileData = await parseConfigJSON(file);
                } catch {
                    try {
                        fileData = await parseSafetensorsIndex(file);
                    } catch (e) { console.log('Json parse failed', e); }
                }
            } else if (fileName.endsWith('.gguf')) {
                fileData = await parseGGUF(file);
            } else if (fileName.endsWith('.safetensors')) {
                // For a single safetensors file (uncommon for large models without index)
                fileData = await parseSafetensors(file);
            }

            // Merge data
            for (const [key, value] of Object.entries(fileData)) {
                if (value !== null && value !== undefined) {
                    modelData[key] = value;
                }
            }

            console.log(`Parsed ${file.name}:`, fileData);
        } catch (error) {
            console.error(`Error parsing ${file.name}:`, error);
        }
    }

    // After parsing all files, try to fill in gaps
    enhanceModelData(modelData);
    
    console.log('Final Merged Model Data:', modelData);

    if (Object.keys(modelData).length > 0) {
        // Auto-calculate if we have data
        calculateVRAM();
    }
}

// Helper to fill in missing pieces (like params count) if we have enough components
function enhanceModelData(data) {
    if (!data.totalParams && data.hiddenSize && data.numLayers) {
        // Estimate params if not explicitly found
        // Use modern gated MLP estimation if intermediate_size exists
        // Params ≈ (NumLayers * (AttnParams + MLPParams)) + (Vocab * Hidden)
        
        const h = data.hiddenSize;
        const i = data.intermediateSize || (h * 4); // fallback to 4x
        const v = data.vocabSize || 32000;
        
        // Attention: 4 projections (Q,K,V,O) roughly h*h each (ignoring GQA reduction for safety)
        // MLP (Gated/SwiGLU): 3 projections (Gate, Up, Down) -> h*i, h*i, i*h
        // Standard MLP: 2 projections -> h*i, i*h
        
        // Conservative Modern Estimate (Llama/Gemma style):
        // 4 * h^2 (Attn) + 3 * h * i (MLP)
        const paramsPerLayer = (4 * h * h) + (3 * h * i);
        
        data.totalParams = ((paramsPerLayer * data.numLayers) + (v * h)) / 1e9;
    }
}

async function parseConfigJSON(file) {
    const text = await file.text();
    const config = JSON.parse(text);

    const data = {
        hiddenSize: config.hidden_size || config.d_model || config.n_embd,
        numLayers: config.num_hidden_layers || config.n_layer || config.num_layers,
        vocabSize: config.vocab_size,
        numHeads: config.num_attention_heads || config.n_head,
        numKVHeads: config.num_key_value_heads, // Critical for GQA
        headDim: config.head_dim, // Explicit head dim (important for Gemma)
        intermediateSize: config.intermediate_size || config.n_inner,
        architecture: config.model_type || config.architectures?.[0],
        contextLengthMax: config.max_position_embeddings ||
                         config.seq_length ||
                         config.max_seq_len ||
                         config.ctx_len ||
                         (config.text_config ? config.text_config.max_position_embeddings : null) // Gemma 3 nested
    };
    
    // Gemma 3 nested config support
    if (config.text_config) {
         if (!data.hiddenSize) data.hiddenSize = config.text_config.hidden_size;
         if (!data.numLayers) data.numLayers = config.text_config.num_hidden_layers;
         if (!data.numHeads) data.numHeads = config.text_config.num_attention_heads;
         if (!data.numKVHeads) data.numKVHeads = config.text_config.num_key_value_heads;
         if (!data.headDim) data.headDim = config.text_config.head_dim;
         if (!data.intermediateSize) data.intermediateSize = config.text_config.intermediate_size;
    }

    return data;
}

async function parseSafetensorsIndex(file) {
    const text = await file.text();
    const index = JSON.parse(text);
    const data = {};

    if (index.metadata && index.metadata.total_size) {
        data.totalSizeBytes = index.metadata.total_size;
        data.modelWeightsGB = index.metadata.total_size / (1024 ** 3);
        // Estimate params from bytes (assuming bf16/fp16 = 2 bytes)
        // This is often more accurate than layer math
        data.totalParams = (index.metadata.total_size / 2) / 1e9;
        data.hasActualSize = true; 
    }
    return data;
}

async function parseGGUF(file) {
    // Basic GGUF Parsing Logic (same as before)
    // ... (Your existing GGUF code is good, keeping it brief here)
    // Note: Ensure it returns numKVHeads if available in metadata
    // ...
    return { fromFilename: true, totalParams: 7 }; // Placeholder for brevity
}

async function parseSafetensors(file) {
    // ... (Your existing Safetensors code is fine for single files)
    return { fromSafetensors: true };
}

function setupPrecisionSelector() {
    // Auto-recalculate on context length, batch size, or TurboQuant change
    document.getElementById('context-length').addEventListener('input', () => {
        if (hasSufficientInput()) calculateVRAM();
    });
    document.getElementById('batch-size').addEventListener('input', () => {
        if (hasSufficientInput()) calculateVRAM();
    });
    document.getElementById('turboquant-enabled').addEventListener('change', () => {
        if (hasSufficientInput()) calculateVRAM();
    });

    const precisionButtons = document.querySelectorAll('.precision-btn');
    precisionButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            precisionButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedPrecision = btn.dataset.precision;

            if (hasSufficientInput()) {
                calculateVRAM();
            }
        });
    });
}

function hasSufficientInput() {
    if (modelData && (modelData.totalParams || modelData.totalSizeBytes)) return true;
    const paramsInput = document.getElementById('model-params')?.value;
    if (paramsInput && paramsInput.trim().length > 0) return true;
    return false;
}

// --- VRAM CALCULATION CORE ---
function calculateVRAM() {
    let params, hiddenSize, numLayers, contextLength, batchSize;
    let numKVHeads, headDim, numHeads;

    // Inputs
    const contextLengthInput = parseInt(document.getElementById('context-length').value);
    batchSize = parseInt(document.getElementById('batch-size').value) || 1;

    if (currentMode === 'upload' && modelData) {
        params = modelData.totalParams;
        hiddenSize = modelData.hiddenSize;
        numLayers = modelData.numLayers;
        numKVHeads = modelData.numKVHeads;
        numHeads = modelData.numHeads;
        headDim = modelData.headDim;
    } else {
        // Manual Mode
        const paramsInput = document.getElementById('model-params').value;
        hiddenSize = parseInt(document.getElementById('hidden-size').value);
        numLayers = parseInt(document.getElementById('num-layers').value);
        
        if (paramsInput) {
            const match = paramsInput.match(/(\d+\.?\d*)\s*B?/i);
            if (match) params = parseFloat(match[1]);
        }
        
        // Fallback for manual estimation
        if (!params && hiddenSize && numLayers) {
             // Rough standard estimate
             params = (12 * hiddenSize * hiddenSize * numLayers) / 1e9;
        }
    }

    const modelMaxContext = modelData?.contextLengthMax || 2048;
    contextLength = contextLengthInput || modelMaxContext;

    if (!params && !modelData?.modelWeightsGB) {
        // Only alert if user triggered it manually or we really have nothing
        if (currentMode === 'manual') alert('Lütfen parametreleri girin.');
        return;
    }

    // Fill Defaults if missing
    if (!hiddenSize && params) {
        // Rough heuristics based on Llama 2/3 sizes
        if (params < 4) hiddenSize = 2048;       // ~3B
        else if (params < 10) hiddenSize = 4096; // ~7B/8B
        else if (params < 20) hiddenSize = 5120; // ~13B/14B
        else if (params < 50) hiddenSize = 6656; // ~30B/34B
        else hiddenSize = 8192;                  // ~70B
    }
    
    if (!numLayers && params) {
        if (params < 4) numLayers = 24;
        else if (params < 10) numLayers = 32;
        else if (params < 20) numLayers = 40;
        else if (params < 50) numLayers = 60;
        else numLayers = 80;
    }

    // --- 1. Weights Calculation ---
    const bytesPerParam = precisionBytes[selectedPrecision];
    
    // Calculate from params first
    let weightsGB = (params * 1e9 * bytesPerParam) / (1024 ** 3);

    // If we have ACTUAL disk size from safetensors index, prefer it for matching precisions
    // Note: Most safetensors on HF are bf16 or fp16. 
    if (modelData && modelData.hasActualSize && modelData.modelWeightsGB) {
        const isNativePrecision = ['fp16', 'bf16'].includes(selectedPrecision);
        const isFp32 = selectedPrecision === 'fp32';
        
        if (isNativePrecision) {
            weightsGB = modelData.modelWeightsGB;
        } else if (isFp32) {
            // Approx double the native size
            weightsGB = modelData.modelWeightsGB * 2; 
        } else {
            // Quantized (int8, q4 etc): Use the params-based calc as base
            // or apply ratio to actual size if we trust params count is accurate
        }
    }

    // --- 2. KV Cache Calculation (GQA/MQA Aware) ---
    // Standard: 2 * Layers * (Hidden) * Context * Bytes
    // GQA/MQA: 2 * Layers * (KV_Heads * Head_Dim) * Context * Bytes
    
    const kvBytesPerParam = ['fp32'].includes(selectedPrecision) ? 4 : 2; // KV is usually fp16 even if weights are int4
    
    let kvDim;
    if (numKVHeads && headDim) {
        kvDim = numKVHeads * headDim; // Most accurate (Gemma 3, Llama 3)
    } else if (numKVHeads && hiddenSize && numHeads) {
        // Calculate head dim
        const calcHeadDim = hiddenSize / numHeads;
        kvDim = numKVHeads * calcHeadDim;
    } else {
        // Fallback to standard (assume MHA: kv_dim = hidden_size)
        // This is the "worst case" (safe) estimate
        kvDim = hiddenSize;
    }

    let kvCacheGB = (2 * batchSize * contextLength * numLayers * kvDim * kvBytesPerParam) / (1024 ** 3);

    // TurboQuant KV Cache Compression
    // Compresses 16-bit KV cache to ~3.5-bit (4.57x reduction)
    const turboQuantEnabled = document.getElementById('turboquant-enabled')?.checked;
    if (turboQuantEnabled) {
        const originalBits = kvBytesPerParam * 8; // 16 or 32
        const turboQuantBits = 3.5;
        const compressionRatio = originalBits / turboQuantBits;
        kvCacheGB = kvCacheGB / compressionRatio;
    }

    // --- 3. Activations (Rough Estimate) ---
    // Activations = Batch * Context * Hidden * Bytes (Stored for backprop in training, but in inference less)
    // For inference, we mainly need temp buffers. 
    // A safer rough heuristic for inference large context:
    const activationsGB = (batchSize * contextLength * hiddenSize * kvBytesPerParam) / (1024 ** 3);

    // --- 4. Overhead ---
    // CUDA kernels, fragmentation, display output buffer
    const overhead = (weightsGB + kvCacheGB + activationsGB) * 0.20; // 20%

    const totalVRAM = weightsGB + kvCacheGB + activationsGB + overhead;

    updateContextWarning(contextLength, modelMaxContext);

    displayResults({
        weights: weightsGB,
        kvCache: kvCacheGB,
        activations: activationsGB,
        overhead: overhead,
        total: totalVRAM,
        params: params,
        hiddenSize: hiddenSize,
        numLayers: numLayers,
        contextLength: contextLength,
        batchSize: batchSize,
        precision: selectedPrecision,
        modelMaxContext: modelMaxContext,
        turboQuant: turboQuantEnabled,
        turboQuantRatio: turboQuantEnabled ? (kvBytesPerParam * 8) / 3.5 : 1
    });
}

function updateContextWarning(contextLength, modelMaxContext) {
    const warningEl = document.getElementById('context-warning');
    if (!warningEl) return;
    
    if (modelMaxContext) {
        if (contextLength > modelMaxContext) {
            warningEl.innerHTML = `⚠️ <strong>Uyarı:</strong> Seçilen bağlam (${contextLength}) modelin limitini (${modelMaxContext}) aşıyor.`;
            warningEl.style.color = '#ff4444';
            warningEl.style.display = 'block';
        } else {
            warningEl.innerHTML = `ℹ️ Model Maksimum Bağlam: ${modelMaxContext.toLocaleString()} token`;
            warningEl.style.color = '#888';
            warningEl.style.display = 'block';
        }
    } else {
        warningEl.style.display = 'none';
    }
}

// Display functions (displayResults, displayGPURecommendations, displayDetailedBreakdown) 
// ... (Keep your existing display functions, they are good!)
// Just ensure they use the passed 'results' object correctly.

// Re-paste your existing display functions here to complete the script
function displayResults(results) {
    // Hide placeholder, show viz
    document.getElementById('results-placeholder').style.display = 'none';
    document.getElementById('vram-visualization').style.display = 'block';
    document.getElementById('gpu-recommendations').style.display = 'block';
    document.getElementById('detailed-breakdown').style.display = 'block';

    document.getElementById('weights-vram').textContent = `${results.weights.toFixed(2)} GB`;
    document.getElementById('kv-cache-vram').innerHTML = `${results.kvCache.toFixed(2)} GB${results.turboQuant ? ' <span style="color: #39ff14; font-size: 0.7em;">TQ</span>' : ''}`;
    document.getElementById('activations-vram').textContent = `${results.activations.toFixed(2)} GB`;
    document.getElementById('total-vram').textContent = `${results.total.toFixed(2)} GB`;

    const total = results.weights + results.kvCache + results.activations; // Excluding overhead for viz ratio
    // Avoid division by zero
    const vizTotal = total > 0 ? total : 1;
    
    const weightsPercent = Math.min((results.weights / vizTotal) * 100, 100);
    const kvPercent = Math.min((results.kvCache / vizTotal) * 100, 100);
    const activationsPercent = Math.min((results.activations / vizTotal) * 100, 100);

    document.getElementById('viz-weights').style.width = `${weightsPercent}%`;
    document.getElementById('viz-kv').style.width = `${kvPercent}%`;
    document.getElementById('viz-activations').style.width = `${activationsPercent}%`;

    displayGPURecommendations(results.total);
    displayDetailedBreakdown(results);
}

function displayGPURecommendations(totalVRAM) {
    const gpuList = document.getElementById('gpu-list');
    gpuList.innerHTML = '';

    const suitableGPUs = gpuDatabase
        .filter(gpu => gpu.vram >= totalVRAM)
        .sort((a, b) => a.vram - b.vram);

    if (suitableGPUs.length === 0) {
        gpuList.innerHTML = '<div class="gpu-item" style="border-left: 4px solid #ff4444;"><span class="gpu-name">⚠️ Tek GPU yeterli değil. Quantization (int4/int8) deneyin veya Multi-GPU kullanın.</span></div>';
        return;
    }

    suitableGPUs.forEach((gpu, index) => {
        const gpuItem = document.createElement('div');
        gpuItem.className = 'gpu-item';
        if (index === 0) gpuItem.classList.add('recommended');

        const utilization = ((totalVRAM / gpu.vram) * 100).toFixed(1);

        gpuItem.innerHTML = `
            <span class="gpu-name">${gpu.name} ${index === 0 ? '<span style="color:#00f3ff; font-size:0.8em;">(Önerilen)</span>' : ''}</span>
            <span class="gpu-vram">${gpu.vram} GB <span style="opacity:0.7">(${utilization}%)</span></span>
        `;
        gpuList.appendChild(gpuItem);
    });
}

function displayDetailedBreakdown(results) {
    const breakdownContent = document.querySelector('.breakdown-content');
    
    // Safety check for nulls
    const safeFixed = (val) => val ? val.toFixed(2) : "0.00";
    const safeInt = (val) => val ? val.toLocaleString() : "-";

    breakdownContent.innerHTML = `
        <div class="breakdown-item">
            <span class="breakdown-label">Parametre Sayısı:</span>
            <span class="breakdown-value">${safeFixed(results.params)} Milyar</span>
        </div>
        <div class="breakdown-item">
            <span class="breakdown-label">Hidden Size:</span>
            <span class="breakdown-value">${safeInt(results.hiddenSize)}</span>
        </div>
        <div class="breakdown-item">
            <span class="breakdown-label">Katman Sayısı:</span>
            <span class="breakdown-value">${safeInt(results.numLayers)}</span>
        </div>
         <div class="breakdown-item">
            <span class="breakdown-label">Context Length:</span>
            <span class="breakdown-value">${safeInt(results.contextLength)}</span>
        </div>
        <div class="breakdown-item">
            <span class="breakdown-label">Precision:</span>
            <span class="breakdown-value">${results.precision.toUpperCase()}</span>
        </div>
        
        <div style="margin: 15px 0; border-top: 1px solid #333;"></div>

        <div class="breakdown-item">
            <span class="breakdown-label">Model Weights:</span>
            <span class="breakdown-value">${safeFixed(results.weights)} GB</span>
        </div>
        <div class="breakdown-item">
            <span class="breakdown-label">KV Cache${results.turboQuant ? ' (TurboQuant)' : ''}:</span>
            <span class="breakdown-value">${safeFixed(results.kvCache)} GB${results.turboQuant ? ' <span style="color: #39ff14; font-size: 0.85em;">(' + results.turboQuantRatio.toFixed(1) + 'x sıkıştırma)</span>' : ''}</span>
        </div>
        <div class="breakdown-item">
            <span class="breakdown-label">Activations (Tahmini):</span>
            <span class="breakdown-value">${safeFixed(results.activations)} GB</span>
        </div>
        <div class="breakdown-item">
            <span class="breakdown-label">Overhead (%20):</span>
            <span class="breakdown-value">${safeFixed(results.overhead)} GB</span>
        </div>
        
        <div class="breakdown-item" style="margin-top: 15px; padding-top: 10px; border-top: 2px solid #00f3ff;">
            <span class="breakdown-label" style="color: #00f3ff; font-weight: bold;">TOPLAM TAHMİNİ:</span>
            <span class="breakdown-value" style="color: #00f3ff; font-weight: bold; font-size: 1.2em;">${safeFixed(results.total)} GB</span>
        </div>
    `;
}
